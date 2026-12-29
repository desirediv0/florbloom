/**
 * Single source of truth for MOQ (minimum order quantity) and quantity-based
 * pricing slabs. Cart display, add/update cart, product pages and checkout
 * ALL go through here, so the number a customer sees in the cart is the same
 * number that is validated and charged at checkout.
 *
 * Precedence (unchanged from before):
 *   MOQ   : active VARIANT setting > active PRODUCT setting > active GLOBAL setting > 1
 *   Price : matching VARIANT slab  > matching PRODUCT slab  > normal sale/regular price
 */
import { prisma } from "../config/db.js";
import { ApiError } from "./ApiError.js";

/** Effective MOQ for a variant. Returns { moq, source }. */
export async function getEffectiveMOQ(variantId, productId, db = prisma) {
  const variantMOQ = await db.mOQSetting.findFirst({
    where: { scope: "VARIANT", variantId, isActive: true },
  });
  if (variantMOQ) return { moq: variantMOQ.minQuantity, source: "VARIANT" };

  if (productId) {
    const productMOQ = await db.mOQSetting.findFirst({
      where: { scope: "PRODUCT", productId, isActive: true },
    });
    if (productMOQ) return { moq: productMOQ.minQuantity, source: "PRODUCT" };
  }

  const globalMOQ = await db.mOQSetting.findFirst({
    where: { scope: "GLOBAL", isActive: true },
  });
  if (globalMOQ) return { moq: globalMOQ.minQuantity, source: "GLOBAL" };

  return { moq: 1, source: "DEFAULT" };
}

/** Throws a 400 if `quantity` is below the variant's effective MOQ. */
export async function assertMOQ(variantId, productId, quantity, label = "", db = prisma) {
  const { moq } = await getEffectiveMOQ(variantId, productId, db);
  if (parseInt(quantity, 10) < moq) {
    throw new ApiError(
      400,
      `Minimum order quantity${label ? ` for "${label}"` : ""} is ${moq} units`
    );
  }
  return moq;
}

/** All slabs that can apply to a variant, tagged with where they came from. */
export async function getVariantSlabs(variantId, productId, db = prisma) {
  const [variantSlabs, productSlabs] = await Promise.all([
    db.pricingSlab.findMany({ where: { variantId }, orderBy: { minQty: "asc" } }),
    db.pricingSlab.findMany({
      where: { productId, variantId: null },
      orderBy: { minQty: "asc" },
    }),
  ]);
  return [
    ...variantSlabs.map((s) => ({ ...s, scope: "VARIANT" })),
    ...productSlabs.map((s) => ({ ...s, scope: "PRODUCT" })),
  ];
}

const matchSlab = (slabs, qty) =>
  (slabs || [])
    .filter((s) => qty >= s.minQty && (s.maxQty === null || s.maxQty === undefined || qty <= s.maxQty))
    // if ranges ever overlap, the most specific (highest minQty) wins — deterministic
    .sort((a, b) => b.minQty - a.minQty)[0];

/**
 * Pick the slab for a quantity from a tagged list (see getVariantSlabs):
 * a matching variant slab beats a matching product slab.
 */
export function pickSlab(taggedSlabs, quantity) {
  const qty = parseInt(quantity, 10) || 1;
  const variantMatch = matchSlab(taggedSlabs.filter((s) => s.scope === "VARIANT"), qty);
  if (variantMatch) return variantMatch;
  return matchSlab(taggedSlabs.filter((s) => s.scope === "PRODUCT"), qty) || null;
}

/** Shape sent to the storefront for each slab. */
export const formatSlab = (slab) => ({
  id: slab.id,
  minQty: slab.minQty,
  maxQty: slab.maxQty,
  price: parseFloat(slab.price),
  scope: slab.scope,
});

/**
 * Validate slab input coming from the admin form. Throws ApiError(400) with a
 * clear message so bad data never reaches the database.
 */
