import { ApiError } from "./ApiError.js";

/**
 * Remembers exactly which items an online payment is for.
 *
 * It is saved when checkout starts and used when the payment is confirmed, so
 * the order always contains what was paid for, even if the cart has changed.
 */
export const createCartSnapshot = (cartItems) =>
  cartItems.map((item) => ({
    id: item.id,
    cartItemType: item.cartItemType || "NORMAL",
    productVariantId: item.productVariantId,
    bundleCampaignId: item.bundleCampaignId,
    bundleData: item.bundleData,
    personalisation: item.personalisation,
    quantity: item.quantity,
  }));

/** A variant can be on several cart lines (one per personalisation), so stock is checked for all of them together. */
export function assertStockForAll(normalItems) {
  const wanted = new Map();
  for (const { productVariant, quantity } of normalItems) {
    const total = (wanted.get(productVariant.id) || 0) + quantity;
    if (total > productVariant.quantity) throw new ApiError(400, `Not enough stock for ${productVariant.product.name}`);
    wanted.set(productVariant.id, total);
  }
}

/** Saved items in the same shape as cartItem.findMany({ include }) returns them. */
export async function loadSnapshotItems(snapshot, db, include) {
  const ids = (key) => [...new Set(snapshot.map((item) => item[key]).filter(Boolean))];
  const [variants, campaigns] = await Promise.all([
    db.productVariant.findMany({ where: { id: { in: ids("productVariantId") } }, ...include.productVariant }),
    db.bundleCampaign.findMany({ where: { id: { in: ids("bundleCampaignId") } }, ...include.bundleCampaign }),
  ]);

  return snapshot.map((item) => {
    const productVariant = variants.find((v) => v.id === item.productVariantId) || null;
    const bundleCampaign = campaigns.find((c) => c.id === item.bundleCampaignId) || null;
    if (item.cartItemType === "BUNDLE" ? !bundleCampaign : !productVariant) {
      throw new ApiError(400, "A product in this payment no longer exists");
    }
    return { ...item, productVariant, bundleCampaign };
  });
}

/** Removes the paid quantities from the cart and leaves everything else in it. */
export async function removeSnapshotFromCart(snapshot, userId, tx) {
  for (const { id, quantity } of snapshot) {
    await tx.cartItem.deleteMany({ where: { id, userId, quantity: { lte: quantity } } });
    await tx.cartItem.updateMany({
      where: { id, userId, quantity: { gt: quantity } },
      data: { quantity: { decrement: quantity } },
    });
  }
}

/** Lowers the stock, but never below zero: two customers can want the last one at the same moment */
export async function takeStock(tx, variantId, quantity, name) {
  const { count } = await tx.productVariant.updateMany({
    where: { id: variantId, quantity: { gte: quantity } },
    data: { quantity: { decrement: quantity } },
  });
  if (!count) throw new ApiError(400, `Not enough stock for ${name}`);
}
