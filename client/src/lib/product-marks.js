"use client";

import { useEffect, useState } from "react";
import { fetchApi } from "@/lib/utils";

// One shared request for the whole page: badges of every product, and which ones are personalised
const NONE = { badges: {}, personalised: [] };
let cached = null;
let inflight = null;

const load = () => {
    if (cached) return Promise.resolve(cached);
    inflight ||= fetchApi("/public/product-marks")
        .then((res) => (cached = res.data))
        .catch(() => NONE) // the cards work without them; try again on the next page
        .finally(() => (inflight = null));
    return inflight;
};

export function useProductMarks(productId) {
    const [marks, setMarks] = useState(cached || NONE);
    useEffect(() => {
        let active = true;
        load().then((m) => active && setMarks(m));
        return () => {
            active = false;
        };
    }, []);
    return { badges: marks.badges[productId] || [], personalised: marks.personalised.includes(productId) };
}
