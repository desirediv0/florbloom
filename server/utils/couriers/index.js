import { notifyCustomer } from "../notify.js";
/**
 * Blue Dart / DTDC / Shadowfax: settings storage + shipment orchestration.
 * Every credential and code is entered by the admin (CourierSetting row); nothing is hardcoded.
 */
import crypto from "crypto";
import { prisma } from "../../config/db.js";
import { encrypt, decrypt, maskSecret } from "../encryption.js";
import sendEmail from "../sendEmail.js";
import { getOrderShippedTemplate } from "../../email/temp/EmailTemplate.js";
import { queueReviewRequest } from "../reviewRequest.js";
import { getDefaultPickupAddress } from "../delhivery.js";
import * as bluedart from "./bluedart.js";
import * as dtdc from "./dtdc.js";
import * as shadowfax from "./shadowfax.js";

export const ADAPTERS = { BLUEDART: bluedart, DTDC: dtdc, SHADOWFAX: shadowfax };
export const EXTRA_PROVIDERS = Object.keys(ADAPTERS);
export const isExtraProvider = (p) => EXTRA_PROVIDERS.includes(p);

// Pickup fields are shared by all three couriers. When left empty the Delhivery default pickup address is used.
export const PICKUP_FIELDS = [
    { key: "pickupName", label: "Pickup contact name" },
    { key: "pickupPhone", label: "Pickup phone" },
    { key: "pickupAddress", label: "Pickup address" },
    { key: "pickupAddress2", label: "Pickup address line 2" },
    { key: "pickupCity", label: "Pickup city" },
    { key: "pickupState", label: "Pickup state" },
    { key: "pickupPincode", label: "Pickup pincode" },
];

const adapter = (provider) => {
    const a = ADAPTERS[provider];
    if (!a) throw new Error("Unknown courier");
    return a;
};

export async function getSetting(provider) {
    adapter(provider);
    return (
        (await prisma.courierSetting.findUnique({ where: { provider } })) ||
        (await prisma.courierSetting.create({ data: { provider, webhookSecret: crypto.randomBytes(16).toString("hex") } }))
    );
}

const readCreds = (s) => {
    if (!s.credentials) return {};
    try { return JSON.parse(decrypt(s.credentials)); } catch { return {}; }
};
const readCfg = (s) => (s.config && typeof s.config === "object" ? s.config : {});

export async function publicView(provider) {
    const a = adapter(provider);
    const s = await getSetting(provider);
    const creds = readCreds(s);
    const cfg = readCfg(s);
    const values = {};
    for (const f of a.meta.fields) {
        values[f.key] = f.secret ? (creds[f.key] ? maskSecret(creds[f.key]) : "") : cfg[f.key] ?? f.default ?? "";
    }
    for (const f of PICKUP_FIELDS) values[f.key] = cfg[f.key] || "";
    const missing = a.meta.fields.filter((f) => f.required && !(f.secret ? creds[f.key] : cfg[f.key])).map((f) => f.label);
    return {
        provider,
        label: a.meta.label,
        website: a.meta.website,
        help: a.meta.help,
        guide: a.meta.guide || { steps: [], links: [] },
        fields: a.meta.fields.map(({ key, label, secret, required, help, default: d }) => ({ key, label, secret: !!secret, required: !!required, help, default: d })),
        pickupFields: PICKUP_FIELDS,
        values,
        isEnabled: s.isEnabled,
        environment: s.environment,
        bookingMode: s.bookingMode,
        defaultLength: s.defaultLength,
        defaultBreadth: s.defaultBreadth,
        defaultHeight: s.defaultHeight,
        defaultWeight: s.defaultWeight,
        webhookSecret: s.webhookSecret,
        canLabel: !!a.label,
        configured: missing.length === 0,
        missing,
    };
}

const num = (v, fallback) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : fallback;
};

