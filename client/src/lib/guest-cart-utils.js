// Guest Cart Utilities
// This file handles cart functionality for non-logged-in users

const GUEST_CART_KEY = "store_guest_cart";

// Get guest cart from localStorage
export const getGuestCart = () => {
    if (typeof window === "undefined") {
        return { items: [], subtotal: 0, itemCount: 0, totalQuantity: 0 };
    }

    try {
        const cartData = localStorage.getItem(GUEST_CART_KEY);
        const cart = cartData
            ? JSON.parse(cartData)
            : { items: [], subtotal: 0, itemCount: 0, totalQuantity: 0 };
        return cart;
    } catch (error) {
        console.error("Error reading guest cart:", error);
        return { items: [], subtotal: 0, itemCount: 0, totalQuantity: 0 };
    }
};

// Save guest cart to localStorage
export const saveGuestCart = (cart) => {
    if (typeof window === "undefined") return;

    try {
        localStorage.setItem(GUEST_CART_KEY, JSON.stringify(cart));
    } catch (error) {
        console.error("Error saving guest cart:", error);
    }
};

// Add item to guest cart.
// `productVariantId` may be:
//   - a string variant id  -> we fetch variant details from the API
//   - an object with variant info (id/name/price/image/stock) -> used directly, no network
//   - a rich product object (product finder / bundle builder / quick view)
// ---- MOQ + bulk-price (slab) rules for guest carts --------------------------------
// Same rules as the server: a matching VARIANT slab beats a matching PRODUCT slab,
// otherwise the normal sale/regular price. The server re-checks everything at checkout.
const pickSlabPrice = (slabs, qty) => {
    const matches = (list) =>
        (list || [])
            .filter((sl) => qty >= sl.minQty && (sl.maxQty === null || sl.maxQty === undefined || qty <= sl.maxQty))
            .sort((a, b) => b.minQty - a.minQty)[0];
    const list = Array.isArray(slabs) ? slabs : [];
    const hit =
        matches(list.filter((sl) => sl.scope === "VARIANT")) ||
        matches(list.filter((sl) => sl.scope !== "VARIANT"));
    return hit ? parseFloat(hit.price) : null;
};

/** Flash sale info carried on a variant hint / product, if the sale is live. */
const flashOf = (v) => {
    const fs = v?.flashSale || v?.product?.flashSale;
    if (!fs?.isActive || !(parseFloat(fs.discountPercentage) > 0)) return null;
    return { discountPercentage: parseFloat(fs.discountPercentage), endTime: fs.endTime || null, name: fs.name };
};

/**
 * Re-price a guest item for its current quantity: slab pricing, then the flash-sale
 * discount on top (same order as the server's cart and checkout).
 */
const applyPricing = (item) => {
    const base = parseFloat(item.originalPrice ?? item.price ?? 0);
    const slabPrice = pickSlabPrice(item.pricingSlabs, item.quantity);
    item.originalPrice = base;
    let price = slabPrice !== null ? slabPrice : base;
    const fs = item.flashSale;
    if (fs && (!fs.endTime || new Date(fs.endTime) > new Date())) {
        price = Math.round((price - (price * fs.discountPercentage) / 100) * 100) / 100;
    } else if (fs) {
        item.flashSale = null; // sale ended
    }
    item.price = price;
    item.subtotal = (item.price * item.quantity).toFixed(2);
    return item;
};

const moqOf = (item) => Math.max(1, parseInt(item?.moq, 10) || 1);

