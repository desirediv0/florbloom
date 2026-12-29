import { ApiError } from "../utils/ApiError.js";
import { ApiResponsive } from "../utils/ApiResponsive.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { prisma } from "../config/db.js";

// These values end up inside <script> tags on the storefront, so every one is checked against a
// strict pattern. Anything that is not a plain ID is rejected (no script can be smuggled in).
const FIELDS = {
  googleAnalyticsIds: { list: true, re: /^(G|AW|DC)-[A-Z0-9]{4,20}$/, hint: "Google Analytics ID looks like G-XXXXXXXXXX" },
  googleTagManagerId: { re: /^GTM-[A-Z0-9]{4,12}$/, hint: "Google Tag Manager ID looks like GTM-XXXXXXX" },
  googleSiteVerification: { re: /^[A-Za-z0-9_-]{10,100}$/, hint: "Paste only the content value of the google-site-verification tag" },
  metaPixelIds: { list: true, re: /^\d{8,20}$/, hint: "Meta Pixel ID is a number of 8-20 digits" },
  metaDomainVerification: { re: /^[A-Za-z0-9_-]{10,100}$/, hint: "Paste only the content value of the facebook-domain-verification tag" },
  bingSiteVerification: { re: /^[A-Za-z0-9_-]{10,100}$/, hint: "Paste only the content value of the msvalidate.01 tag" },
  clarityId: { re: /^[a-z0-9]{6,15}$/, hint: "Microsoft Clarity project ID is 6-15 lowercase letters/numbers" },
};

const clean = (key, value) => {
  const def = FIELDS[key];
  const text = String(value ?? "").trim();
  if (!text) return null;
  const parts = def.list ? text.split(/[\s,]+/).filter(Boolean) : [text];
  if (def.list && parts.length > 10) throw new ApiError(400, "At most 10 IDs are allowed per field");
  for (const part of parts) {
    if (!def.re.test(part)) throw new ApiError(400, `${def.hint} ("${part.slice(0, 30)}" is not valid)`);
  }
  return [...new Set(parts)].join(",");
};

const shape = (row) => ({
  googleAnalyticsIds: row?.googleAnalyticsIds || "",
  googleTagManagerId: row?.googleTagManagerId || "",
  googleSiteVerification: row?.googleSiteVerification || "",
  metaPixelIds: row?.metaPixelIds || "",
  metaDomainVerification: row?.metaDomainVerification || "",
  bingSiteVerification: row?.bingSiteVerification || "",
  clarityId: row?.clarityId || "",
});

// Admin: read
export const getTrackingSettings = asyncHandler(async (req, res) => {
  const row = await prisma.trackingSetting.findFirst();
  res.status(200).json(new ApiResponsive(200, shape(row), "Tracking settings fetched"));
});

// Admin: save (a blank field removes that ID)
export const updateTrackingSettings = asyncHandler(async (req, res) => {
  const data = {};
  for (const key of Object.keys(FIELDS)) {
    if (req.body[key] !== undefined) data[key] = clean(key, req.body[key]);
  }
  const existing = await prisma.trackingSetting.findFirst();
  const row = existing
    ? await prisma.trackingSetting.update({ where: { id: existing.id }, data: { ...data, updatedBy: req.admin?.id } })
    : await prisma.trackingSetting.create({ data: { ...data, updatedBy: req.admin?.id } });
  res.status(200).json(new ApiResponsive(200, shape(row), "Tracking settings saved"));
});

// Public: the storefront reads this (cached by the browser/CDN for a few minutes)
export const getPublicTrackingSettings = asyncHandler(async (req, res) => {
  const row = await prisma.trackingSetting.findFirst();
  res.set("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=600");
  res.status(200).json(new ApiResponsive(200, shape(row), "Tracking settings"));
});
