import { prisma } from "../config/db.js";
import { PICTURE, pictureOf } from "./adminProductList.js";
import { applyFlashDiscount, getActiveFlashSaleMap } from "./slabPrice.js";

/** Products customers can see */
export const IN_STORE = { isActive: true, isDeleted: false, visibility: "PUBLIC" };

/** Prisma select for `productCards` */
export const CARD = {
  id: true, name: true, slug: true, personalisation: true, images: PICTURE,
  variants: { where: { isActive: true }, orderBy: { price: "asc" }, select: { id: true, sku: true, price: true, salePrice: true, quantity: true, images: PICTURE } },
};

/** Small product cards for the store, with today's prices. Needs products selected with `CARD`. */
export async function productCards(products) {
  const flashSales = await getActiveFlashSaleMap(products.map((p) => p.id), prisma);
  return products.map((p) => {
    const [first] = p.variants;
    const regularPrice = first ? Number(first.price) : null;
    const basePrice = first ? Number(first.salePrice ?? first.price) : null;
    const sale = flashSales.get(p.id);
    // One variant and nothing to fill in: it can go into the bag without opening the product page
    const simple = p.variants.length === 1 && !p.personalisation;
    return {
      id: p.id, name: p.name, slug: p.slug, image: pictureOf(p), regularPrice, basePrice, variantCount: p.variants.length,
      flashSale: sale && basePrice !== null ? { isActive: true, discountPercentage: sale.discountPercentage, flashSalePrice: applyFlashDiscount(basePrice, sale) } : null,
      soldOut: !p.variants.some((v) => v.quantity > 0),
      variant: simple ? { id: first.id, sku: first.sku, price: regularPrice, salePrice: first.salePrice === null ? null : Number(first.salePrice), quantity: first.quantity } : null,
    };
  });
}
