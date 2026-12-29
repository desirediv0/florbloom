// One place to report shopping events to every tracker that is switched on in the admin panel
// (Meta Pixel, Google Analytics, Google Tag Manager). Each call is a no-op when that tracker
// isn't loaded, so it is always safe to call and never slows anything down.

const META_EVENT = {
    add_to_cart: "AddToCart",
    begin_checkout: "InitiateCheckout",
    purchase: "Purchase",
    view_item: "ViewContent",
};

/**
 * @param {"add_to_cart"|"begin_checkout"|"purchase"|"view_item"} name
 * @param {{ value?: number, currency?: string, items?: Array<{item_id: string, item_name?: string, price?: number, quantity?: number}>, transactionId?: string }} data
 */
export function trackEvent(name, data = {}) {
    if (typeof window === "undefined") return;
    try {
        const currency = data.currency || "INR";
        const items = (data.items || []).filter((i) => i && i.item_id);
        const value = data.value > 0 ? Number(data.value) : undefined;

        // Meta Pixel
        if (typeof window.fbq === "function" && META_EVENT[name]) {
            window.fbq("track", META_EVENT[name], {
                currency,
                value,
                content_type: "product",
                content_ids: items.map((i) => i.item_id),
                num_items: items.reduce((n, i) => n + (i.quantity || 1), 0) || undefined,
            });
        }

        const payload = { currency, value, items, ...(data.transactionId ? { transaction_id: data.transactionId } : {}) };

        // Google Analytics 4 (gtag is defined when a GA ID is set)
        if (typeof window.gtag === "function") {
            window.gtag("event", name, payload);
        }

        // Google Tag Manager (only when GTM is on; GA inside GTM listens to these)
        if (Array.isArray(window.dataLayer) && !window.gtag) {
            window.dataLayer.push({ event: name, ecommerce: payload });
        }
    } catch {
        /* tracking must never break the page */
    }
}

/** Meta Pixel does not see client-side page changes on its own: report each one. */
export function trackPageView() {
    if (typeof window === "undefined") return;
    try {
        if (typeof window.fbq === "function") window.fbq("track", "PageView");
        if (Array.isArray(window.dataLayer) && !window.gtag) window.dataLayer.push({ event: "page_view" });
    } catch {
        /* ignore */
    }
}
