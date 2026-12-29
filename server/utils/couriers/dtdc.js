import { http, cleanPhone, isCod, orderWeightKg, itemsText, findEvents, normalizeEvents } from "./common.js";

export const meta = {
    provider: "DTDC",
    label: "DTDC",
    website: "https://www.dtdc.in",
    help: "Ask your DTDC / Shipsy account manager for the API key and Customer code. Use Test first, then switch to Live with the live key.",
    trackUrl: (awb) => `https://www.dtdc.in/tracking.asp?awb=${awb}`,
    guide: {
        steps: [
          "You need a DTDC business account with API access (it is not the normal booking account). If you do not have it, write to your DTDC account manager and ask for: Shipsy API access, API key and Customer code.",
          "DTDC will first give you TEST (demo) details. Enter them here, keep Mode = Test, save, and press Test connection.",
          "Book one practice order from an order page. If it works, ask DTDC for the LIVE API key, enter it, switch Mode to Live and save.",
          "Service type must match your DTDC contract (for example B2C SMART EXPRESS). Ask your account manager if unsure.",
          "Pickup address: enter below, or leave empty to reuse your Delhivery pickup address. It must be a pickup point registered with DTDC."
],
        links: [{"label":"DTDC website","url":"https://www.dtdc.in"},{"label":"DTDC contact / business enquiry","url":"https://www.dtdc.in/contact-us.asp"}],
    },
    fields: [
        { key: "apiKey", label: "API key", secret: true, required: true, help: "Sent as the api-key header." },
        { key: "customerCode", label: "Customer code", required: true, help: "Your DTDC customer code, e.g. GL1234." },
        { key: "serviceType", label: "Service type", default: "B2C SMART EXPRESS", help: "As on your DTDC contract, e.g. B2C SMART EXPRESS, B2C PRIORITY, GROUND EXPRESS." },
        { key: "baseUrl", label: "API address (optional)", help: "Leave empty to use the standard Test / Live address." },
    ],
    defaults: { test: "https://alphademodashboardapi.shipsy.io", live: "https://dtdcapi.shipsy.io" },
};

const base = (cfg, env) => (cfg.baseUrl || meta.defaults[env] || meta.defaults.test).replace(/\/$/, "");
const auth = (creds) => ({ "api-key": creds.apiKey });

export async function book({ order, cfg, creds, pickup, env, settings }) {
    const a = order.shippingAddress;
    const cod = isCod(order);
    const o = {
        name: pickup.name, phone: cleanPhone(pickup.phone), address_line_1: pickup.address,
        address_line_2: pickup.address2 || "", pincode: pickup.pincode, city: pickup.city, state: pickup.state,
    };
    const body = {
        consignments: [{
            customer_code: cfg.customerCode,
            service_type_id: cfg.serviceType || "B2C SMART EXPRESS",
            load_type: "NON-DOCUMENT",
            description: itemsText(order),
            dimension_unit: "cm", length: settings.defaultLength, width: settings.defaultBreadth, height: settings.defaultHeight,
            weight_unit: "kg", weight: orderWeightKg(order, settings),
            declared_value: Number(order.total),
            num_pieces: 1,
            customer_reference_number: order.orderNumber,
            reference_number: "",
            is_risk_surcharge_applicable: false,
            origin_details: o,
            destination_details: {
                name: a.name || order.user?.name || "Customer",
                phone: cleanPhone(a.phone || order.user?.phone),
                address_line_1: a.street, address_line_2: "", pincode: a.postalCode, city: a.city, state: a.state,
            },
            return_details: o,
            ...(cod ? { cod_amount: Number(order.total), cod_collection_mode: "cash" } : {}),
        }],
    };
    const r = await http(`${base(cfg, env)}/api/customer/integration/consignment/softdata`, { method: "POST", headers: auth(creds), body });
    const row = r?.data?.[0];
    if (!row?.success || !row.reference_number) {
        throw new Error(`DTDC refused the shipment: ${row?.message || row?.reason || JSON.stringify(r).slice(0, 250)}`);
    }
    return { waybill: row.reference_number, ref: row.customer_reference_number || order.orderNumber };
}

export async function cancel({ waybill, cfg, creds, env }) {
    const r = await http(`${base(cfg, env)}/api/customer/integration/consignment/cancel`, {
        method: "POST", headers: auth(creds), body: { AWBNo: [waybill], customerCode: cfg.customerCode },
    });
    if (r?.success === false || r?.status === "FAILED") throw new Error(`DTDC could not cancel: ${r.message || JSON.stringify(r).slice(0, 200)}`);
    return r;
}

export async function track({ waybill, cfg, creds, env }) {
    const r = await http(`${base(cfg, env)}/api/customer/integration/consignment/track?reference_number=${encodeURIComponent(waybill)}`, { headers: auth(creds) });
    const events = normalizeEvents(findEvents(r));
    const status = r?.data?.status || r?.status || events[0]?.status || "";
    return { status: typeof status === "string" ? status : "", events };
}

export async function label({ waybill, cfg, creds, env }) {
    return http(`${base(cfg, env)}/api/customer/integration/consignment/shippinglabel/stream?reference_number=${encodeURIComponent(waybill)}&label_code=SHIP_LABEL_4X6&label_format=pdf`, { headers: auth(creds), raw: true });
}

export async function test({ cfg, creds, env }) {
    // Asking about a made-up AWB only proves the key is accepted (401/403 means a bad key).
    try {
        await http(`${base(cfg, env)}/api/customer/integration/consignment/track?reference_number=TESTCONNECTION`, { headers: auth(creds) });
    } catch (e) {
        if (/HTTP (401|403)/.test(e.message)) throw new Error("DTDC rejected the API key");
    }
    return "DTDC accepted the API key";
}
