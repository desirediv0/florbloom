import { ApiError } from "./ApiError.js";

/**
 * Stripe (Checkout Session) and PayPal (Orders v2) helpers.
 * Plain REST calls, no SDK. Both are redirect-style: the customer pays on the gateway's page,
 * comes back to the storefront, and the server asks the gateway for the real status before an order is made.
 *
 * Amounts: the store works in INR. `toCharge()` turns an INR amount into the currency the admin chose
 * (gatewayCurrency, default INR) using currencyRate (default 1).
 */

export const ZERO_DECIMAL = new Set(["BIF", "CLP", "DJF", "GNF", "JPY", "KMF", "KRW", "MGA", "PYG", "RWF", "UGX", "VND", "VUV", "XAF", "XOF", "XPF"]);

export const chargeCurrency = (cfg) => String(cfg.gatewayCurrency || "INR").toUpperCase();
export const chargeRate = (cfg) => {
    const r = Number(cfg.currencyRate);
    return Number.isFinite(r) && r > 0 ? r : 1;
};

/** INR -> { currency, value } with the right number of decimals for that currency */
export function toCharge(inr, cfg) {
    const currency = chargeCurrency(cfg);
    const raw = Number(inr) * chargeRate(cfg);
    const value = ZERO_DECIMAL.has(currency) ? Math.round(raw) : Math.round(raw * 100) / 100;
    return { currency, value };
}

const minor = (value, currency) => (ZERO_DECIMAL.has(currency) ? Math.round(value) : Math.round(value * 100));
const fromMinor = (n, currency) => (ZERO_DECIMAL.has(currency) ? Number(n) : Number(n) / 100);

async function call(label, url, options) {
    let res;
    try {
        res = await fetch(url, options);
    } catch (e) {
        throw new ApiError(502, `${label} could not be reached: ${e.message}`);
    }
    let json = null;
    try { json = await res.json(); } catch { /* handled below */ }
    if (!res.ok) {
        const msg = json?.error?.message || json?.message || json?.error_description || json?.details?.[0]?.description || `HTTP ${res.status}`;
        const err = new ApiError(res.status >= 500 ? 502 : 400, `${label}: ${msg}`);
        err.gateway = json;
        throw err;
    }
    return json || {};
}

// ===================== Stripe =====================

const STRIPE = "https://api.stripe.com/v1";
const stripeHeaders = (cfg, extra = {}) => ({
    Authorization: `Bearer ${cfg.secretKey}`,
    "Content-Type": "application/x-www-form-urlencoded",
    ...extra,
});

/** A key that does not match the chosen Test/Live mode is the most common mistake: catch it early. */
export function checkStripeKey(secretKey, mode) {
    const live = String(mode).toUpperCase() === "LIVE";
    const key = String(secretKey || "");
    if (!/^(sk|rk)_(test|live)_/.test(key)) return "This does not look like a Stripe secret key (it starts with sk_test_ or sk_live_).";
    if (live && !/_live_/.test(key)) return "Mode is Live but this is a test key (sk_test_...). Use the live key.";
    if (!live && !/_test_/.test(key)) return "Mode is Test but this is a live key (sk_live_...). Use the test key.";
    return null;
}

export async function stripeCreateSession({ config, ourId, amountInr, customerEmail, successUrl, cancelUrl, description }) {
    const { currency, value } = toCharge(amountInr, config);
    const f = new URLSearchParams();
    f.set("mode", "payment");
    f.set("success_url", successUrl);
    f.set("cancel_url", cancelUrl);
    f.set("client_reference_id", ourId);
    f.set("line_items[0][quantity]", "1");
    f.set("line_items[0][price_data][currency]", currency.toLowerCase());
    f.set("line_items[0][price_data][unit_amount]", String(minor(value, currency)));
    f.set("line_items[0][price_data][product_data][name]", description || "Order payment");
    f.set("metadata[ourId]", ourId);
    f.set("payment_intent_data[metadata][ourId]", ourId);
    if (customerEmail) f.set("customer_email", customerEmail);
    const s = await call("Stripe", `${STRIPE}/checkout/sessions`, { method: "POST", headers: stripeHeaders(config, { "Idempotency-Key": `cs_${ourId}` }), body: f });
    if (!s.url) throw new ApiError(502, "Stripe did not give a payment page address");
    return { sessionId: s.id, paymentUrl: s.url, chargedValue: value, chargedCurrency: currency };
}

