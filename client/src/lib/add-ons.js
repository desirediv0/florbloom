"use client";

import { useEffect, useState } from "react";
import { useCart } from "@/lib/cart-context";
import { fetchApi } from "@/lib/utils";

/** Most of one add-on that can be added from the tiles. The bag page allows more. */
export const MAX_PER_ADD_ON = 10;

/** Add-ons the admin chose for these products. `null` until the first answer; keeps the last list while a new one loads. */
export function useAddOns(productIds) {
    const [addOns, setAddOns] = useState(null);
    const key = [...new Set(productIds.filter(Boolean))].sort().join(",");

    useEffect(() => {
        if (!key) return;
        let active = true;
        fetchApi(`/public/add-ons?productIds=${encodeURIComponent(key)}`)
            .then((res) => active && setAddOns(res.data.addOns))
            .catch(() => active && setAddOns([])); // extras only: the page works without them
        return () => {
            active = false;
        };
    }, [key]);

    return addOns;
}

/** Guest bag items are flat, signed-in ones are nested */
export const variantIdOf = (item) => item.variant?.id || item.productVariantId;
export const productIdOf = (item) => item.product?.id || item.productId;

/** Reads and changes how many of an add-on are in the bag, for guests and signed-in customers. */
export function useBagAddOns() {
    const { cart, addToCart, updateCartItem, removeFromCart } = useCart();
    const [busyId, setBusyId] = useState(null);
    const itemOf = (addOn) => cart.items?.find((item) => variantIdOf(item) === addOn.variant.id);

    /** Errors are shown by the caller */
    const setQuantity = async (addOn, quantity) => {
        const item = itemOf(addOn);
        setBusyId(addOn.id);
        try {
            if (!item) {
                await addToCart(addOn.variant.id, quantity, {
                    ...addOn.variant,
                    quantity: addOn.variant.stock,
                    productName: addOn.name,
                    productSlug: addOn.slug,
                    productId: addOn.id,
                    image: addOn.image,
                    flashSale: addOn.flashSale,
                });
            } else if (quantity < 1) await removeFromCart(item.id);
            else await updateCartItem(item.id, quantity);
        } finally {
            setBusyId(null);
        }
    };

    return { busyId, setQuantity, quantityOf: (addOn) => itemOf(addOn)?.quantity || 0 };
}
