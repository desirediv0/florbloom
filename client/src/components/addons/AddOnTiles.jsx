"use client";

import Image from "next/image";
import { Loader2, Minus, Plus } from "lucide-react";
import { MAX_PER_ADD_ON } from "@/lib/add-ons";
import { usePriceVisibility } from "@/lib/price-visibility";
import { useAuth } from "@/lib/auth-context";
import { formatCurrency } from "@/lib/utils";

/** A row of extras. Nothing is chosen in advance. `onChange(addOn, quantity)` gets the new amount. */
export default function AddOnTiles({ addOns, quantityOf, onChange, busyId = null }) {
    const { isAuthenticated } = useAuth();
    const { loaded, hidePricesForGuests } = usePriceVisibility();
    const showPrice = isAuthenticated || (loaded && !hidePricesForGuests);

    return (
        <ul className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-2">
            {addOns.map((addOn) => {
                const quantity = quantityOf(addOn);
                const max = Math.min(MAX_PER_ADD_ON, addOn.variant.stock);
                return (
                    <li
                        key={addOn.id}
                        className={`flex w-[132px] flex-shrink-0 snap-start flex-col overflow-hidden rounded-xl border bg-white transition-colors ${quantity ? "border-bloom-dark" : "border-line"}`}
                    >
                        <div className="relative aspect-square bg-bloom-mist">
                            <Image src={addOn.image || "/placeholder.jpg"} alt="" fill sizes="132px" className="object-cover" />
                        </div>
                        <div className="flex flex-1 flex-col p-2.5">
                            <p className="text-[13px] leading-snug text-black">{addOn.name}</p>
                            {showPrice && (
                                <p className="mb-2.5 mt-1 text-[13px] font-semibold text-black">
                                    {formatCurrency(addOn.price)}
                                    {addOn.regularPrice > addOn.price && (
                                        <span className="ml-1.5 font-normal text-black/50 line-through">{formatCurrency(addOn.regularPrice)}</span>
                                    )}
                                </p>
                            )}
                            <div className="mt-auto">
                                {busyId === addOn.id ? (
                                    <div role="status" aria-label="Updating" className="flex h-9 items-center justify-center">
                                        <Loader2 className="h-4 w-4 animate-spin text-bloom-dark" />
                                    </div>
                                ) : quantity ? (
                                    <div className="flex h-9 items-center justify-between rounded-lg bg-bloom-dark text-white">
                                        <button type="button" disabled={!!busyId} onClick={() => onChange(addOn, quantity - 1)} aria-label={`One less ${addOn.name}`} className="flex h-full w-9 items-center justify-center">
                                            <Minus className="h-3.5 w-3.5" />
                                        </button>
                                        <span aria-live="polite" className="text-sm font-semibold">{quantity}</span>
                                        <button type="button" disabled={!!busyId || quantity >= max} onClick={() => onChange(addOn, quantity + 1)} aria-label={`One more ${addOn.name}`} className="flex h-full w-9 items-center justify-center disabled:opacity-40">
                                            <Plus className="h-3.5 w-3.5" />
                                        </button>
                                    </div>
                                ) : (
                                    <button
                                        type="button"
                                        disabled={!!busyId}
                                        onClick={() => onChange(addOn, 1)}
                                        aria-label={`Add ${addOn.name}`}
                                        className="h-9 w-full rounded-lg border border-bloom-dark text-[13px] font-semibold text-bloom-dark transition-colors hover:bg-bloom-mist disabled:opacity-50"
                                    >
                                        Add
                                    </button>
                                )}
                            </div>
                        </div>
                    </li>
                );
            })}
        </ul>
    );
}
