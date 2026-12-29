import { prisma } from "../config/db.js";
import { ApiError } from "./ApiError.js";
import { getFileUrl } from "./deleteFromS3.js";

export const PICTURE = { orderBy: [{ isPrimary: "desc" }, { order: "asc" }], take: 1, select: { url: true } };

/** A product's picture, or the first one of its variants. Needs `images: PICTURE` on both. */
export const pictureOf = (product) => {
  const url = product.images[0]?.url || product.variants?.find((v) => v.images?.length)?.images[0].url;
  return url ? getFileUrl(url) : null;
};

/** All normal products (not add-ons) for the admin pages that set something for many products at once. */
export async function listProductsForAdmin(extraSelect, extraFields) {
  const products = await prisma.product.findMany({
    where: { isDeleted: false, visibility: { not: "ADDON" } },
    orderBy: { name: "asc" },
    select: {
      id: true, name: true, isActive: true,
      images: PICTURE,
      variants: { select: { images: PICTURE } },
      categories: { select: { category: { select: { name: true } } } },
      ...extraSelect,
    },
  });
  return products.map((p) => ({
    id: p.id,
    name: p.name,
    image: pictureOf(p),
    isActive: p.isActive,
    categories: p.categories.map((c) => c.category.name),
    ...extraFields(p),
  }));
}

/** Unique non-empty ids, or null when the value is not a list */
export const idList = (value) => (Array.isArray(value) ? [...new Set(value.filter((id) => typeof id === "string" && id))] : null);

/** Reads `productIds` from an admin request and checks that they are normal products. */
export async function readProductIds(value) {
  const ids = idList(value);
  if (!ids?.length) throw new ApiError(400, "Choose at least one product");
  const found = await prisma.product.count({ where: { id: { in: ids }, isDeleted: false, visibility: { not: "ADDON" } } });
  if (found !== ids.length) throw new ApiError(400, "Some of these products have changed. Refresh the page and try again.");
  return ids;
}

export const countOf = (n) => `${n} ${n === 1 ? "product" : "products"}`;
