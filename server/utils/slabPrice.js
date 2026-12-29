/**
 * Shared quantity-based pricing-slab lookup, used everywhere an item's
 * effective unit price needs to be computed: cart display, checkout
 * order-create (Razorpay), payment verification, and cash-on-delivery order
 * creation.
 *
 * Previously each of those had its own slightly different copy of this
 * logic, and the Razorpay order-create path was MISSING it entirely — so a
 * variant/product with quantity-based slab pricing configured could show one
 * price in the cart and be charged a different amount at checkout.
 */

/**
 * @param {object} variant - ProductVariant with `pricingSlabs` and `product.pricingSlabs` included.
 * @param {number} quantity
 * @returns {number} effective unit price
 */
export function calculateSlabPrice(variant, quantity) {
  const qty = parseInt(quantity, 10) || 1;

  // Deterministic even if slabs arrive unordered: highest matching minQty wins.
  const findMatch = (slabs) =>
    (slabs || [])
      .filter((slab) => qty >= slab.minQty && (slab.maxQty === null || slab.maxQty === undefined || qty <= slab.maxQty))
      .sort((a, b) => b.minQty - a.minQty)[0];

  // 1. Variant-specific slabs take priority.
  const variantMatch = findMatch(variant?.pricingSlabs);
  if (variantMatch) return parseFloat(variantMatch.price);

  // 2. Product-level slabs.
  const productMatch = findMatch(variant?.product?.pricingSlabs);
  if (productMatch) return parseFloat(productMatch.price);

  // 3. Fallback to the variant's normal sale/regular price.
  return parseFloat(variant?.salePrice || variant?.price || 0);
}

/** Prisma include fragment to attach the slab data calculateSlabPrice needs. */
export const pricingSlabsInclude = {
  pricingSlabs: { orderBy: { minQty: "desc" } },
  product: {
    include: {
      pricingSlabs: { orderBy: { minQty: "desc" } },
    },
  },
};

/* ------------------------------------------------------------------ *
 * Flash sales
 *
 * The flash-sale discount is applied ON TOP of the slab / sale price.
 * Cart, checkout (gateway order amount), payment verification, COD and
 * coupon checks must all use these helpers so the price the customer sees
 * is the price they are charged.
 * ------------------------------------------------------------------ */

/**
 * Active flash sales for the given products.
 * @param {string[]} productIds
 * @param {object} db - prisma client or a transaction client
 * @returns {Promise<Map<string, {id:string,name:string,discountPercentage:number,endTime:Date}>>}
 */
export async function getActiveFlashSaleMap(productIds, db) {
  const ids = [...new Set((productIds || []).filter(Boolean))];
  const map = new Map();
  if (ids.length === 0) return map;
  const now = new Date();
  const rows = await db.flashSaleProduct.findMany({
    where: {
      productId: { in: ids },
      flashSale: { isActive: true, startTime: { lte: now }, endTime: { gte: now } },
    },
    include: {
      flashSale: { select: { id: true, name: true, discountPercentage: true, endTime: true, startTime: true } },
    },
    // If a product is in two live sales, the bigger discount wins (same everywhere).
    orderBy: { flashSale: { discountPercentage: "desc" } },
  });
  for (const r of rows) if (!map.has(r.productId)) map.set(r.productId, r.flashSale);
  return map;
}

/** Price after a flash-sale discount, rounded to paise. */
export function applyFlashDiscount(price, flashSale) {
  const p = parseFloat(price) || 0;
  if (!flashSale) return p;
  return Math.round((p - (p * flashSale.discountPercentage) / 100) * 100) / 100;
}

/**
 * Builds a (variant, quantity) => unit price function that includes the
 * active flash sale, for a set of cart items.
 */
export async function buildUnitPriceFn(items, db) {
  const map = await getActiveFlashSaleMap(
    (items || []).map((i) => i.productVariant?.productId || i.productVariant?.product?.id),
    db
  );
  const fn = (variant, quantity) =>
    applyFlashDiscount(
      calculateSlabPrice(variant, quantity),
      map.get(variant?.productId || variant?.product?.id)
    );
  fn.flashSaleMap = map;
  return fn;
}


/**
 * Splits a bundle's price across its items in proportion to their normal prices,
 * rounded to paise, so the order items add up to exactly the bundle price.
 * (Storing each item at full price made product revenue reports too high.)
 * @param {number} bundlePrice
 * @param {number[]} normalPrices
 * @returns {number[]}
 */
export function splitBundlePrice(bundlePrice, normalPrices) {
  const total = parseFloat(bundlePrice) || 0;
  const prices = (normalPrices || []).map((p) => Math.max(0, parseFloat(p) || 0));
  if (prices.length === 0) return [];
  const sum = prices.reduce((a, b) => a + b, 0);
  const shares = prices.map((p) =>
    Math.round((sum > 0 ? (total * p) / sum : total / prices.length) * 100) / 100
  );
  // Put the rounding remainder on the last item.
  const diff = Math.round((total - shares.reduce((a, b) => a + b, 0)) * 100) / 100;
  shares[shares.length - 1] = Math.round((shares[shares.length - 1] + diff) * 100) / 100;
  return shares;
}