export async function saveSetting(provider, body, adminId) {
    const a = adapter(provider);
    const s = await getSetting(provider);
    const creds = readCreds(s);
    const cfg = { ...readCfg(s) };
    const input = body.values || {};
    for (const f of a.meta.fields) {
        if (input[f.key] === undefined) continue;
        const v = String(input[f.key]).trim();
        if (f.secret) {
            if (v.includes("****")) continue; // masked value sent back: keep the stored one
            if (v) creds[f.key] = v; else delete creds[f.key];
        } else if (v) cfg[f.key] = v;
        else delete cfg[f.key];
    }
    for (const f of PICKUP_FIELDS) {
        if (input[f.key] === undefined) continue;
        const v = String(input[f.key]).trim();
        if (v) cfg[f.key] = v; else delete cfg[f.key];
    }
    const data = {
        credentials: Object.keys(creds).length ? encrypt(JSON.stringify(creds)) : null,
        config: cfg,
        updatedBy: adminId || null,
    };
    if (body.isEnabled !== undefined) data.isEnabled = !!body.isEnabled;
    if (body.environment !== undefined) {
        if (!["test", "live"].includes(body.environment)) throw new Error("Mode must be test or live");
        data.environment = body.environment;
    }
    if (body.bookingMode !== undefined) {
        if (!["AUTO", "MANUAL"].includes(body.bookingMode)) throw new Error("Booking mode must be AUTO or MANUAL");
        data.bookingMode = body.bookingMode;
    }
    data.defaultLength = num(body.defaultLength, s.defaultLength);
    data.defaultBreadth = num(body.defaultBreadth, s.defaultBreadth);
    data.defaultHeight = num(body.defaultHeight, s.defaultHeight);
    data.defaultWeight = num(body.defaultWeight, s.defaultWeight);
    if (data.isEnabled) {
        const missing = a.meta.fields.filter((f) => f.required && !(f.secret ? creds[f.key] : cfg[f.key]));
        if (missing.length) throw new Error(`Fill these first: ${missing.map((m) => m.label).join(", ")}`);
    }
    await prisma.courierSetting.update({ where: { provider }, data });
    return publicView(provider);
}

async function context(provider) {
    const a = adapter(provider);
    const s = await getSetting(provider);
    const cfg = { ...Object.fromEntries(a.meta.fields.filter((f) => f.default).map((f) => [f.key, f.default])), ...readCfg(s) };
    return { a, s, cfg, creds: readCreds(s), env: s.environment, settings: s };
}

export async function testConnection(provider) {
    const c = await context(provider);
    return c.a.test({ cfg: c.cfg, creds: c.creds, env: c.env });
}

async function resolvePickup(cfg) {
    if (cfg.pickupPincode && cfg.pickupAddress && cfg.pickupPhone) {
        return {
            name: cfg.pickupName || "Warehouse", phone: cfg.pickupPhone, address: cfg.pickupAddress,
            address2: cfg.pickupAddress2 || "", city: cfg.pickupCity || "", state: cfg.pickupState || "", pincode: cfg.pickupPincode,
        };
    }
    const d = await getDefaultPickupAddress();
    if (!d) throw new Error("Add a pickup address in the courier settings first");
    return { name: d.name, phone: d.phone, address: d.address, address2: d.address2 || "", city: d.city, state: d.state, pincode: d.pincode };
}

const loadOrder = (orderId) =>
    prisma.order.findUnique({
        where: { id: orderId },
        include: { user: true, shippingAddress: true, items: { include: { product: true, variant: true } } },
    });

// Books the order with the chosen courier. `manual` = admin pressed the button (ignores AUTO/MANUAL mode).
export async function bookOrder(provider, orderId, { manual = false } = {}) {
    const c = await context(provider);
    if (!manual && (c.s.bookingMode !== "AUTO" || !c.s.isEnabled)) return null;
    if (!c.s.isEnabled) throw new Error(`${c.a.meta.label} is switched off in the courier settings`);
    const order = await loadOrder(orderId);
    if (!order) throw new Error("Order not found");
    if (!order.shippingAddress) throw new Error("Order has no shipping address");
    if (order.status === "CANCELLED") throw new Error("This order is cancelled");
    if (order.extCourierWaybill && order.extCourierStatus !== "CANCELLED") throw new Error("This order already has a shipment");
    const pickup = await resolvePickup(c.cfg);
    const r = await c.a.book({ order, cfg: c.cfg, creds: c.creds, pickup, env: c.env, settings: c.s });
    await prisma.order.update({
        where: { id: orderId },
        data: { courierProvider: provider, extCourierWaybill: r.waybill, extCourierRef: r.ref || null, extCourierStatus: "CREATED" },
    });
    try {
        if (order.user?.email) {
            await notifyCustomer({ event: "ORDER_SHIPPED", vars: { name: order.user.name || "Customer", order_number: order.orderNumber, courier: c.a.meta.label, tracking_number: r.waybill },
                email: order.user.email,
                subject: `Your Order #${order.orderNumber} Has Been Shipped! - Track with Waybill: ${r.waybill}`,
                html: getOrderShippedTemplate({
                    userName: order.user.name || "Customer", orderNumber: order.orderNumber, awbCode: r.waybill,
                    courierName: c.a.meta.label, estimatedDelivery: null, shippingAddress: order.shippingAddress,
                }),
            });
        }
    } catch (e) {
        console.error(`${provider} tracking email failed:`, e.message);
    }
    return r;
}

export const anyExtraCourierEnabled = async () => (await prisma.courierSetting.count({ where: { isEnabled: true } })) > 0;

