"use client";

import { useEffect, useState } from "react";
import { IconCalendar, IconClock, IconLoader2, IconMapPin, IconCircleCheck } from "@tabler/icons-react";
import { fetchApi, formatCurrency } from "@/lib/utils";
import { formatDeliveryDate, useDelivery } from "@/lib/delivery-context";

const HEADING = "flex items-center gap-2 text-[13px] font-semibold text-bloom-ink mb-2.5";
const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bloom-dark focus-visible:ring-offset-1";

/** Time left to book same-day delivery. Uses the server's clock, not the phone's. */
function SameDayCountdown({ closesAt, serverTime, receivedAt, onEnd }) {
    const [left, setLeft] = useState(null);

    useEffect(() => {
        const clockGap = serverTime - receivedAt;
        const tick = () => {
            const ms = closesAt - (Date.now() + clockGap);
            setLeft(ms);
            if (ms <= 0) {
                clearInterval(timer);
                onEnd();
            }
        };
        const timer = setInterval(tick, 1000);
        tick();
        return () => clearInterval(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [closesAt, serverTime, receivedAt]);

    if (left === null || left <= 0) return null;
    const total = Math.floor(left / 1000);
    const text = [Math.floor(total / 3600), Math.floor((total % 3600) / 60), total % 60]
        .map((n) => String(n).padStart(2, "0"))
        .join(":");
    return (
        <p className="flex items-center gap-2 rounded-lg bg-bloom-dark px-3.5 py-2.5 text-[13px] text-white">
            <IconClock className="h-4 w-4 flex-shrink-0" stroke={1.8} />
            <span>
                Order within <strong className="font-semibold tabular-nums">{text}</strong> for delivery today
            </span>
        </p>
    );
}

export function NotifyForm({ pincode }) {
    const [email, setEmail] = useState("");
    const [state, setState] = useState({ busy: false, message: "", done: false });

    const submit = async (e) => {
        e.preventDefault();
        setState({ busy: true, message: "", done: false });
        try {
            const res = await fetchApi("/public/delivery/notify", { method: "POST", body: JSON.stringify({ email, pincode }) });
            setState({ busy: false, message: res.message, done: true });
        } catch (err) {
            setState({ busy: false, message: err.message || "Please try again.", done: false });
        }
    };

    return (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4" role="status">
            <p className="text-[14px] font-semibold text-red-800">We don&apos;t deliver to {pincode} yet</p>
            <p className="mt-1 text-[13px] text-red-800/80">We currently deliver in parts of Delhi and Gurugram.</p>
            {state.done ? (
                <p className="mt-3 text-[13px] font-medium text-green-800">{state.message}</p>
            ) : (
                <form onSubmit={submit} className="mt-3">
                    <label htmlFor="notify-email" className="text-[13px] text-red-900">Notify me when you launch in my area (optional)</label>
                    <div className="mt-1.5 flex gap-2">
                        <input
                            id="notify-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                            placeholder="you@example.com" autoComplete="email"
                            className={`h-11 min-w-0 flex-1 rounded-lg border border-red-200 bg-white px-3 text-[14px] ${FOCUS}`}
                        />
                        <button disabled={state.busy} className={`h-11 rounded-lg bg-bloom-ink px-4 text-[13px] font-medium text-white disabled:opacity-50 ${FOCUS}`}>
                            {state.busy ? "Saving…" : "Notify me"}
                        </button>
                    </div>
                    {state.message && <p className="mt-2 text-[13px] text-red-700">{state.message}</p>}
                </form>
            )}
        </div>
    );
}

/**
 * Pincode, then date, then time.
 * `lockedPincode`: at checkout the pincode is the one of the selected address.
 * `prompt`: shown when the customer tried to continue without choosing.
 */
export default function DeliveryPicker({ lockedPincode, prompt = "" }) {
    const { options, loading, error, pincode, unserviceable, chosen, checkPincode, pickDate, pickSlot, refresh } = useDelivery();
    const [typed, setTyped] = useState("");
    const [openMethod, setOpenMethod] = useState(null);
    const [editing, setEditing] = useState(false);

    useEffect(() => setTyped(pincode), [pincode]);
    useEffect(() => {
        if (lockedPincode && lockedPincode !== pincode) checkPincode(lockedPincode);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [lockedPincode]);

    const serviceable = options?.serviceable && (!lockedPincode || lockedPincode === pincode);
    const methods = serviceable ? options.methods : [];
    const method =
        methods.find((m) => m.code === openMethod) ||
        methods.find((m) => m.name === chosen?.methodName) ||
        methods.find((m) => m.slots.some((s) => s.available)) ||
        methods[0];

    if (serviceable && chosen && !editing) {
        return (
            <div className="flex items-start gap-3 rounded-xl border border-bloom/40 bg-bloom-mist p-4">
                <IconCircleCheck className="mt-0.5 h-5 w-5 flex-shrink-0 text-bloom-dark" stroke={1.8} />
                <div className="min-w-0 flex-1 text-[14px] text-bloom-ink">
                    <p className="font-semibold">{formatDeliveryDate(chosen.date)}, {chosen.slotLabel}</p>
                    <p className="mt-0.5 text-[13px] text-bloom-ink/75">
                        {chosen.methodName} ({chosen.charge > 0 ? formatCurrency(chosen.charge) : "free"}) to {options.area ? `${options.area}, ` : ""}{pincode}
                    </p>
                    <p className="mt-0.5 text-[13px] text-bloom-ink/75">Your whole order arrives in this slot.</p>
                </div>
                <button type="button" onClick={() => setEditing(true)} className={`rounded px-1 py-1 text-[13px] font-semibold text-bloom-dark underline underline-offset-4 ${FOCUS}`}>
                    Change
                </button>
            </div>
        );
    }

    return (
        <div className={`space-y-5 rounded-xl border bg-white p-4 sm:p-5 ${prompt ? "border-bloom-dark ring-2 ring-bloom/30" : "border-line"}`} aria-busy={loading}>
            {prompt && <p role="alert" className="text-[14px] font-medium text-bloom-dark">{prompt}</p>}

            {!lockedPincode && (
                <form onSubmit={(e) => { e.preventDefault(); checkPincode(typed); }}>
                    <label htmlFor="delivery-pincode" className={HEADING}><IconMapPin className="h-4 w-4 text-bloom-dark" stroke={1.8} /> Delivery pincode</label>
                    <div className="flex gap-2">
                        <input
                            id="delivery-pincode" inputMode="numeric" autoComplete="postal-code" maxLength={6} placeholder="e.g. 110078"
                            value={typed} onChange={(e) => setTyped(e.target.value.replace(/\D/g, ""))}
                            className={`h-11 min-w-0 flex-1 rounded-lg border border-line px-3.5 text-[15px] tracking-wide ${FOCUS}`}
                        />
                        <button disabled={typed.length !== 6 || loading} className={`flex h-11 w-24 items-center justify-center rounded-lg bg-bloom-dark text-[14px] font-medium text-white transition-colors hover:bg-bloom-ink disabled:opacity-40 ${FOCUS}`}>
                            {loading ? <IconLoader2 className="h-4 w-4 animate-spin" aria-label="Checking" /> : "Check"}
                        </button>
                    </div>
                    {serviceable && <p className="mt-2 text-[13px] text-green-800">Delivering to {[...new Set([options.area, options.city].filter(Boolean))].join(", ") || pincode}</p>}
                </form>
            )}
            {error && <p role="alert" className="text-[13px] text-red-700">{error}</p>}
            {unserviceable && (!lockedPincode || lockedPincode === pincode) && <NotifyForm key={pincode} pincode={pincode} />}

            {serviceable && (
                <>
                    {options.sameDayClosesAt && (
                        <SameDayCountdown closesAt={options.sameDayClosesAt} serverTime={options.serverTime} receivedAt={options.receivedAt} onEnd={refresh} />
                    )}

                    <div>
                        <p className={HEADING}><IconCalendar className="h-4 w-4 text-bloom-dark" stroke={1.8} /> Delivery date</p>
                        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2" role="group" aria-label="Delivery date">
                            {options.days.map((day, i) => {
                                const active = day.date === options.date;
                                return (
                                    <button
                                        key={day.date} type="button" disabled={!day.available} aria-pressed={active}
                                        aria-label={formatDeliveryDate(day.date)}
                                        onClick={() => { setOpenMethod(null); pickDate(day.date); }}
                                        className={`w-[68px] flex-shrink-0 rounded-lg border py-2 text-center transition-colors disabled:cursor-not-allowed disabled:bg-ivory disabled:text-stone/50 disabled:line-through ${FOCUS} ${active ? "border-bloom-dark bg-bloom-dark text-white" : "border-line text-bloom-ink hover:border-bloom"}`}
                                    >
                                        <span className="block text-[12px]">{i === 0 ? "Today" : i === 1 ? "Tomorrow" : formatDeliveryDate(day.date, { weekday: "short" })}</span>
                                        <span className="block text-[17px] font-semibold leading-6">{formatDeliveryDate(day.date, { day: "numeric" })}</span>
                                        <span className="block text-[12px]">{formatDeliveryDate(day.date, { month: "short" })}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {method ? (
                        <div>
                            <p className={HEADING}><IconClock className="h-4 w-4 text-bloom-dark" stroke={1.8} /> Delivery type and time</p>
                            <div className="space-y-2">
                                {methods.map((m) => {
                                    const open = m.code === method.code;
                                    return (
                                        <div key={m.code} className={`rounded-lg border transition-colors ${open ? "border-bloom bg-bloom-mist" : "border-line"}`}>
                                            <button type="button" aria-expanded={open} onClick={() => setOpenMethod(m.code)} className={`flex w-full items-center justify-between gap-3 rounded-lg px-3.5 py-3 text-left ${FOCUS}`}>
                                                <span>
                                                    <span className="block text-[14px] font-medium text-bloom-ink">{m.name}</span>
                                                    {m.description && <span className="block text-[13px] text-stone">{m.description}</span>}
                                                </span>
                                                <span className="flex-shrink-0 text-[14px] font-semibold text-bloom-ink">{m.charge > 0 ? formatCurrency(m.charge) : "Free"}</span>
                                            </button>
                                            {open && (
                                                <div className="flex flex-wrap gap-2 px-3.5 pb-3.5">
                                                    {m.slots.map((slot) => (
                                                        <button
                                                            key={slot.id} type="button" disabled={!slot.available || loading} aria-pressed={chosen?.slotId === slot.id}
                                                            onClick={() => { pickSlot(slot.id); setEditing(false); }}
                                                            className={`min-h-[40px] rounded-lg border px-3 text-[13px] transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${FOCUS} ${chosen?.slotId === slot.id ? "border-bloom-dark bg-bloom-dark text-white" : "border-bloom/30 bg-white text-bloom-ink hover:border-bloom-dark"}`}
                                                        >
                                                            {slot.label}{!slot.available && " (full)"}
                                                        </button>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    ) : (
                        <p className="text-[14px] text-stone">No delivery slots are open right now. Please check back soon.</p>
                    )}
                </>
            )}
        </div>
    );
}
