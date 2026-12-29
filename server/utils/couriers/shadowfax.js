import { http, cleanPhone, isCod, orderWeightKg, findEvents, normalizeEvents } from "./common.js";

export const meta = {
    provider: "SHADOWFAX",
    label: "Shadowfax",
    website: "https://shadowfax.in",
    help: "Get the API token from your Shadowfax account manager (separate tokens for Test and Live).",
    trackUrl: (awb) => `https://tracker.shadowfax.in/#/track/${awb}`,
    guide: {
        steps: [
          "You need a Shadowfax business (client) account. Contact your Shadowfax account manager and ask for API access and an API token.",
          "Shadowfax gives separate tokens for Test (staging) and Live. Enter the test token first, keep Mode = Test, save and press Test connection.",
          "Book one practice order from an order page. When it works, enter the live token, switch Mode to Live and save.",
          "Your pickup address must be registered with Shadowfax. Enter it below, or leave empty to reuse your Delhivery pickup address.",
          "Shadowfax labels are printed from the Shadowfax dashboard, not from here."
],
        links: [{"label":"Shadowfax website","url":"https://shadowfax.in"},{"label":"Shadowfax contact","url":"https://shadowfax.in/contact"}],
    },
    fields: [
        { key: "apiToken", label: "API token", secret: true, required: true, help: "Sent as: Authorization: Token <token>" },
        { key: "baseUrl", label: "API address (optional)", help: "Leave empty to use the standard Test / Live address." },
    ],
    defaults: { test: "https://dale.staging.shadowfax.in", live: "https://dale.shadowfax.in" },
};

const base = (cfg, env) => (cfg.baseUrl || meta.defaults[env] || meta.defaults.test).replace(/\/$/, "");
const auth = (creds) => ({ Authorization: `Token ${creds.apiToken}` });

export async function book({ order, cfg, creds, pickup, env, settings }) {
    const a = order.shippingAddress;
    const cod = isCod(order);
    const total = Number(order.total);
    const place = {
        name: pickup.name, contact: cleanPhone(pickup.phone), address_line_1: pickup.address,
        address_line_2: pickup.address2 || "", city: pickup.city, state: pickup.state, pincode: pickup.pincode,
    };
    const body = {
        order_details: {
            client_order_id: order.orderNumber,
            actual_weight: Math.round(orderWeightKg(order, settings) * 1000),
            product_value: total,
            payment_mode: cod ? "COD" : "Prepaid",
            ...(cod ? { cod_amount: total } : {}),
            total_amount: total,
        },
        customer_details: {
            name: a.name || order.user?.name || "Customer",
            contact: cleanPhone(a.phone || order.user?.phone),
            address_line_1: a.street, address_line_2: "", city: a.city, state: a.state, pincode: a.postalCode,
        },
        pickup_details: place,
        rts_details: place,
        product_details: (order.items || []).map((i) => ({
            sku_name: i.product?.name || "Item", price: Number(i.price), quantity: i.quantity,
        })),
    };
    const r = await http(`${base(cfg, env)}/api/v3/clients/orders/`, { method: "POST", headers: auth(creds), body });
    const awb = r?.data?.awb_number || r?.data?.order_id || r?.awb_number;
    if (!awb) throw new Error(`Shadowfax refused the shipment: ${r?.message || JSON.stringify(r).slice(0, 250)}`);
    return { waybill: String(awb), ref: order.orderNumber };
}

export async function cancel({ waybill, cfg, creds, env }) {
    const r = await http(`${base(cfg, env)}/api/v2/clients/orders/cancel/`, {
        method: "POST", headers: auth(creds), body: { awb_number: waybill, cancel_reason: "Cancelled by merchant" },
    });
    if (r?.success === false) throw new Error(`Shadowfax could not cancel: ${r.message || JSON.stringify(r).slice(0, 200)}`);
    return r;
}

export async function track({ waybill, cfg, creds, env }) {
    const r = await http(`${base(cfg, env)}/api/v2/clients/orders/track/?awb_number=${encodeURIComponent(waybill)}`, { headers: auth(creds) });
    const events = normalizeEvents(findEvents(r));
    const status = r?.data?.status || r?.status || events[0]?.status || "";
    return { status: typeof status === "string" ? status : "", events };
}

export const label = null; // Shadowfax labels are printed from the Shadowfax dashboard

export async function test({ cfg, creds, env }) {
    try {
        await http(`${base(cfg, env)}/api/v2/clients/orders/track/?awb_number=TESTCONNECTION`, { headers: auth(creds) });
    } catch (e) {
        if (/HTTP (401|403)/.test(e.message)) throw new Error("Shadowfax rejected the API token");
    }
    return "Shadowfax accepted the API token";
}