export const mapStripeMethod = (type) => {
    switch (String(type || "").toLowerCase()) {
        case "card": return "CARD";
        case "upi": return "UPI";
        case "netbanking": case "ideal": case "sofort": case "bancontact": case "p24": case "eps": return "NETBANKING";
        case "link": case "alipay": case "wechat_pay": case "paypal": return "WALLET";
        default: return "OTHER";
    }
};

/** Real status straight from Stripe. `expectedValue` is what we asked it to charge. */
export async function stripeGetStatus({ config, sessionId, expectedValue, expectedCurrency, amountInr }) {
    const q = new URLSearchParams();
    q.append("expand[]", "payment_intent.payment_method");
    const s = await call("Stripe", `${STRIPE}/checkout/sessions/${encodeURIComponent(sessionId)}?${q}`, { headers: stripeHeaders(config) });
    const paid = s.payment_status === "paid";
    const pi = s.payment_intent && typeof s.payment_intent === "object" ? s.payment_intent : null;
    const cur = String(s.currency || "").toUpperCase();
    const got = fromMinor(s.amount_total, cur);
    const amountOk = paid && cur === String(expectedCurrency).toUpperCase() && Math.abs(got - Number(expectedValue)) < 0.011;
    return {
        success: paid && amountOk,
        pending: !paid && s.status === "complete",
        message: paid && !amountOk ? "Paid amount does not match the order" : paid ? "" : s.status === "expired" ? "The payment page expired" : "Payment was not completed",
        amount: paid && amountOk ? Number(amountInr) : null,
        txnId: pi?.id || null,
        paymentMode: pi?.payment_method?.type || "card",
        raw: { id: s.id, status: s.status, payment_status: s.payment_status, amount_total: s.amount_total, currency: s.currency, payment_intent: pi?.id || null },
    };
}

export async function stripeRefund({ config, paymentIntentId, amountInr, key, charged }) {
    const { currency, value } = charged?.currency ? charged : toCharge(amountInr, config);
    const f = new URLSearchParams();
    f.set("payment_intent", paymentIntentId);
    f.set("amount", String(minor(value, currency)));
    const r = await call("Stripe refund", `${STRIPE}/refunds`, { method: "POST", headers: stripeHeaders(config, { "Idempotency-Key": key }), body: f });
    return { accepted: !!r.id && r.status !== "failed" && r.status !== "canceled", done: r.status === "succeeded", refundId: r.id, message: r.status };
}

export async function stripeTest(config) {
    const a = await call("Stripe", `${STRIPE}/account`, { headers: stripeHeaders(config) });
    return `Connected to Stripe account ${a.settings?.dashboard?.display_name || a.business_profile?.name || a.id}`;
}

// ===================== PayPal =====================

