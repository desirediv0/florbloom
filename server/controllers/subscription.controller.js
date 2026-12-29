import { prisma } from "../config/db.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponsive } from "../utils/ApiResponsive.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { deleteFromS3, getFileUrl } from "../utils/deleteFromS3.js";
import { isDate, istDate } from "../utils/delivery.js";
import { processAndUploadImage } from "../middlewares/multer.middlerware.js";
import {
  FREQUENCIES, MONTHS, PLACES, WEEKDAYS, canPay, cancelSubscription, confirmSubscription, getOffer, getSettings,
  moveVisit, setDelivered, startSubscription, unusedAmount,
} from "../utils/subscription.js";

const ok = (res, data, message, status = 200) => res.status(status).json(new ApiResponsive(status, data, message));
const visits = { orderBy: { date: "asc" } };

const show = (s) => ({
  id: s.id, number: s.number, status: s.status, planName: s.planName, place: PLACES[s.place], frequency: FREQUENCIES[s.frequency].label,
  months: s.months, deliveries: s.deliveries, weekday: WEEKDAYS[s.weekday], time: s.timeLabel, name: s.name, phone: s.phone,
  address: [s.street, s.city, s.pincode].filter(Boolean).join(", "), notes: s.notes, amount: Number(s.amount), paidAt: s.paidAt,
  delivered: s.visits.filter((v) => v.status === "DELIVERED").length,
  visits: s.visits.map(({ id, date, status }) => ({ id, date, status })),
});

/* -------------------- STORE -------------------- */

export const offer = asyncHandler(async (req, res) => ok(res, await getOffer(), "Subscription plans"));
export const start = asyncHandler(async (req, res) => ok(res, await startSubscription(req.user, req.body), "Payment started", 201));
export const confirm = asyncHandler(async (req, res) => ok(res, await confirmSubscription(req.user, req.body), "Subscription started"));
export const mine = asyncHandler(async (req, res) => {
  const rows = await prisma.subscription.findMany({ where: { userId: req.user.id, status: { not: "PENDING" } }, include: { visits }, orderBy: { createdAt: "desc" } });
  return ok(res, { subscriptions: rows.map(show) }, "Your subscriptions");
});

/* -------------------- ADMIN -------------------- */

const showPlan = ({ subscriptions, ...p }) => ({ ...p, price: Number(p.price), image: p.image ? getFileUrl(p.image) : null });

export const adminSetup = asyncHandler(async (req, res) => {
  const [settings, plans, payable] = await Promise.all([
    getSettings(),
    prisma.subscriptionPlan.findMany({ orderBy: [{ position: "asc" }, { createdAt: "asc" }] }),
    canPay(),
  ]);
  return ok(res, { settings: { isOpen: settings.isOpen, startDays: settings.startDays, discounts: settings.discounts }, months: MONTHS, plans: plans.map(showPlan), payable }, "Subscription setup");
});

export const adminSaveSettings = asyncHandler(async (req, res) => {
  const startDays = Number(req.body.startDays);
  if (!Number.isInteger(startDays) || startDays < 1 || startDays > 30) throw new ApiError(400, "Days before the first delivery must be from 1 to 30");
  const discounts = {};
  for (const months of MONTHS) {
    const percent = Number(req.body.discounts?.[months] || 0);
    if (!Number.isFinite(percent) || percent < 0 || percent > 90) throw new ApiError(400, "Discounts must be from 0 to 90");
    discounts[months] = Math.round(percent * 100) / 100;
  }
  await getSettings();
  await prisma.subscriptionSetting.update({ where: { id: "default" }, data: { isOpen: req.body.isOpen === true, startDays, discounts } });
  return ok(res, {}, "Settings saved");
});

async function readPlan(req) {
  const name = String(req.body.name ?? "").trim().slice(0, 60);
  const price = Number(req.body.price);
  if (!name) throw new ApiError(400, "Please enter a name");
  if (req.body.price === "" || !Number.isFinite(price) || price < 1 || price > 100000) throw new ApiError(400, "The price must be from 1 to 100000");
  if (req.file && !/^image\/(jpeg|png|webp|avif)$/.test(req.file.mimetype)) throw new ApiError(400, "The photo must be a JPG, PNG or WebP file");
  return {
    name, price: Math.round(price * 100) / 100,
    description: String(req.body.description ?? "").trim().slice(0, 300) || null,
    position: Math.min(999, Math.max(0, parseInt(req.body.position, 10) || 0)),
    isActive: String(req.body.isActive) !== "false",
  };
}

