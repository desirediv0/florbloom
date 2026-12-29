/** Labels on product cards: text and colours are set in the admin, and so is which product gets which. */
import { prisma } from "../config/db.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponsive } from "../utils/ApiResponsive.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { countOf, idList, listProductsForAdmin, readProductIds } from "../utils/adminProductList.js";

const MAX_BADGES = 3;
const FIELDS = { id: true, text: true, bgColor: true, textColor: true };

/**
 * GET /api/public/product-marks
 * What product cards show besides the product itself, in one small answer for the whole
 * store: { badges: { productId: [badge] }, personalised: [productId] }
 */
export const getProductMarks = asyncHandler(async (req, res) => {
  const live = { isActive: true, isDeleted: false };
  const [links, all] = await Promise.all([
    prisma.productBadge.findMany({ where: { product: live }, orderBy: { position: "asc" }, select: { productId: true, badge: { select: FIELDS } } }),
    prisma.product.findMany({ where: live, select: { id: true, personalisation: true } }),
  ]);
  const badges = {};
  for (const { productId, badge } of links) (badges[productId] ||= []).push(badge);
  const personalised = all.filter((p) => p.personalisation).map((p) => p.id);
  res.status(200).json(new ApiResponsive(200, { badges, personalised }, "Product marks fetched"));
});

/** GET /api/admin/badges */
export const getAdminBadges = asyncHandler(async (req, res) => {
  const [badges, products] = await Promise.all([
    prisma.badge.findMany({ orderBy: { createdAt: "asc" }, select: FIELDS }),
    listProductsForAdmin({ badges: { orderBy: { position: "asc" }, select: { badgeId: true } } }, (p) => ({ badgeIds: p.badges.map((b) => b.badgeId) })),
  ]);
  res.status(200).json(new ApiResponsive(200, { badges, products, max: MAX_BADGES }, "Badges fetched"));
});

const readBadge = ({ text, bgColor, textColor }) => {
  const label = String(text ?? "").trim();
  if (!label || label.length > 24) throw new ApiError(400, "The badge text must be 1 to 24 characters");
  for (const color of [bgColor, textColor]) {
    if (!/^#[0-9a-f]{6}$/i.test(color)) throw new ApiError(400, "Pick both colours for the badge");
  }
  return { text: label, bgColor, textColor };
};

export const createBadge = asyncHandler(async (req, res) => {
  const badge = await prisma.badge.create({ data: readBadge(req.body), select: FIELDS });
  res.status(201).json(new ApiResponsive(201, { badge }, "Badge created"));
});

export const updateBadge = asyncHandler(async (req, res) => {
  const data = readBadge(req.body);
  const { count } = await prisma.badge.updateMany({ where: { id: req.params.id }, data });
  if (!count) throw new ApiError(404, "This badge no longer exists");
  res.status(200).json(new ApiResponsive(200, null, "Badge saved"));
});

export const deleteBadge = asyncHandler(async (req, res) => {
  await prisma.badge.deleteMany({ where: { id: req.params.id } });
  res.status(200).json(new ApiResponsive(200, null, "Badge deleted"));
});

/** PUT /api/admin/badges/products  { productIds, badgeIds }  Each product ends up with exactly these badges. */
export const setProductBadges = asyncHandler(async (req, res) => {
  const productIds = await readProductIds(req.body.productIds);
  const badgeIds = idList(req.body.badgeIds) || [];
  if (badgeIds.length > MAX_BADGES) throw new ApiError(400, `A product can show up to ${MAX_BADGES} badges`);
  if ((await prisma.badge.count({ where: { id: { in: badgeIds } } })) !== badgeIds.length) {
    throw new ApiError(400, "One of these badges no longer exists. Refresh the page and try again.");
  }
  await prisma.$transaction([
    prisma.productBadge.deleteMany({ where: { productId: { in: productIds } } }),
    prisma.productBadge.createMany({
      data: productIds.flatMap((productId) => badgeIds.map((badgeId, position) => ({ productId, badgeId, position }))),
    }),
  ]);
  res.status(200).json(new ApiResponsive(200, null, `Badges saved for ${countOf(productIds.length)}`));
});
