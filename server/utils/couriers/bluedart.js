import { http, cleanPhone, isCod, orderWeightKg, itemsText, findEvents, normalizeEvents } from "./common.js";

export const meta = {
    provider: "BLUEDART",
    label: "Blue Dart",
    website: "https://www.bluedart.com",
    help: "From your Blue Dart developer portal / account manager: Client ID & Secret (API gateway), Login ID, Licence key and Customer code.",
    trackUrl: (awb) => `https://www.bluedart.com/tracking?trackFor=0&trackNo=${awb}`,
    guide: {
        steps: [
          "You need a Blue Dart account with a Customer code and a Login ID. If you do not have API access, ask your Blue Dart sales / account manager to enable the API (Waybill generation, Tracking).",
          "Blue Dart gives you: Client ID and Client secret (API gateway), Licence key, Login ID, Customer code. Enter all of them here.",
          "Origin area code is the 3-letter code of your pickup city (for example DEL for Delhi, BOM for Mumbai). It is printed on your Blue Dart account details.",
          "Keep Mode = Test first and press Test connection (it only logs in). Then book one practice order. When it works, enter the live keys and switch to Live.",
          "Blue Dart labels are printed from the Blue Dart portal, not from here."
],
        links: [{"label":"Blue Dart website","url":"https://www.bluedart.com"},{"label":"Blue Dart contact us","url":"https://www.bluedart.com/contact-us"}],
    },
    fields: [
        { key: "clientId", label: "Client ID", secret: true, required: true },
        { key: "clientSecret", label: "Client secret", secret: true, required: true },
        { key: "licenceKey", label: "Licence key", secret: true, required: true },
        { key: "loginId", label: "Login ID", required: true },
        { key: "customerCode", label: "Customer code", required: true },
        { key: "originArea", label: "Origin area code", required: true, help: "3-letter area code of your pickup city, e.g. DEL." },
        { key: "productCode", label: "Product code", default: "A", help: "A = Air (default), E = Surface." },
        { key: "baseUrl", label: "API address (optional)", help: "Leave empty to use the standard Test / Live address." },
    ],
    defaults: { test: "https://apigateway-sandbox.bluedart.com", live: "https://apigateway.bluedart.com" },
};

const base = (cfg, env) => (cfg.baseUrl || meta.defaults[env] || meta.defaults.test).replace(/\/$/, "");
const tokenCache = new Map();

async function jwt(cfg, creds, env) {
    const key = `${env}:${creds.clientId}`;
    const hit = tokenCache.get(key);
    if (hit && hit.exp > Date.now()) return hit.token;
    const r = await http(`${base(cfg, env)}/in/transportation/token/v1/login`, { headers: { ClientID: creds.clientId, clientSecret: creds.clientSecret } });
    const token = r?.JWTToken;
    if (!token) throw new Error("Blue Dart did not return a login token. Check Client ID / Secret");
    tokenCache.set(key, { token, exp: Date.now() + 10 * 3600 * 1000 });
    return token;
}

const profile = (cfg, creds) => ({ Api_type: "S", LicenceKey: creds.licenceKey, LoginID: cfg.loginId });
const hdr = async (cfg, creds, env) => ({ JWTToken: await jwt(cfg, creds, env) });
const chunk3 = (s, n) => [String(s || "").slice(0, n), String(s || "").slice(n, n * 2), String(s || "").slice(n * 2, n * 3)];
const statusText = (res) => (res?.Status || []).map((s) => s.StatusInformation).filter(Boolean).join("; ");

export async function book({ order, cfg, creds, pickup, env, settings }) {
    const a = order.shippingAddress;
    const cod = isCod(order);
    const total = Number(order.total);
    const [c1, c2, c3] = chunk3(a.street, 30);
    const [p1, p2, p3] = chunk3(`${pickup.address} ${pickup.address2 || ""}`.trim(), 30);
    const consignee = a.name || order.user?.name || "Customer";
    const body = {
        Request: {
            Consignee: {
                ConsigneeAddress1: c1, ConsigneeAddress2: c2, ConsigneeAddress3: c3,
                ConsigneeAttention: consignee, ConsigneeMobile: cleanPhone(a.phone || order.user?.phone),
                ConsigneeName: consignee, ConsigneePincode: a.postalCode, ConsigneeTelephone: "",
            },
            Services: {
                AWBNo: "", ActualWeight: orderWeightKg(order, settings),
                CollectableAmount: cod ? total : 0,
                Commodity: { CommodityDetail1: itemsText(order).slice(0, 30) },
                CreditReferenceNo: order.orderNumber,
                DeclaredValue: total,
                Dimensions: [{ Breadth: settings.defaultBreadth, Count: 1, Height: settings.defaultHeight, Length: settings.defaultLength }],
                InvoiceNo: "", IsReversePickup: false, PackType: "",
                PickupDate: `/Date(${Date.now() + 24 * 3600 * 1000})/`, PickupTime: "1600",
                PieceCount: "1", ProductCode: cfg.productCode || "A", ProductType: 1,
                SubProductCode: cod ? "C" : "P", RegisterPickup: true, SpecialInstruction: "",
            },
            Shipper: {
                CustomerAddress1: p1, CustomerAddress2: p2, CustomerAddress3: p3,
                CustomerCode: cfg.customerCode, CustomerMobile: cleanPhone(pickup.phone),
                CustomerName: pickup.name, CustomerPincode: pickup.pincode, CustomerTelephone: "",
                OriginArea: cfg.originArea, Sender: pickup.name, VendorCode: "",
            },
        },
        Profile: profile(cfg, creds),
    };
    const r = await http(`${base(cfg, env)}/in/transportation/waybill/v1/GenerateWayBill`, { method: "POST", headers: await hdr(cfg, creds, env), body });
    const res = r?.GenerateWayBillResult || r;
    if (res?.IsError || !res?.AWBNo) {
        throw new Error(`Blue Dart refused the shipment: ${statusText(res) || JSON.stringify(r).slice(0, 250)}`);
    }
    return { waybill: String(res.AWBNo), ref: order.orderNumber };
}

export async function cancel({ waybill, cfg, creds, env }) {
    const r = await http(`${base(cfg, env)}/in/transportation/waybill/v1/CancelWaybill`, {
        method: "POST", headers: await hdr(cfg, creds, env), body: { Request: { AWBNo: waybill }, Profile: profile(cfg, creds) },
    });
    const res = r?.CancelWaybillResult || r;
    if (res?.IsError) throw new Error(`Blue Dart could not cancel: ${statusText(res)}`);
    return r;
}

export async function track({ waybill, cfg, creds, env }) {
    const q = new URLSearchParams({ handler: "tnt", action: "custawbquery", loginid: cfg.loginId, awb: "awb", numbers: waybill, format: "json", lickey: creds.licenceKey, verno: "1", scan: "1" });
    const r = await http(`${base(cfg, env)}/in/transportation/tracking/v1/shipment?${q}`, { headers: await hdr(cfg, creds, env) });
    const ship = r?.ShipmentData?.Shipment;
    const first = Array.isArray(ship) ? ship[0] : ship;
    const events = normalizeEvents(findEvents(first?.Scans || first || r));
    const status = first?.Status || events[0]?.status || "";
    return { status: typeof status === "string" ? status : "", events };
}

export const label = null; // Blue Dart labels are printed from the Blue Dart portal

export async function test({ cfg, creds, env }) {
    await jwt(cfg, creds, env);
    return "Blue Dart login works";
}
