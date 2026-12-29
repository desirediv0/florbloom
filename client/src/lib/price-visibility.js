"use client";

import { useEffect, useState } from "react";
import { fetchApi } from "@/lib/utils";

// One shared request for the whole page (every product card used to fetch this on its own).
let cached = null;
let inflight = null;

function load() {
    if (cached) return Promise.resolve(cached);
    if (!inflight) {
        inflight = fetchApi("/public/price-visibility-settings")
            .then((res) => {
                cached = { hidePricesForGuests: !!res?.data?.hidePricesForGuests };
                return cached;
            })
            .catch(() => ({ hidePricesForGuests: false })) // don't cache a failure, just show prices
            .finally(() => {
                inflight = null;
            });
    }
    return inflight;
}

/**
 * Price visibility for guests.
 *  - `loaded` is false until the setting is known: show a neutral placeholder (no price, no
 *    "Login for price") so nothing flashes or flips after the page appears.
 */
export function usePriceVisibility() {
    const [settings, setSettings] = useState(cached);

    useEffect(() => {
        let active = true;
        load().then((s) => active && setSettings(s));
        return () => {
            active = false;
        };
    }, []);

    return { loaded: settings !== null, hidePricesForGuests: settings?.hidePricesForGuests ?? false };
}
