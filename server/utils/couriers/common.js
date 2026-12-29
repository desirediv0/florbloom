// Shared helpers for the Blue Dart / DTDC / Shadowfax adapters.

export const splitName = (full = "") => {
    const parts = String(full).trim().split(/\s+/).filter(Boolean);
    return { first: parts[0] || "Customer", last: parts.slice(1).join(" ") };
};

export const cleanPhone = (p = "") => {
    const digits = String(p).replace(/\D/g, "");
    return digits.length > 10 ? digits.slice(-10) : digits;
};

export const isCod = (order) => order.paymentMethod === "CASH";

export const orderWeightKg = (order, settings) => {
    let kg = 0;
    for (const item of order.items || []) {
        kg += (item.variant?.shippingWeight || settings?.defaultWeight || 0.5) * item.quantity;
    }
    return Math.max(0.1, Math.round(kg * 1000) / 1000);
};

export const itemsText = (order) =>
    (order.items || []).map((i) => `${i.product?.name || "Item"} x${i.quantity}`).join(", ").slice(0, 200);

export async function http(url, { method = "GET", headers = {}, body, timeout = 20000, raw = false } = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
        const res = await fetch(url, {
            method,
            headers: { Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}), ...headers },
            body: body ? JSON.stringify(body) : undefined,
            signal: controller.signal,
        });
        if (raw) {
            if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
            return Buffer.from(await res.arrayBuffer());
        }
        const text = await res.text();
        let json = null;
        try { json = JSON.parse(text); } catch { /* not json */ }
        if (!res.ok) {
            const msg = json?.message || json?.error || json?.Message || text.slice(0, 300);
            throw new Error(`HTTP ${res.status}: ${typeof msg === "string" ? msg : JSON.stringify(msg).slice(0, 300)}`);
        }
        return json ?? { raw: text };
    } catch (e) {
        if (e.name === "AbortError") throw new Error("The courier did not answer in time");
        throw e;
    } finally {
        clearTimeout(timer);
    }
}

// Finds the first array of scan-like objects anywhere in a tracking response.
export function findEvents(json, depth = 0) {
    if (!json || typeof json !== "object" || depth > 5) return [];
    if (Array.isArray(json)) {
        if (json.length && typeof json[0] === "object" && json.some((x) => x && (x.status || x.Status || x.Scan || x.action || x.description))) return json;
        for (const v of json) { const r = findEvents(v, depth + 1); if (r.length) return r; }
        return [];
    }
    for (const v of Object.values(json)) { const r = findEvents(v, depth + 1); if (r.length) return r; }
    return [];
}

export const normalizeEvents = (list) =>
    list.map((e) => ({
        status: String(e.status || e.Status || e.Scan || e.action || e.description || e.ScanDetail || "").slice(0, 120),
        location: String(e.location || e.Location || e.ScannedLocation || e.city || e.hub_name || "").slice(0, 120),
        time: e.time || e.timestamp || e.date || e.ScanDate || e.event_time || e.created || null,
    }));
