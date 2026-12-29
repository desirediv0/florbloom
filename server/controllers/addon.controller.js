/**
 * Add-ons: small extras (chocolates, candles, balloons) offered next to a product.
 * An add-on is a normal product with visibility ADDON, so stock, cart, orders and
 * invoices need nothing special. ProductAddOn says which products it is offered with.
 */
import { prisma } from "../config/db.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponsive } from "../utils/ApiResponsive.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { PICTURE, countOf, idList, listProductsForAdmin, pictureOf, readProductIds } from "../utils/adminProductList.js";
import { applyFlashDiscount, getActiveFlashSaleMap } from "../utils/slabPrice.js";

const MAX_ADD_ONS = 12;

/** GET /api/public/add-ons?productIds=a,b  Add-ons for one product, or for everything in a bag. */
export const getPublicAddOns = asyncHandler(async (req, res) => {
  const productIds = [...new Set(String(req.query.productIds || "").split(",").filter(Boolean))].slice(0, 50);
  const links = productIds.length
    ? await prisma.productAddOn.findMany({
        where: { productId: { in: productIds }, addOn: { isActive: true, isDeleted: false, visibility: "ADDON" } },
        orderBy: [{ position: "asc" }, { addOnId: "asc" }],
        include: {
          addOn: {
            include: {
              images: PICTURE,
              variants: { where: { isActive: true, quantity: { gt: 0 } }, orderBy: { price: "asc" }, include: { images: PICTURE } },
            },
          },
        },
      })
    : [];

  const flashSales = await getActiveFlashSaleMap(links.map((l) => l.addOnId), prisma);
  const addOns = new Map();
  for (const { addOn } of links) {
    const variant = addOn.variants[0]; // the cheapest one in stock
    if (!variant || addOns.has(addOn.id) || addOns.size === MAX_ADD_ONS) continue;
    const price = parseFloat(variant.salePrice || variant.price);
    const flashSale = flashSales.get(addOn.id);
    addOns.set(addOn.id, {
      id: addOn.id,
      name: addOn.name,
      slug: addOn.slug,
      image: pictureOf(addOn),
      price: applyFlashDiscount(price, flashSale),
      regularPrice: parseFloat(variant.price),
      flashSale: flashSale ? { ...flashSale, isActive: true } : null,
      variant: { id: variant.id, sku: variant.sku, price: variant.price, salePrice: variant.salePrice, stock: variant.quantity },
    });
  }
  res.status(200).json(new ApiResponsive(200, { addOns: [...addOns.values()] }, "Add-ons fetched"));
});

/** GET /api/admin/add-ons  Every add-on, and every product with the add-ons it shows. */
export const getAdminAddOns = asyncHandler(async (req, res) => {
  const extras = await prisma.product.findMany({
    where: { isDeleted: false, visibility: "ADDON" },
    orderBy: { name: "asc" },
    select: {
      id: true, name: true, isActive: true,
      images: PICTURE,
      variants: { where: { isActive: true }, orderBy: { price: "asc" }, select: { price: true, salePrice: true, quantity: true, images: PICTURE } },
    },
  });
  const addOns = extras.map((p) => ({
    id: p.id,
    name: p.name,
    image: pictureOf(p),
    isActive: p.isActive,
    price: p.variants[0] ? parseFloat(p.variants[0].salePrice || p.variants[0].price) : 0,
    stock: p.variants.reduce((sum, v) => sum + v.quantity, 0),
  }));
  const known = new Set(addOns.map((a) => a.id));
  const products = await listProductsForAdmin({ addOns: { orderBy: { position: "asc" }, select: { addOnId: true } } }, (p) => ({
    addOnIds: p.addOns.map((a) => a.addOnId).filter((id) => known.has(id)),
  }));
  res.status(200).json(new ApiResponsive(200, { addOns, products, max: MAX_ADD_ONS }, "Add-ons fetched"));
});

/** PUT /api/admin/add-ons  { productIds, addOnIds }  Each product ends up with exactly these add-ons, in this order. */
export const setAdminAddOns = asyncHandler(async (req, res) => {
  const productIds = await readProductIds(req.body.productIds);
  const addOnIds = idList(req.body.addOnIds);
  if (!addOnIds) throw new ApiError(400, "Choose the add-ons");
  if (addOnIds.length > MAX_ADD_ONS) throw new ApiError(400, `A product can show up to ${MAX_ADD_ONS} add-ons`);
  if ((await prisma.product.count({ where: { id: { in: addOnIds }, visibility: "ADDON" } })) !== addOnIds.length) {
    throw new ApiError(400, "Some of these add-ons have changed. Refresh the page and try again.");
  }

  await prisma.$transaction([
    prisma.productAddOn.deleteMany({ where: { productId: { in: productIds } } }),
    prisma.productAddOn.createMany({
      data: productIds.flatMap((productId) => addOnIds.map((addOnId, position) => ({ productId, addOnId, position }))),
    }),
  ]);
  res.status(200).json(new ApiResponsive(200, null, `Add-ons saved for ${countOf(productIds.length)}`));
});