export const adminAddPlan = asyncHandler(async (req, res) => {
  const data = await readPlan(req);
  if (req.file) data.image = await processAndUploadImage(req.file, "subscriptions");
  await prisma.subscriptionPlan.create({ data });
  return ok(res, {}, "Size added", 201);
});

export const adminSavePlan = asyncHandler(async (req, res) => {
  const old = await prisma.subscriptionPlan.findUnique({ where: { id: req.params.id } });
  if (!old) throw new ApiError(404, "Size not found");
  const data = await readPlan(req);
  if (req.file) data.image = await processAndUploadImage(req.file, "subscriptions");
  await prisma.subscriptionPlan.update({ where: { id: old.id }, data });
  if (data.image && old.image) await deleteFromS3(old.image).catch(() => {});
  return ok(res, {}, "Size saved");
});

export const adminDeletePlan = asyncHandler(async (req, res) => {
  const old = await prisma.subscriptionPlan.findUnique({ where: { id: req.params.id } });
  if (!old) throw new ApiError(404, "Size not found");
  await prisma.subscriptionPlan.delete({ where: { id: old.id } });
  if (old.image) await deleteFromS3(old.image).catch(() => {});
  return ok(res, {}, "Size deleted. Running subscriptions keep going.");
});

const adminShow = (s) => ({ ...show(s), email: s.user.email, cancelNote: s.cancelNote, unused: unusedAmount(s) });
const withAll = { visits, user: { select: { email: true } } };

export const adminList = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = 20;
  const search = String(req.query.search || "").trim();
  const status = ["ACTIVE", "COMPLETED", "CANCELLED"].includes(req.query.status) ? req.query.status : { not: "PENDING" };
  const like = { contains: search, mode: "insensitive" };
  const where = { status, ...(search && { OR: [{ name: like }, { number: like }, { phone: like }, { pincode: like }, { user: { email: like } }] }) };
  const [total, rows] = await Promise.all([
    prisma.subscription.count({ where }),
    prisma.subscription.findMany({ where, include: withAll, orderBy: { paidAt: "desc" }, skip: (page - 1) * limit, take: limit }),
  ]);
  return ok(res, { subscriptions: rows.map(adminShow), total, page, pages: Math.max(1, Math.ceil(total / limit)) }, "Subscriptions");
});

/** Deliveries between two dates. Planned ones from earlier days that were never ticked off come along as `late`. */
export const adminSchedule = asyncHandler(async (req, res) => {
  const today = istDate();
  const from = isDate(req.query.from) ? req.query.from : today;
  const to = isDate(req.query.to) ? req.query.to : istDate(new Date(), 6);
  const include = { subscription: { include: withAll } };
  const line = ({ subscription, ...v }) => ({ id: v.id, date: v.date, status: v.status, subscription: adminShow(subscription) });
  const [rows, late] = await Promise.all([
    prisma.subscriptionVisit.findMany({ where: { date: { gte: from, lte: to }, status: { not: "CANCELLED" } }, include, orderBy: { date: "asc" }, take: 500 }),
    prisma.subscriptionVisit.findMany({ where: { date: { lt: today < from ? today : from }, status: "PLANNED" }, include, orderBy: { date: "asc" }, take: 100 }),
  ]);
  return ok(res, { today, from, to, visits: rows.map(line), late: late.map(line) }, "Schedule");
});

export const adminSetVisit = asyncHandler(async (req, res) => {
  if (req.body.date !== undefined) {
    if (!isDate(req.body.date)) throw new ApiError(400, "Please choose a date");
    await moveVisit(req.params.id, req.body.date);
    return ok(res, {}, "Delivery moved");
  }
  if (typeof req.body.delivered !== "boolean") throw new ApiError(400, "Nothing to change");
  await setDelivered(req.params.id, req.body.delivered);
  return ok(res, {}, req.body.delivered ? "Marked as delivered" : "Back to planned");
});

export const adminCancel = asyncHandler(async (req, res) => {
  await cancelSubscription(req.params.id, req.body.note);
  return ok(res, {}, "Subscription cancelled");
});
