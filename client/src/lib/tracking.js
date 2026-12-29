// Tracking IDs come from the admin panel (Settings -> Tracking & Verification), not from code.
// Read on the server and cached for 5 minutes, so it adds no wait to normal page loads.

const API = process.env.NEXT_PUBLIC_API_URL || "";

const EMPTY = {
    googleAnalyticsIds: [],
    googleTagManagerId: "",
    googleSiteVerification: "",
    metaPixelIds: [],
    metaDomainVerification: "",
    bingSiteVerification: "",
    clarityId: "",
};

// The same strict patterns the server enforces. Checked again here before anything is written into a script.
const RE = {
    ga: /^(G|AW|DC)-[A-Z0-9]{4,20}$/,
    gtm: /^GTM-[A-Z0-9]{4,12}$/,
    token: /^[A-Za-z0-9_-]{10,100}$/,
    pixel: /^\d{8,20}$/,
    clarity: /^[a-z0-9]{6,15}$/,
};

const list = (value, re) =>
    String(value || "")
        .split(",")
        .map((v) => v.trim())
        .filter((v) => re.test(v));
const one = (value, re) => (re.test(String(value || "").trim()) ? String(value).trim() : "");

export async function getTracking() {
    // Env fallback only (no ID is hard-coded any more)
    const envPixel = list(process.env.NEXT_PUBLIC_META_PIXEL_ID, RE.pixel);
    try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 1500);
        const res = await fetch(`${API}/public/tracking-settings`, { next: { revalidate: 300 }, signal: controller.signal });
        clearTimeout(timer);
        if (!res.ok) throw new Error(String(res.status));
        const json = await res.json();
        const d = json?.data || {};
        const pixels = list(d.metaPixelIds, RE.pixel);
        return {
            googleAnalyticsIds: list(d.googleAnalyticsIds, RE.ga),
            googleTagManagerId: one(d.googleTagManagerId, RE.gtm),
            googleSiteVerification: one(d.googleSiteVerification, RE.token),
            metaPixelIds: pixels.length ? pixels : envPixel,
            metaDomainVerification: one(d.metaDomainVerification, RE.token),
            bingSiteVerification: one(d.bingSiteVerification, RE.token),
            clarityId: one(d.clarityId, RE.clarity),
        };
    } catch {
        return { ...EMPTY, metaPixelIds: envPixel };
    }
}
