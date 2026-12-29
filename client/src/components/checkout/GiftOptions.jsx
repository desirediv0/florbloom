"use client";

import { Gift, User } from "lucide-react";
import GreetingCard from "@/components/addons/GreetingCard";

// Same limits as server/utils/orderGift.js
export const ORDER_NOTE_MAX = 300;

const FIELD = "w-full px-3 py-2.5 border border-black/20 rounded-md text-sm text-black placeholder:text-black/40 focus:outline-none focus:border-black";
const LABEL = "block text-[13px] text-black/70 mb-1.5";

const CHOICES = [
    { value: "SELF", icon: User, title: "For myself", text: "Delivered to you, at your address" },
    { value: "GIFT", icon: Gift, title: "Send as a gift", text: "Delivered to someone else, paid online by you" },
];

/** The first question at checkout: who is this order for? */
export function OrderForChoice({ value, onChange, giftAvailable = true }) {
    return (
        <fieldset>
            <legend className="text-base text-black font-medium mb-3">Who is this order for?</legend>
            <div className="grid grid-cols-2 gap-3">
                {CHOICES.map(({ value: v, icon: Icon, title, text }) => {
                    const off = v === "GIFT" && !giftAvailable;
                    return (
                    <label
                        key={v}
                        className={`relative rounded-lg border p-4 transition-colors focus-within:ring-2 focus-within:ring-bloom ${
                            value === v ? "border-bloom-dark bg-bloom-mist" : "border-black/15 bg-white"
                        } ${off ? "cursor-not-allowed opacity-60" : "cursor-pointer hover:border-black/40"}`}
                    >
                        <input type="radio" name="order-for" value={v} checked={value === v} disabled={off} onChange={() => onChange(v)} className="sr-only" />
                        <Icon className={`h-5 w-5 mb-2.5 ${value === v ? "text-bloom-dark" : "text-black/50"}`} strokeWidth={1.5} />
                        <span className="block text-[15px] font-medium text-black">{title}</span>
                        <span className="block text-[13px] leading-snug text-black/60 mt-0.5">{off ? "Coming soon, with online payment" : text}</span>
                    </label>
                    );
                })}
            </div>
        </fieldset>
    );
}

const Counted = ({ id, label, value, max, onChange, ...props }) => (
    <div>
        <label htmlFor={id} className={LABEL}>{label}</label>
        <textarea id={id} rows={3} maxLength={max} value={value} onChange={(e) => onChange(e.target.value)} className={`${FIELD} resize-y`} aria-describedby={`${id}-count`} {...props} />
        <p id={`${id}-count`} className="text-right text-xs text-black/50">{value.length} / {max}</p>
    </div>
);

/** The buyer's own details on a gift order. Payment and updates go to them. */
export function SenderDetails({ name, phone, email, onChange }) {
    return (
        <div className="bg-white border border-black/5 rounded-lg p-5 sm:p-6">
            <h2 className="text-base text-black font-medium">Your details (sender)</h2>
            <p className="text-[13px] text-black/60 mt-1 mb-4">Payment and order updates come to you, never to the receiver.</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                    <label htmlFor="sender-name" className={LABEL}>Your name</label>
                    <input id="sender-name" type="text" autoComplete="name" maxLength={80} value={name} onChange={(e) => onChange({ senderName: e.target.value })} className={FIELD} />
                </div>
                <div>
                    <label htmlFor="sender-phone" className={LABEL}>Your mobile number</label>
                    <input id="sender-phone" type="tel" autoComplete="tel" maxLength={20} value={phone} onChange={(e) => onChange({ senderPhone: e.target.value })} className={FIELD} />
                </div>
            </div>
            {email && <p className="text-[13px] text-black/60 mt-3 break-words">Order updates go to {email}</p>}
        </div>
    );
}

/** The greeting card and an order note for every order, and the surprise sender for gifts. */
export function MessageAndNote({ isGift, hideSender, note, onChange }) {
    return (
        <div className="bg-white border border-black/5 rounded-lg p-5 sm:p-6 space-y-4">
            <h2 className="text-base text-black font-medium">Greeting card and note</h2>
            <GreetingCard />
            {isGift && (
                <label className="flex items-start gap-3 cursor-pointer">
                    <input type="checkbox" checked={hideSender} onChange={(e) => onChange({ hideSender: e.target.checked })} className="mt-0.5 h-4 w-4 accent-bloom-dark" />
                    <span>
                        <span className="block text-sm text-black">Keep my name a surprise</span>
                        <span className="block text-[13px] text-black/60">
                            {hideSender ? "We won't tell the receiver who sent it. Leave your name out of the message too." : "We won't tell the receiver who sent it."}
                        </span>
                    </span>
                </label>
            )}
            <Counted id="order-note" label="Note for our team (optional)" value={note} max={ORDER_NOTE_MAX} onChange={(v) => onChange({ notes: v })} rows={2} placeholder="Landmark, gate number or anything we should know" />
        </div>
    );
}
