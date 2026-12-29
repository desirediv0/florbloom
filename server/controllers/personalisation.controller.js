import crypto from "crypto";
import multer from "multer";
import { Prisma } from "@prisma/client";
import sharp from "sharp";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { prisma } from "../config/db.js";
import s3client from "../utils/s3client.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponsive } from "../utils/ApiResponsive.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { getFileUrl } from "../utils/deleteFromS3.js";
import { countOf, listProductsForAdmin, readProductIds } from "../utils/adminProductList.js";
import { FONTS, MAX_PHOTOS, cleanSettings, newPhotoKey } from "../utils/personalisation.js";

const MAX_PHOTO_MB = 12;
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_PHOTO_MB * 1024 * 1024, files: 1 } }).single("photo");

/** Reads the photo from the form, with a message a customer understands when it is too big */
export const receivePhoto = (req, res, next) =>
  upload(req, res, (err) => next(err && new ApiError(400, err.code === "LIMIT_FILE_SIZE" ? `This photo is over ${MAX_PHOTO_MB} MB` : "Could not read this photo")));

/** POST /api/public/personalisation/photo  Guests can upload too, before they have an account. */
export const uploadPersonalPhoto = asyncHandler(async (req, res) => {
  if (!req.file) throw new ApiError(400, "Please choose a photo");
  let photo;
  try {
    // Always saved as a fresh JPG: anything that isn't a real picture stops here, and so does hidden data such as the location
    photo = await sharp(req.file.buffer).rotate().resize(2400, 2400, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 92 }).toBuffer();
  } catch {
    throw new ApiError(400, "This file is not a photo we can use. Please try a JPG or PNG.");
  }
  const key = newPhotoKey(crypto.randomUUID());
  await s3client.send(new PutObjectCommand({ Bucket: process.env.SPACES_BUCKET, Key: key, Body: photo, ACL: "public-read", ContentType: "image/jpeg" }));
  res.status(201).json(new ApiResponsive(201, { key, url: getFileUrl(key) }, "Photo uploaded"));
});

/** GET /api/admin/personalisation */
export const getAdminPersonalisation = asyncHandler(async (req, res) => {
  const products = await listProductsForAdmin({ personalisation: true }, (p) => ({ personalisation: p.personalisation }));
  const fonts = Object.entries(FONTS).map(([id, label]) => ({ id, label }));
  res.status(200).json(new ApiResponsive(200, { products, fonts, maxPhotos: MAX_PHOTOS }, "Personalisation fetched"));
});

/** PUT /api/admin/personalisation  { productIds, settings }  All these products get the same settings; null switches it off. */
export const setPersonalisation = asyncHandler(async (req, res) => {
  const settings = cleanSettings(req.body.settings);
  const productIds = await readProductIds(req.body.productIds);
  await prisma.product.updateMany({ where: { id: { in: productIds } }, data: { personalisation: settings ?? Prisma.DbNull } });
  res.status(200).json(new ApiResponsive(200, null, `Personalisation ${settings ? "saved" : "switched off"} for ${countOf(productIds.length)}`));
});
