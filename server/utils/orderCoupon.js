import { ApiError } from "./ApiError.js";
import { assertCouponDates } from "./couponDates.js";
import { assertCouponCustomer } from "./couponCustomer.js";
import { calculateCouponDiscount, cartItemsToDiscountInput } from "./couponDiscount.js";

/**
 * Works out the coupon discount for an order from the database.
 *
 * The browser only ever tells us WHICH coupon was used. The amount is always
 * calculated here, so a discount sent by the browser is never trusted.
 *
 * @returns {Promise<{ coupon: object|null, discountAmount: number }>}
 */
export async function resolveOrderCoupon({ couponId, couponCode, normalItems, bundleItems, unitPrice, user, db }) {
  if (!couponId && !couponCode) return { coupon: null, discountAmount: 0 };

  const coupon = await db.coupon.findUnique({
    where: couponId ? { id: String(couponId) } : { code: String(couponCode) },
    include: { categories: true, products: true, brands: true },
  });

  if (!coupon || coupon.isDeleted || !coupon.isActive) {
    throw new ApiError(400, "The applied coupon is no longer valid");
  }
  assertCouponDates(coupon);
  await assertCouponCustomer(coupon, user, db);
  if (coupon.maxUses && (coupon.usedCount || 0) >= coupon.maxUses) {
    throw new ApiError(400, "Coupon usage limit exceeded");
  }

  const result = calculateCouponDiscount(coupon, [
    ...cartItemsToDiscountInput(normalItems, unitPrice),
    // Bundles can't be targeted by product/category/brand: only their price counts.
    ...bundleItems.map((item) => ({
      productId: null,
      brandId: null,
      categoryIds: [],
      price: item.bundleData?.bundlePrice ?? item.bundleCampaign?.bundlePrice ?? 0,
      quantity: 1,
    })),
  ]);

  if (result.hasTargets && result.matchedItemCount === 0) {
    throw new ApiError(400, "This coupon does not apply to the products in your cart");
  }
  if (coupon.minOrderAmount && result.applicableSubtotal < parseFloat(coupon.minOrderAmount)) {
    throw new ApiError(400, `Minimum order amount of ₹${coupon.minOrderAmount} required`);
  }

  return { coupon, discountAmount: Math.round(result.discountAmount * 100) / 100 };
}
