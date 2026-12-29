import { prisma } from "../config/db.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponsive } from "../utils/ApiResponsive.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  PINCODE_RE, TIME_RE, findServiceablePincode, getDeliveryOptions, isDate, istDate, slotLabel, toMinutes,
} from "../utils/delivery.js";

const ok = (res, data, message, status = 200) => res.status(status).json(new ApiResponsive(status, data, message));

const readPincode = (value) => {
  const code = String(value ?? "").trim();
  if (!PINCODE_RE.test(code)) throw new ApiError(400, "Please enter a valid 6-digit pincode");
  return code;
};
const readMoney = (value, label) => {
  const n = Number(value);
  if (value === "" || value === null || !Number.isFinite(n) || n < 0 || n > 100000) throw new ApiError(400, `${label} must be 0 or more`);
  return Math.round(n * 100) / 100;
};
const readInt = (value, label, max) => {
  const n = Number(value);
  if (value === "" || value === null || !Number.isInteger(n) || n < 0 || n > max) throw new ApiError(400, `${label} must be a whole number from 0 to ${max}`);
  return n;
};
const readText = (value, max) => String(value ?? "").trim().slice(0, max) || null;
// Prisma "not found" / "already exists" as a clear message instead of a 500
const save = async (promise, { missing = "Not found", duplicate = "Already exists" } = {}) => {
  try {
    return await promise;
  } catch (error) {
    if (error.code === "P2025") throw new ApiError(404, missing);
    if (error.code === "P2002") throw new ApiError(409, duplicate);
    throw error;
  }
};

/* -------------------- STORE -------------------- */

// GET /api/public/delivery/options?pincode=110071&date=2026-12-30
export const deliveryOptions = asyncHandler(async (req, res) => {
  const code = readPincode(req.query.pincode);
  const row = await findServiceablePincode(code);
  if (!row) return ok(res, { serviceable: false, pincode: code }, "We don't deliver here yet");
  const options = await getDeliveryOptions(row, req.query.date);
  return ok(res, { serviceable: true, pincode: code, area: row.area, city: row.city, ...options }, "Delivery options");
});

// POST /api/public/delivery/notify
export const requestPincode = asyncHandler(async (req, res) => {
  const pincode = readPincode(req.body.pincode);
  const email = String(req.body.email || "").trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ApiError(400, "Please enter a valid email");
  await prisma.pincodeRequest.upsert({
    where: { email_pincode: { email, pincode } },
    create: { email, pincode },
    update: {},
  });
  return ok(res, null, "Thank you. We'll email you when we launch in your area", 201);
});

/* -------------------- ADMIN -------------------- */

// GET /api/admin/delivery: everything the Delivery page shows
export const getDeliverySettings = asyncHandler(async (req, res) => {
  const [pincodes, methods, limits, requests, booked] = await Promise.all([
    prisma.deliveryPincode.findMany({ orderBy: { code: "asc" } }),
    prisma.deliveryMethod.findMany({ orderBy: { position: "asc" }, include: { slots: { orderBy: { startTime: "asc" } } } }),
    prisma.deliveryLimit.findMany({ where: { date: { gte: istDate() } }, orderBy: { date: "asc" } }),
    prisma.pincodeRequest.findMany({ orderBy: { createdAt: "desc" }, take: 200 }),
    prisma.order.groupBy({
      by: ["deliveryDate", "deliverySlotId"],
      where: { deliveryDate: { gte: istDate() }, status: { notIn: ["CANCELLED", "REFUNDED"] } },
      _count: { _all: true },
    }),
  ]);
  return ok(res, {
    pincodes,
    methods: methods.map((m) => ({ ...m, slots: m.slots.map((s) => ({ ...s, label: slotLabel(s) })) })),
    limits: limits.map((l) => ({
      ...l,
      booked: booked
        .filter((b) => b.deliveryDate === l.date && (!l.slotId || b.deliverySlotId === l.slotId))
        .reduce((sum, b) => sum + b._count._all, 0),
    })),
    requests,
  }, "Delivery settings");
});

// POST /api/admin/delivery/pincodes { codes: "110071, 110078", area?, city?, extraCharge? }
export const addPincodes = asyncHandler(async (req, res) => {
  const codes = [...new Set(String(req.body.codes ?? "").split(/[\s,]+/).filter(Boolean))];
  if (!codes.length) throw new ApiError(400, "Enter at least one pincode");
  if (codes.length > 1000) throw new ApiError(400, "Add up to 1000 pincodes at a time");
  const wrong = codes.filter((c) => !PINCODE_RE.test(c));
  if (wrong.length) throw new ApiError(400, `Not a valid pincode: ${wrong.slice(0, 5).join(", ")}`);
  const shared = {
    area: readText(req.body.area, 80),
    city: readText(req.body.city, 80),
    extraCharge: readMoney(req.body.extraCharge ?? 0, "Extra charge"),
  };
  const { count } = await prisma.deliveryPincode.createMany({ data: codes.map((code) => ({ code, ...shared })), skipDuplicates: true });
  return ok(res, { added: count, skipped: codes.length - count }, `${count} pincode(s) added`, 201);
});

