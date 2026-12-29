import { ApiError } from "./ApiError.js";
import { assertCouponDates } from "./couponDates.js";

/**
 * Coupons for chosen customers. `Coupon.emails` lists who may use the code; empty means everyone.
 * Each listed email can use it once. A cancelled or refunded order gives the use back.
 */

export const cleanEmail = (email) => String(email || "").trim().toLowerCase();

const EMAIL = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;

/** Reads the emails typed in the admin (a list, or text split by commas, spaces or lines) */
export function readCouponEmails(value) {
  const parts = (Array.isArray(value) ? value : String(value ?? "").split(/[\s,;]+/)).map(cleanEmail).filter(Boolean);
  const wrong = parts.filter((email) => !EMAIL.test(email));
  if (wrong.length) throw new ApiError(400, `Not a valid email: ${wrong.slice(0, 3).join(", ")}`);
  const emails = [...new Set(parts)];
  if (emails.length > 1000) throw new ApiError(400, "A coupon can have up to 1000 emails");
  return emails;
}

const usedBy = (couponId, userId) => ({ couponId, userId, status: { notIn: ["CANCELLED", "REFUNDED"] } });

/** Throws if this customer may not use the coupon. `user` needs id and email. */
export async function assertCouponCustomer(coupon, user, db) {
  if (!coupon.emails?.length) return;
  if (!coupon.emails.includes(cleanEmail(user.email))) {
    throw new ApiError(400, "This coupon is for a different email address");
  }
  if (await db.order.findFirst({ where: usedBy(coupon.id, user.id), select: { id: true } })) {
    throw new ApiError(400, "You have already used this coupon");
  }
}

/** The coupons given to this customer's email, for Gift Vouchers in the account */
export async function getVouchers(user, db) {
  const coupons = await db.coupon.findMany({
    where: { emails: { has: cleanEmail(user.email) }, isActive: true, isDeleted: false },
    orderBy: { createdAt: "desc" },
    include: {
      categories: { select: { category: { select: { name: true } } } },
      products: { select: { product: { select: { name: true } } } },
      brands: { select: { brand: { select: { name: true } } } },
      orders: { where: usedBy(undefined, user.id), select: { id: true }, take: 1 },
    },
  });
  return coupons.flatMap((c) => {
    const used = c.orders.length > 0;
    if (!used) {
      if (c.maxUses && c.usedCount >= c.maxUses) return [];
      try { assertCouponDates(c); } catch { return []; }
    }
    return [{
      id: c.id,
      code: c.code,
      description: c.description,
      discountType: c.discountType,
      discountValue: Number(c.discountValue),
      minOrderAmount: c.minOrderAmount ? Number(c.minOrderAmount) : null,
      endDate: c.endDate,
      appliesTo: [...c.categories.map((x) => x.category.name), ...c.products.map((x) => x.product.name), ...c.brands.map((x) => x.brand.name)],
      used,
    }];
  }).sort((a, b) => a.used - b.used);
}
