"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { fetchApi } from "@/lib/utils";

/**
 * The customer's delivery choice: one pincode, date and time slot for the whole order.
 * It is picked on a product page or at checkout and remembered on this device. The list
 * of open slots always comes fresh from the server, so a slot that has closed since the
 * last visit drops out by itself.
 */
const STORAGE_KEY = "florbloom-delivery";
const DeliveryContext = createContext(null);

const readSaved = () => {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    } catch {
        return {};
    }
};

export const useDelivery = () => useContext(DeliveryContext);

export function DeliveryProvider({ children }) {
    const [options, setOptions] = useState(null); // server answer for the current pincode + date
    const [slotId, setSlotId] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const latest = useRef(0);

    const load = useCallback(async (pincode, date, wantedSlotId) => {
        const request = ++latest.current;
        setLoading(true);
        setError("");
        try {
            const query = new URLSearchParams({ pincode, ...(date && { date }) });
            const res = await fetchApi(`/public/delivery/options?${query}`);
            if (request !== latest.current) return;
            const data = { ...res.data, receivedAt: Date.now() };
            const stillOpen =
                data.date === date &&
                data.methods?.some((m) => m.slots.some((s) => s.id === wantedSlotId && s.available));
            setOptions(data);
            setSlotId(stillOpen ? wantedSlotId : null);
        } catch (err) {
            if (request === latest.current) setError(err.message || "Could not check this pincode. Please try again.");
        } finally {
            if (request === latest.current) setLoading(false);
        }
    }, []);

    useEffect(() => {
        const saved = readSaved();
        if (saved.pincode) load(saved.pincode, saved.date, saved.slotId);
    }, [load]);

    useEffect(() => {
        if (!options) return;
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ pincode: options.pincode, date: options.date, slotId }));
        } catch {
            // Private browsing: the choice just isn't remembered
        }
    }, [options, slotId]);

    const value = useMemo(() => {
        const method = options?.methods?.find((m) => m.slots.some((s) => s.id === slotId));
        const slot = method?.slots.find((s) => s.id === slotId);
        return {
            options,
            loading,
            error,
            pincode: options?.pincode || "",
            unserviceable: options?.serviceable === false,
            // Set once pincode, date and time are all picked
            chosen: slot
                ? { date: options.date, slotId, slotLabel: slot.label, methodName: method.name, charge: method.charge }
                : null,
            // Keeps the chosen date and slot when they are open for the new pincode too
            checkPincode: (code) => load(code, options?.date, slotId),
            pickDate: (date) => load(options.pincode, date, slotId),
            pickSlot: setSlotId,
            refresh: () => options && load(options.pincode, options.date, slotId),
        };
    }, [options, slotId, loading, error, load]);

    return <DeliveryContext.Provider value={value}>{children}</DeliveryContext.Provider>;
}

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/**
 * "Fri, 14 Feb" from "2027-02-14". Written by hand: the browser and the server put the
 * commas in different places, and React redraws the page when their texts differ.
 */
export const formatDeliveryDate = (date, format = { weekday: "short", day: "numeric", month: "short" }) => {
    const d = new Date(`${date}T00:00:00Z`);
    const name = (names, i, style) => (style === "short" ? names[i].slice(0, 3) : names[i]);
    const day = [
        format.day && d.getUTCDate(),
        format.month && name(MONTH_NAMES, d.getUTCMonth(), format.month),
        format.year && d.getUTCFullYear(),
    ].filter(Boolean).join(" ");
    return [format.weekday && name(DAY_NAMES, d.getUTCDay(), format.weekday), day].filter(Boolean).join(", ");
};