// Cancels at the courier only (no database writes), so it is safe inside a transaction.
export async function cancelAtCourier(order) {
    const provider = order.courierProvider;
    if (!isExtraProvider(provider) || !order.extCourierWaybill) throw new Error("No shipment to cancel");
    const c = await context(provider);
    await c.a.cancel({ waybill: order.extCourierWaybill, order, cfg: c.cfg, creds: c.creds, env: c.env });
}

export async function cancelOrderShipment(order) {
    const provider = order.courierProvider;
    if (!isExtraProvider(provider) || !order.extCourierWaybill) throw new Error("No shipment to cancel");
    await cancelAtCourier(order);
    await prisma.order.update({ where: { id: order.id }, data: { extCourierStatus: "CANCELLED" } });
}

const TRANSIT = /transit|dispatch|out for delivery|picked|shipped|reached|arrived|in scan|out scan|manifest/i;
const DELIVERED = /^delivered|shipment delivered|delivered to/i;
const NOT_OK = /undeliver|not delivered|rto|return|cancel|fail/i;

export async function applyStatus(order, status, location = "") {
    if (!status) return false;
    const upper = /cancel/i.test(status);
    const data = { extCourierStatus: upper ? "CANCELLED" : String(status).slice(0, 120) };
    const delivered = DELIVERED.test(status) && !NOT_OK.test(status);
    if (delivered) data.status = "DELIVERED";
    else if (TRANSIT.test(status) && !NOT_OK.test(status) && ["PENDING", "PROCESSING", "PAID"].includes(order.status)) data.status = "SHIPPED";
    else if (TRANSIT.test(status) && !NOT_OK.test(status) && order.status === "SHIPPED") data.status = "SHIPPED";
    await prisma.order.update({ where: { id: order.id }, data });
    const tracking = await prisma.tracking.findUnique({ where: { orderId: order.id } });
    if (tracking) {
        await prisma.tracking.update({
            where: { orderId: order.id },
            data: { status: delivered ? "DELIVERED" : "IN_TRANSIT", ...(delivered && { deliveredAt: new Date() }) },
        });
        await prisma.trackingUpdate.create({
            data: { trackingId: tracking.id, status: delivered ? "DELIVERED" : "IN_TRANSIT", location: location || "", description: String(status).slice(0, 200) },
        });
    }
    if (delivered && order.status !== "DELIVERED") queueReviewRequest(order.id);
    return true;
}

export async function trackOrder(order) {
    const provider = order.courierProvider;
    if (!isExtraProvider(provider) || !order.extCourierWaybill) throw new Error("This order has no shipment");
    const c = await context(provider);
    const t = await c.a.track({ waybill: order.extCourierWaybill, order, cfg: c.cfg, creds: c.creds, env: c.env });
    if (t.status) await applyStatus(order, t.status, t.events?.[0]?.location || "");
    return { ...t, trackUrl: c.a.meta.trackUrl(order.extCourierWaybill) };
}

export async function labelFor(order) {
    const provider = order.courierProvider;
    if (!isExtraProvider(provider) || !order.extCourierWaybill) throw new Error("This order has no shipment");
    const c = await context(provider);
    if (!c.a.label) return null;
    return c.a.label({ waybill: order.extCourierWaybill, order, cfg: c.cfg, creds: c.creds, env: c.env });
}

export const trackUrlFor = (provider, awb) => (ADAPTERS[provider] ? ADAPTERS[provider].meta.trackUrl(awb) : null);

// The three couriers push differently-shaped webhooks, so look for the usual keys.
export async function handleWebhook(provider, body) {
    const pick = (obj, keys) => {
        if (!obj || typeof obj !== "object") return undefined;
        for (const k of keys) if (obj[k] !== undefined && obj[k] !== null && obj[k] !== "") return obj[k];
        for (const v of Object.values(obj)) {
            if (v && typeof v === "object") { const r = pick(v, keys); if (r !== undefined) return r; }
        }
        return undefined;
    };
    const awb = pick(body, ["awb", "awb_number", "AWBNo", "AWB", "waybill", "reference_number", "tracking_number"]);
    const ref = pick(body, ["client_order_id", "customer_reference_number", "order_id", "CreditReferenceNo"]);
    const status = pick(body, ["status", "current_status", "Status", "StatusDescription", "action", "event"]);
    const location = pick(body, ["location", "Location", "city", "hub_name"]) || "";
    let order = null;
    if (awb) order = await prisma.order.findFirst({ where: { extCourierWaybill: String(awb), courierProvider: provider } });
    if (!order && ref) order = await prisma.order.findFirst({ where: { orderNumber: String(ref), courierProvider: provider } });
    if (!order) return false;
    return applyStatus(order, typeof status === "string" ? status : String(status?.name || status || ""), String(location));
}