export const paypalHost = (mode) => (String(mode).toUpperCase() === "LIVE" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com");

async function paypalToken(cfg) {
    const basic = Buffer.from(`${cfg.clientId}:${cfg.clientSecret}`).toString("base64");
    const r = await call("PayPal", `${paypalHost(cfg.mode)}/v1/oauth2/token`, {
        method: "POST",
        headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded" },
        body: "grant_type=client_credentials",
    });
    if (!r.access_token) throw new ApiError(502, "PayPal did not give a login token");
    return r.access_token;
}

const ppHeaders = (token, extra = {}) => ({ Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...extra });

export async function paypalCreateOrder({ config, ourId, amountInr, returnUrl, cancelUrl, brand, description }) {
    const token = await paypalToken(config);
    const { currency, value } = toCharge(amountInr, config);
    const fixed = ZERO_DECIMAL.has(currency) ? String(value) : value.toFixed(2);
    const o = await call("PayPal", `${paypalHost(config.mode)}/v2/checkout/orders`, {
        method: "POST",
        headers: ppHeaders(token, { "PayPal-Request-Id": `create_${ourId}` }),
        body: JSON.stringify({
            intent: "CAPTURE",
            purchase_units: [{ reference_id: ourId, custom_id: ourId, description: (description || "Order payment").slice(0, 120), amount: { currency_code: currency, value: fixed } }],
            payment_source: { paypal: { experience_context: { return_url: returnUrl, cancel_url: cancelUrl, user_action: "PAY_NOW", brand_name: (brand || "Store").slice(0, 100), shipping_preference: "NO_SHIPPING" } } },
        }),
    });
    const link = (o.links || []).find((l) => l.rel === "payer-action") || (o.links || []).find((l) => l.rel === "approve");
    if (!link) throw new ApiError(502, "PayPal did not give a payment page address");
    return { paypalOrderId: o.id, paymentUrl: link.href, chargedValue: Number(fixed), chargedCurrency: currency };
}

/**
 * Real status from PayPal. If the customer approved but money is not captured yet, capture it now
 * (idempotent: PayPal-Request-Id makes a repeated call return the same capture).
 */
export async function paypalGetStatus({ config, paypalOrderId, expectedValue, expectedCurrency, amountInr }) {
    const token = await paypalToken(config);
    const host = paypalHost(config.mode);
    let o = await call("PayPal", `${host}/v2/checkout/orders/${encodeURIComponent(paypalOrderId)}`, { headers: ppHeaders(token) });
    if (o.status === "APPROVED") {
        o = await call("PayPal capture", `${host}/v2/checkout/orders/${encodeURIComponent(paypalOrderId)}/capture`, {
            method: "POST",
            headers: ppHeaders(token, { "PayPal-Request-Id": `capture_${paypalOrderId}` }),
            body: "{}",
        });
    }
    const unit = o.purchase_units?.[0];
    const cap = unit?.payments?.captures?.[0];
    const completed = o.status === "COMPLETED" && cap?.status === "COMPLETED";
    const pending = o.status === "COMPLETED" && cap && cap.status !== "COMPLETED" && cap.status !== "DECLINED" && cap.status !== "FAILED";
    const cur = String(cap?.amount?.currency_code || "").toUpperCase();
    const got = Number(cap?.amount?.value);
    const amountOk = completed && cur === String(expectedCurrency).toUpperCase() && Math.abs(got - Number(expectedValue)) < 0.011;
    return {
        success: completed && amountOk,
        pending: !!pending || o.status === "PAYER_ACTION_REQUIRED" || o.status === "CREATED",
        message: completed && !amountOk ? "Paid amount does not match the order" : completed ? "" : o.status === "CREATED" || o.status === "PAYER_ACTION_REQUIRED" ? "Payment was not completed on PayPal" : `PayPal status: ${o.status}`,
        amount: completed && amountOk ? Number(amountInr) : null,
        txnId: cap?.id || null,
        paymentMode: "PAYPAL",
        raw: { id: o.id, status: o.status, capture: cap ? { id: cap.id, status: cap.status, amount: cap.amount } : null },
    };
}

export async function paypalRefund({ config, captureId, amountInr, key, charged }) {
    const token = await paypalToken(config);
    const { currency, value } = charged?.currency ? charged : toCharge(amountInr, config);
    const fixed = ZERO_DECIMAL.has(currency) ? String(value) : value.toFixed(2);
    const r = await call("PayPal refund", `${paypalHost(config.mode)}/v2/payments/captures/${encodeURIComponent(captureId)}/refund`, {
        method: "POST",
        headers: ppHeaders(token, { "PayPal-Request-Id": key }),
        body: JSON.stringify({ amount: { currency_code: currency, value: fixed } }),
    });
    return { accepted: !!r.id && r.status !== "FAILED" && r.status !== "CANCELLED", done: r.status === "COMPLETED", refundId: r.id, message: r.status };
}

export async function paypalTest(config) {
    await paypalToken(config);
    return "PayPal login works";
}
