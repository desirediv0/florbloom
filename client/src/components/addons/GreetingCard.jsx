"use client";

import { useEffect, useId, useRef } from "react";
import { Mail } from "lucide-react";
import { useCart } from "@/lib/cart-context";

// Same limit as server/utils/orderGift.js
export const CARD_MESSAGE_MAX = 250;

/**
 * The free greeting card: one per order. The choice lives in the cart context, so it is
 * the same in the popup, the bag and at checkout. A card is only sent when it has a message.
 */
export default function GreetingCard() {
    const { card, setCard } = useCart();
    const id = useId();
    const message = card.message;
    const box = useRef(null);
    const justTicked = useRef(false);

    // After ticking the card, go straight to writing. Not when the page opens with a saved card.
    useEffect(() => {
        if (!card.on || !justTicked.current) return;
        justTicked.current = false;
        box.current?.focus({ preventScroll: true });
        box.current?.parentElement.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }, [card.on]);

    return (
        <div className={`rounded-xl border p-4 transition-colors ${card.on ? "border-bloom-dark bg-bloom-mist" : "border-line bg-white"}`}>
            <label className="flex cursor-pointer items-center gap-3">
                <input type="checkbox" checked={card.on} onChange={(e) => { justTicked.current = e.target.checked; setCard({ ...card, on: e.target.checked }); }} className="h-5 w-5 flex-shrink-0 accent-bloom-dark" />
                <span className="flex-1">
                    <span className="block text-[15px] font-medium text-black">Add a greeting card</span>
                    <span className="block text-[13px] text-black/70">We print your message and send it with the order</span>
                </span>
                <span className="flex items-center gap-1.5 text-[13px] font-semibold text-bloom-dark">
                    <Mail className="h-4 w-4" strokeWidth={1.5} /> Free
                </span>
            </label>
            {card.on && (
                <div className="mt-3">
                    <label htmlFor={id} className="mb-1.5 block text-[13px] text-black/70">Your message on the card</label>
                    <textarea
                        id={id}
                        ref={box}
                        rows={3}
                        maxLength={CARD_MESSAGE_MAX}
                        value={message}
                        onChange={(e) => setCard({ ...card, message: e.target.value })}
                        placeholder="Happy birthday! Hope this makes you smile."
                        aria-describedby={`${id}-help`}
                        className="w-full resize-y rounded-md border border-black/20 bg-white px-3 py-2.5 text-base text-black placeholder:text-black/50 focus:border-black focus:outline-none sm:text-sm"
                    />
                    <p id={`${id}-help`} className="flex justify-between gap-3 text-xs text-black/70">
                        <span>{message.trim() ? "" : "Write a message, or we won't add a card."}</span>
                        <span className="flex-shrink-0">{message.length} / {CARD_MESSAGE_MAX}</span>
                    </p>
                </div>
            )}
        </div>
    );
}