export const updatePincode = asyncHandler(async (req, res) => {
  const { area, city, extraCharge, isActive } = req.body;
  const pincode = await save(prisma.deliveryPincode.update({
    where: { id: req.params.id },
    data: {
      ...(area !== undefined && { area: readText(area, 80) }),
      ...(city !== undefined && { city: readText(city, 80) }),
      ...(extraCharge !== undefined && { extraCharge: readMoney(extraCharge, "Extra charge") }),
      ...(isActive !== undefined && { isActive: Boolean(isActive) }),
    },
  }));
  return ok(res, { pincode }, "Pincode saved");
});

export const deletePincode = asyncHandler(async (req, res) => {
  await save(prisma.deliveryPincode.delete({ where: { id: req.params.id } }));
  return ok(res, null, "Pincode deleted");
});

export const updateMethod = asyncHandler(async (req, res) => {
  const { name, description, charge, cutoffTime, leadMinutes, minDays, maxDays, isActive } = req.body;
  const current = await prisma.deliveryMethod.findUnique({ where: { id: req.params.id } });
  if (!current) throw new ApiError(404, "Delivery type not found");
  if (name !== undefined && !readText(name, 60)) throw new ApiError(400, "Name is required");
  if (cutoffTime && !TIME_RE.test(cutoffTime)) throw new ApiError(400, "Cutoff time must look like 16:00");
  const data = {
    ...(name !== undefined && { name: readText(name, 60) }),
    ...(description !== undefined && { description: readText(description, 160) }),
    ...(charge !== undefined && { charge: readMoney(charge, "Charge") }),
    ...(cutoffTime !== undefined && { cutoffTime: cutoffTime || null }),
    ...(leadMinutes !== undefined && { leadMinutes: readInt(leadMinutes, "Preparation time", 2880) }),
    ...(minDays !== undefined && { minDays: readInt(minDays, "Earliest day", 60) }),
    ...(maxDays !== undefined && { maxDays: readInt(maxDays, "Latest day", 90) }),
    ...(isActive !== undefined && { isActive: Boolean(isActive) }),
  };
  if ((data.minDays ?? current.minDays) > (data.maxDays ?? current.maxDays)) {
    throw new ApiError(400, "Earliest day can't be after the latest day");
  }
  const method = await prisma.deliveryMethod.update({ where: { id: current.id }, data });
  return ok(res, { method }, "Delivery type saved");
});

export const addSlot = asyncHandler(async (req, res) => {
  const { methodId, startTime, endTime, maxOrders } = req.body;
  if (!TIME_RE.test(startTime || "") || !(TIME_RE.test(endTime || "") || endTime === "24:00")) {
    throw new ApiError(400, "Choose a start and end time");
  }
  if (toMinutes(endTime) <= toMinutes(startTime)) throw new ApiError(400, "End time must be after the start time");
  if (!(await prisma.deliveryMethod.findUnique({ where: { id: String(methodId) } }))) throw new ApiError(404, "Delivery type not found");
  const slot = await save(
    prisma.deliverySlot.create({
      data: { methodId, startTime, endTime, maxOrders: maxOrders === "" || maxOrders == null ? null : readInt(maxOrders, "Limit", 100000) },
    }),
    { duplicate: "This time slot already exists" }
  );
  return ok(res, { slot }, "Time slot added", 201);
});

export const updateSlot = asyncHandler(async (req, res) => {
  const { maxOrders, isActive } = req.body;
  const slot = await save(prisma.deliverySlot.update({
    where: { id: req.params.id },
    data: {
      ...(maxOrders !== undefined && { maxOrders: maxOrders === "" || maxOrders === null ? null : readInt(maxOrders, "Limit", 100000) }),
      ...(isActive !== undefined && { isActive: Boolean(isActive) }),
    },
  }));
  return ok(res, { slot }, "Time slot saved");
});

export const deleteSlot = asyncHandler(async (req, res) => {
  await save(prisma.deliverySlot.delete({ where: { id: req.params.id } }));
  return ok(res, null, "Time slot deleted");
});

// POST /api/admin/delivery/limits: sets (or replaces) the limit of a date, or of one slot on that date
export const setLimit = asyncHandler(async (req, res) => {
  const { date, note } = req.body;
  const slotId = req.body.slotId || null;
  if (!isDate(date)) throw new ApiError(400, "Choose a date");
  if (date < istDate()) throw new ApiError(400, "Choose today or a later date");
  if (slotId && !(await prisma.deliverySlot.findUnique({ where: { id: slotId } }))) throw new ApiError(404, "Time slot not found");
  const data = { maxOrders: readInt(req.body.maxOrders, "Limit", 100000), note: readText(note, 80) };
  const existing = await prisma.deliveryLimit.findFirst({ where: { date, slotId } });
  const limit = existing
    ? await prisma.deliveryLimit.update({ where: { id: existing.id }, data })
    : await prisma.deliveryLimit.create({ data: { date, slotId, ...data } });
  return ok(res, { limit }, "Limit saved");
});

export const deleteLimit = asyncHandler(async (req, res) => {
  await save(prisma.deliveryLimit.delete({ where: { id: req.params.id } }));
  return ok(res, null, "Limit removed");
});
