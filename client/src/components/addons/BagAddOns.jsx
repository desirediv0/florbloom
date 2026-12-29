"use client";

import { toast } from "sonner";
import AddOnTiles from "@/components/addons/AddOnTiles";
import { productIdOf, useAddOns, useBagAddOns } from "@/lib/add-ons";
import { useCart } from "@/lib/cart-context";

/** Add-ons for everything in the bag. Ones already in the bag are changed in the list above. */
export default function BagAddOns() {
    const { cart } = useCart();
    const { busyId, quantityOf, setQuantity } = useBagAddOns();
    const addOns = (useAddOns(cart.items.map(productIdOf)) || []).filter((a) => a.id === busyId || !quantityOf(a));
    if (!addOns.length) return null;

    return (
        <section className="rounded-lg border border-black/5 bg-white p-5 sm:p-6">
            <h2 className="mb-4 text-base font-medium text-black">Make it extra special</h2>
            <AddOnTiles
                addOns={addOns}
                quantityOf={quantityOf}
                busyId={busyId}
                onChange={(addOn, quantity) =>
                    setQuantity(addOn, quantity)
                        .then(() => toast.success(`${addOn.name} added to your bag`))
                        .catch(() => {}) // the cart context has shown why
                }
            />
        </section>
    );
}