export const addToGuestCart = async (productVariantId, quantity = 1, variantHint = null) => {
    try {
        let newItem;

        // Fast path: caller already has the variant (product card / PDP). No network,
        // so it keeps working even if the API is unreachable / CORS-blocked.
        if (
            typeof productVariantId === "string" &&
            variantHint &&
            typeof variantHint === "object"
        ) {
            const v = variantHint;
            // Only block when we have a *confident* out-of-stock signal. A missing
            // stock field (undefined) means the list endpoint didn't include it —
            // don't block on that; the server re-validates at checkout.
            if (v.isActive === false) {
                throw new Error("This product is currently unavailable");
            }
            const stock =
                typeof v.stock === "number"
                    ? v.stock
                    : typeof v.quantity === "number"
                        ? v.quantity
                        : null;
            if (stock !== null && stock <= 0) {
                throw new Error("This product is out of stock");
            }
            if (stock !== null && stock < quantity) {
                throw new Error(`Only ${stock} left in stock`);
            }
            const price = parseFloat(v.salePrice ?? v.price ?? 0);
            const moq = Math.max(1, parseInt(v.moq, 10) || 1);
            newItem = {
                id: `guest_${Date.now()}_${Math.random()}`,
                productVariantId: v.id || productVariantId,
                productId: v.productId || v.product?.id || null,
                productName: v.productName || v.product?.name || v.name || "Product",
                productSlug: v.productSlug || v.product?.slug || v.slug || "product",
                variantName:
                    v.variantName ||
                    `${v.flavor?.name || ""} ${v.weight?.display || ""}`.trim(),
                price,
                originalPrice: price,
                moq,
                pricingSlabs: Array.isArray(v.pricingSlabs) ? v.pricingSlabs : [],
                flashSale: flashOf(v),
                quantity,
                subtotal: (price * quantity).toFixed(2),
                image:
                    v.image ||
                    v.images?.[0]?.url ||
                    v.images?.[0] ||
                    v.product?.image ||
                    "/placeholder.jpg",
                sku: v.sku,
                flavor: v.flavor,
                weight: v.weight,
                // Same field as the signed-in bag, plus the choices the server needs after sign-in
                personalisation: v.personalisation?.rows || null,
                personalisationChoices: v.personalisation?.choices || null,
            };

            const cart = getGuestCart();
            const idx = cart.items.findIndex(
                (i) =>
                    i.productVariantId === newItem.productVariantId &&
                    // Each personalisation gets its own line
                    JSON.stringify(i.personalisation || null) === JSON.stringify(newItem.personalisation)
            );
            const inCart = cart.items
                .filter((i) => i.productVariantId === newItem.productVariantId)
                .reduce((sum, i) => sum + i.quantity, 0);
            if (stock !== null && stock < inCart + quantity) {
                throw new Error(`Only ${stock} left in stock`);
            }
            if (idx !== -1) {
                const existing = cart.items[idx];
                // refresh MOQ / slabs from the latest product data, then re-price
                if (v.moq !== undefined) existing.moq = moq;
                if (Array.isArray(v.pricingSlabs)) existing.pricingSlabs = v.pricingSlabs;
                existing.flashSale = flashOf(v);
                existing.quantity += quantity;
                if (existing.quantity < moqOf(existing)) {
                    existing.quantity -= quantity;
                    throw new Error(`Minimum order quantity is ${moqOf(existing)} units`);
                }
                applyPricing(existing);
            } else {
                if (quantity < moq) {
                    throw new Error(`Minimum order quantity is ${moq} units`);
                }
                cart.items.push(applyPricing(newItem));
            }
            cart.subtotal = cart.items
                .reduce(
                    (s, i) =>
                        s +
                        (parseFloat(i.subtotal) ||
                            parseFloat(i.price || 0) * (i.quantity || 1) ||
                            0),
                    0
                )
                .toFixed(2);
            cart.itemCount = cart.items.length;
            cart.totalQuantity = cart.items.reduce((s, i) => s + i.quantity, 0);
            saveGuestCart(cart);
            return cart;
        }

        // Handle product objects (from Product Finder or quick view)
        if (typeof productVariantId === "object" && productVariantId !== null) {
            const customObj = productVariantId;
            const vId = customObj.variantId || customObj.productVariantId || customObj.variants?.[0]?.id || customObj.id || `item_${Date.now()}`;
            const itemPrice = parseFloat(customObj.salePrice || customObj.price || customObj.variants?.[0]?.salePrice || customObj.variants?.[0]?.price || 0);
            
            newItem = {
                id: customObj.id || `item_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
                cartItemType: customObj.cartItemType || (customObj.isBundle ? "BUNDLE" : "STANDARD"),
                productVariantId: vId,
                productId: customObj.productId || customObj.id || vId,
                productName: customObj.name || customObj.productName || customObj.title || "Product",
                productSlug: customObj.slug || customObj.productSlug || "product",
                variantName: customObj.variantName || customObj.variants?.[0]?.name || "",
                price: itemPrice,
                quantity: quantity,
                subtotal: (itemPrice * quantity).toFixed(2),
                image: customObj.image || customObj.images?.[0]?.url || customObj.images?.[0] || "/placeholder.jpg",
                isBundle: customObj.isBundle || false,
                bundleCampaignId: customObj.bundleCampaignId || null,
                selectedProductIds: customObj.selectedProductIds || null,
                bundleCampaign: customObj.bundleCampaign || null,
                bundleData: customObj.bundleData || null
            };
        } else {
            const apiBase = process.env.NEXT_PUBLIC_API_URL;
            
            let response = await fetch(
                `${apiBase}/public/products/variants/${productVariantId}`,
                { credentials: "include" }
            );

            if (!response.ok) {
                response = await fetch(
                    `${apiBase}/products/variants/${productVariantId}`,
                    { credentials: "include" }
                );
            }

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error("Failed to fetch product variant");
            }

            const variantData = await response.json();
            const variant = variantData.data?.variant || variantData.variant || variantData.data;

            // Block adding out-of-stock / inactive variants to the guest cart,
            // mirroring the server-side check for logged-in users.
            const variantStock =
                variant?.stock ?? variant?.quantity ?? null;
            if (variant?.isActive === false) {
                throw new Error("This product is currently unavailable");
            }
            if (variantStock !== null && variantStock < quantity) {
                throw new Error(
                    variantStock <= 0
                        ? "This product is out of stock"
                        : `Only ${variantStock} left in stock`
                );
            }

            newItem = {
                id: `guest_${Date.now()}_${Math.random()}`,
                productVariantId: variant.id || productVariantId,
                productId: variant.productId || variant.product?.id,
                productName: variant.product?.name || variant.name || "Product",
                productSlug: variant.product?.slug || "product",
                variantName: `${variant.flavor?.name || ""} ${variant.weight?.display || ""}`.trim(),
                price: variant.salePrice || variant.price,
                quantity: quantity,
                subtotal: ((variant.salePrice || variant.price || 0) * quantity).toFixed(2),
                image: variant.images?.[0]?.url || variant.product?.image || "/placeholder.jpg",
                sku: variant.sku,
                flavor: variant.flavor,
                weight: variant.weight,
            };
        }

        const currentCart = getGuestCart();

        // Check if item already exists in cart
        const existingItemIndex = currentCart.items.findIndex(
            (item) => item.productVariantId === newItem.productVariantId && !item.personalisation
        );

        if (existingItemIndex !== -1) {
            currentCart.items[existingItemIndex].quantity += quantity;
            currentCart.items[existingItemIndex].subtotal = (
                parseFloat(currentCart.items[existingItemIndex].price) *
                currentCart.items[existingItemIndex].quantity
            ).toFixed(2);
        } else {
            currentCart.items.push(newItem);
        }

        // Recalculate cart totals
        currentCart.subtotal = currentCart.items
            .reduce((sum, item) => sum + (parseFloat(item.subtotal) || parseFloat(item.price || 0) * (item.quantity || 1) || 0), 0)
            .toFixed(2);
        currentCart.itemCount = currentCart.items.length;
        currentCart.totalQuantity = currentCart.items.reduce(
            (sum, item) => sum + item.quantity,
            0
        );

        saveGuestCart(currentCart);
        return currentCart;
    } catch (error) {
        console.error("Error adding to guest cart:", error);
        throw error;
    }
};

// Update guest cart item quantity
export const updateGuestCartItem = (cartItemId, quantity) => {
    const currentCart = getGuestCart();
    const itemIndex = currentCart.items.findIndex(
        (item) => item.id === cartItemId
    );

    if (itemIndex === -1) throw new Error("Item not found in cart");

    if (quantity <= 0) {
        // Remove item if quantity is 0 or negative
        currentCart.items.splice(itemIndex, 1);
    } else {
        const item = currentCart.items[itemIndex];
        if (quantity < moqOf(item)) {
            throw new Error(`Minimum order quantity is ${moqOf(item)} units`);
        }
        // Update quantity and re-price (bulk slabs can change the unit price)
        item.quantity = quantity;
        applyPricing(item);
    }

    // Recalculate cart totals
    currentCart.subtotal = currentCart.items
        .reduce((sum, item) => sum + parseFloat(item.subtotal), 0)
        .toFixed(2);
    currentCart.itemCount = currentCart.items.length;
    currentCart.totalQuantity = currentCart.items.reduce(
        (sum, item) => sum + item.quantity,
        0
    );

    saveGuestCart(currentCart);
    return currentCart;
};

// Remove item from guest cart
export const removeFromGuestCart = (cartItemId) => {
    const currentCart = getGuestCart();
    const itemIndex = currentCart.items.findIndex(
        (item) => item.id === cartItemId
    );

    if (itemIndex === -1) throw new Error("Item not found in cart");

    currentCart.items.splice(itemIndex, 1);

    // Recalculate cart totals
    currentCart.subtotal = currentCart.items
        .reduce((sum, item) => sum + parseFloat(item.subtotal), 0)
        .toFixed(2);
    currentCart.itemCount = currentCart.items.length;
    currentCart.totalQuantity = currentCart.items.reduce(
        (sum, item) => sum + item.quantity,
        0
    );

    saveGuestCart(currentCart);
    return currentCart;
};

// Clear guest cart
export const clearGuestCart = () => {
    const emptyCart = { items: [], subtotal: 0, itemCount: 0, totalQuantity: 0 };
    saveGuestCart(emptyCart);
    return emptyCart;
};

// Merge guest cart with user cart after login
export const mergeGuestCartWithUserCart = async () => {
    const guestCart = getGuestCart();

    if (guestCart.items.length === 0) {
        return { success: true, message: "No guest cart items to merge" };
    }

    try {
        // Store guest cart items before clearing
        const guestItemsToMerge = [...guestCart.items];

        // Clear guest cart first to prevent any race conditions
        clearGuestCart();

        // Process all items in parallel for faster merging
        const mergePromises = guestItemsToMerge.map(async (guestItem) => {
            try {
                const quantity = Math.max(1, parseInt(guestItem.quantity) || 1);
                const apiBase = process.env.NEXT_PUBLIC_API_URL;

                let endpoint = `${apiBase}/cart/add`;
                let payload = {
                    productVariantId: guestItem.productVariantId,
                    quantity: quantity,
                    personalisation: guestItem.personalisationChoices || undefined,
                };

                if (guestItem.isBundle && guestItem.bundleCampaignId) {
                    endpoint = `${apiBase}/cart/add-bundle`;
                    payload = {
                        bundleCampaignId: guestItem.bundleCampaignId,
                        selectedProductIds: guestItem.selectedProductIds || [],
                    };
                }

                const addResponse = await fetch(endpoint, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    credentials: "include",
                    body: JSON.stringify(payload),
                    signal: AbortSignal.timeout(10000),
                });

                if (addResponse.ok) {
                    return { success: true, item: guestItem };
                } else {
                    console.warn(
                        `Failed to merge item ${guestItem.productVariantId}: ${addResponse.statusText}`
                    );
                    return {
                        success: false,
                        item: guestItem,
                        error: addResponse.statusText,
                    };
                }
            } catch (error) {
                console.error(
                    `Error merging item ${guestItem.productVariantId}:`,
                    error
                );
                return { success: false, item: guestItem, error: error.message };
            }
        });

        // Wait for all merge operations to complete
        const results = await Promise.all(mergePromises);

        // Count successful and failed merges
        const mergedCount = results.filter((result) => result.success).length;
        const skippedCount = results.filter((result) => !result.success).length;

        let message = `Successfully merged ${mergedCount} items from guest cart`;
        if (skippedCount > 0) {
            message += `. ${skippedCount} items could not be merged.`;
        }

        if (mergedCount > 0) {
            message += " Your existing cart items have been preserved.";
        }

        return {
            success: true,
            message,
            mergedItems: mergedCount,
            skippedItems: skippedCount,
        };
    } catch (error) {
        console.error("Error merging guest cart:", error);

        return {
            success: false,
            message: "Failed to merge cart items. Please try again.",
        };
    }
};

// Check if guest cart has items
export const hasGuestCartItems = () => {
    const cart = getGuestCart();
    return cart.items.length > 0;
};

// Get guest cart item count for navbar display
export const getGuestCartItemCount = () => {
    const cart = getGuestCart();
    return cart.totalQuantity || 0;
};