export function validateSlabs(slabs, label = "Pricing slabs") {
  if (!Array.isArray(slabs) || slabs.length === 0) return;
  const parsed = slabs.map((s, i) => ({
    i: i + 1,
    minQty: parseInt(s.minQty, 10),
    maxQty: s.maxQty === null || s.maxQty === undefined || s.maxQty === "" ? null : parseInt(s.maxQty, 10),
    price: parseFloat(s.price),
  }));

  for (const s of parsed) {
    if (!Number.isInteger(s.minQty) || s.minQty < 1)
      throw new ApiError(400, `${label}: slab ${s.i} needs a minimum quantity of at least 1`);
    if (s.maxQty !== null && (!Number.isInteger(s.maxQty) || s.maxQty < s.minQty))
      throw new ApiError(400, `${label}: slab ${s.i} maximum quantity must be greater than or equal to its minimum`);
    if (!Number.isFinite(s.price) || s.price <= 0)
      throw new ApiError(400, `${label}: slab ${s.i} needs a price greater than 0`);
  }

  const sorted = [...parsed].sort((a, b) => a.minQty - b.minQty);
  for (let k = 0; k < sorted.length - 1; k++) {
    const cur = sorted[k];
    const next = sorted[k + 1];
    if (cur.maxQty === null || cur.maxQty >= next.minQty) {
      throw new ApiError(
        400,
        `${label}: quantity ranges overlap (slab ${cur.i} and slab ${next.i}). Only the last slab can have no maximum.`
      );
    }
  }
}

/** Validate an MOQ value from the admin form. */
export function validateMOQ(moq, label = "MOQ") {
  if (!moq || !moq.isActive) return;
  const n = parseInt(moq.minQuantity, 10);
  if (!Number.isInteger(n) || n < 1) {
    throw new ApiError(400, `${label}: minimum quantity must be at least 1`);
  }
}

const parseMaybeJSON = (v) => {
  if (v === undefined || v === null || v === "") return undefined;
  if (typeof v !== "string") return v;
  try { return JSON.parse(v); } catch { return undefined; }
};

/**
 * Validate every MOQ / pricing-slab value in a product create/update request
 * BEFORE anything is written, so a bad slab can't leave a half-saved product.
 * Handles both simple products (body.moqSettings / body.pricingSlabs) and
 * variant products (body.variants[].moq / .pricingSlabs).
 */
export function validateMoqSlabBody(body = {}) {
  validateMOQ(parseMaybeJSON(body.moqSettings), "Product MOQ");
  validateSlabs(parseMaybeJSON(body.pricingSlabs), "Product pricing slabs");

  const variants = parseMaybeJSON(body.variants);
  if (Array.isArray(variants)) {
    variants.forEach((v, i) => {
      const name = v?.sku || v?.name || `variant ${i + 1}`;
      validateMOQ(v?.moq, `MOQ (${name})`);
      validateSlabs(v?.pricingSlabs, `Pricing slabs (${name})`);
    });
  }
}

/**
 * Make sure a new/edited slab does not overlap the other slabs OF THE SAME OWNER
 * (the same variant, or the same product's product-level slabs).
 * (The old check compared against every slab in the database, which produced
 * false "overlaps with existing slab" errors.)
 */
export async function assertNoSlabOverlap({ productId, variantId, minQty, maxQty, excludeId }, db = prisma) {
  const where = variantId ? { variantId } : { productId, variantId: null };
  const others = await db.pricingSlab.findMany({
    where: { ...where, ...(excludeId && { id: { not: excludeId } }) },
  });
  const newMax = maxQty === null || maxQty === undefined ? Infinity : maxQty;
  for (const slab of others) {
    const otherMax = slab.maxQty === null ? Infinity : slab.maxQty;
    if (minQty <= otherMax && slab.minQty <= newMax) {
      throw new ApiError(
        400,
        `This quantity range overlaps an existing slab (${slab.minQty}${slab.maxQty === null ? "+" : "–" + slab.maxQty}). Change the range or edit that slab.`
      );
    }
  }
}
