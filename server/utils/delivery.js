/**
 * Delivery rules: which pincodes we serve, which dates and time slots are open,
 * and what delivery costs. The storefront shows what this file returns, and every
 * order is checked here again, so a slot sent by the browser is never trusted.
 *
 * An order has ONE delivery slot for all its products.
 * All times are India time, whatever timezone the server runs in.
 */
import { prisma } from "../config/db.js";
import { ApiError } from "./ApiError.js";

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const NOT_COUNTED = ["CANCELLED", "REFUNDED"];

export const PINCODE_RE = /^[1-9]\d{5}$/;
export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** A real calendar date written as "YYYY-MM-DD" (2026-02-31 is not one) */
export const isDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value ?? ""))) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value);
};

export const toMinutes = (time) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};

/** "YYYY-MM-DD" in India, `addDays` from now */
export const istDate = (now = new Date(), addDays = 0) =>
  new Date(now.getTime() + IST_OFFSET_MS + addDays * DAY_MS).toISOString().slice(0, 10);

/** The real moment of an India date + minutes after midnight */
const istMoment = (date, minutes) => Date.parse(`${date}T00:00:00Z`) - IST_OFFSET_MS + minutes * 60000;

const daysBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);

const formatTime = (time) => {
  const mins = toMinutes(time);
  const h = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "AM" : "PM"}`;
};
export const slotLabel = (slot) => `${formatTime(slot.startTime)} – ${formatTime(slot.endTime)}`;

export const formatDeliveryDate = (date) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-IN", {
    weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
  });

/** One line for emails: "Fri, 14 Feb 2027, 9 AM – 11 AM (Fixed-Time)". Empty for orders without a slot. */
export const describeDelivery = (order) =>
  order?.deliveryDate
    ? `${formatDeliveryDate(order.deliveryDate)}, ${order.deliverySlotLabel} (${order.deliveryMethodName})`
    : "";

/** Last moment this slot can be booked for this date, or null when the date is outside the allowed days */
export function bookingClosesAt(method, slot, date, now = new Date()) {
  const daysAhead = daysBetween(istDate(now), date);
  if (daysAhead < method.minDays || daysAhead > method.maxDays) return null;
  const beforeSlot = istMoment(date, toMinutes(slot.startTime) - method.leadMinutes);
  if (daysAhead !== 0 || !method.cutoffTime) return beforeSlot;
  return Math.min(beforeSlot, istMoment(date, toMinutes(method.cutoffTime)));
}

/** Why a slot can't be booked: "CLOSED" (time passed / not offered), "FULL" (limit reached), or null = open */
function slotProblem({ method, slot, date, now, counts, limits }) {
  const closesAt = bookingClosesAt(method, slot, date, now);
  if (closesAt === null || closesAt <= now.getTime()) return "CLOSED";

  const dayLimit = limits.find((l) => l.date === date && !l.slotId);
  if (dayLimit && (counts.day[date] || 0) >= dayLimit.maxOrders) return "FULL";

  const slotLimit = limits.find((l) => l.date === date && l.slotId === slot.id);
  const max = slotLimit ? slotLimit.maxOrders : slot.maxOrders;
  if (max !== null && max !== undefined && (counts.slot[`${date}|${slot.id}`] || 0) >= max) return "FULL";
  return null;
}

async function loadLimits(db, from, to) {
  const range = { gte: from, lte: to };
  const [limits, booked] = await Promise.all([
    db.deliveryLimit.findMany({ where: { date: range } }),
    db.order.groupBy({
      by: ["deliveryDate", "deliverySlotId"],
      where: { deliveryDate: range, status: { notIn: NOT_COUNTED } },
      _count: { _all: true },
    }),
  ]);
  const counts = { day: {}, slot: {} };
  for (const row of booked) {
    counts.day[row.deliveryDate] = (counts.day[row.deliveryDate] || 0) + row._count._all;
    counts.slot[`${row.deliveryDate}|${row.deliverySlotId}`] = row._count._all;
  }
  return { limits, counts };
}

/** For an order that was created late: why its delivery time may not work any more, or null */
export async function slotTrouble(order, now = new Date()) {
  const { deliveryDate: date, deliverySlotId } = order || {};
  if (!date) return null;
  const [slot, { limits, counts }] = await Promise.all([
    deliverySlotId ? prisma.deliverySlot.findUnique({ where: { id: deliverySlotId } }) : null,
    loadLimits(prisma, date, date),
  ]);
  if (istMoment(date, slot ? toMinutes(slot.startTime) : 24 * 60) <= now.getTime()) return "The delivery time the customer chose has already started or passed.";
  const dayLimit = limits.find((l) => l.date === date && !l.slotId);
  const max = limits.find((l) => l.date === date && l.slotId === deliverySlotId)?.maxOrders ?? slot?.maxOrders;
  const over = (dayLimit && counts.day[date] > dayLimit.maxOrders) || (max != null && counts.slot[`${date}|${deliverySlotId}`] > max);
  return over ? "The delivery time the customer chose now has more orders than your limit." : null;
}

export const findServiceablePincode = (code, db = prisma) =>
  db.deliveryPincode.findFirst({ where: { code: String(code || "").trim(), isActive: true } });

/** Everything the date and time picker needs for one pincode */
export async function getDeliveryOptions(pincodeRow, wantedDate, now = new Date()) {
  const methods = await prisma.deliveryMethod.findMany({
    where: { isActive: true },
    orderBy: { position: "asc" },
    include: { slots: { where: { isActive: true }, orderBy: { startTime: "asc" } } },
  });
  const today = istDate(now);
  const lastDay = Math.max(0, ...methods.map((m) => m.maxDays));
  const { limits, counts } = await loadLimits(prisma, today, istDate(now, lastDay));
  const extra = Number(pincodeRow.extraCharge);

  const forDate = (date) =>
    methods
      .map((method) => {
        const slots = method.slots
          .map((slot) => ({ slot, problem: slotProblem({ method, slot, date, now, counts, limits }) }))
          .filter(({ problem }) => problem !== "CLOSED")
          .map(({ slot, problem }) => ({
            id: slot.id,
            label: slotLabel(slot),
            available: !problem,
            closesAt: bookingClosesAt(method, slot, date, now),
          }));
        return {
          code: method.code,
          name: method.name,
          description: method.description,
          charge: Number(method.charge) + extra,
          slots,
        };
      })
      .filter((method) => method.slots.length > 0);

  const days = Array.from({ length: lastDay + 1 }, (_, i) => {
    const date = istDate(now, i);
    return { date, available: forDate(date).some((m) => m.slots.some((s) => s.available)) };
  });
  const date =
    days.find((d) => d.date === wantedDate)?.date || days.find((d) => d.available)?.date || today;

  // The countdown runs until the last open same-day slot closes
  const sameDay = forDate(today).find((m) => m.code === "SAME_DAY");
  const closing = (sameDay?.slots || []).filter((s) => s.available).map((s) => s.closesAt);

  return {
    serverTime: now.getTime(),
    today,
    sameDayClosesAt: closing.length ? Math.max(...closing) : null,
    days,
    date,
    methods: forDate(date),
  };
}

/**
 * Check the slot of an order that is about to be placed.
 * Pass a transaction as `db` with `lock: true` when creating the order: orders for the
 * same date then wait for each other, so the last place in a slot can't be sold twice.
 *
 * @returns {{ charge: number, fields: object }} `fields` go straight onto the Order row
 */
export async function resolveOrderDelivery({ delivery, pincode, db = prisma, lock = false, now = new Date() }) {
  const row = await findServiceablePincode(pincode, db);
  if (!row) throw new ApiError(400, `Sorry, we don't deliver to pincode ${pincode} yet`);

  const { date, slotId } = delivery || {};
  if (!slotId || !isDate(date)) {
    throw new ApiError(400, "Please choose a delivery date and time slot");
  }

  if (lock) await db.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`delivery:${date}`}))`;

  const slot = await db.deliverySlot.findFirst({
    where: { id: String(slotId), isActive: true, method: { isActive: true } },
    include: { method: true },
  });
  if (!slot) throw new ApiError(400, "This delivery slot is no longer available. Please choose another");

  const { limits, counts } = await loadLimits(db, date, date);
  const problem = slotProblem({ method: slot.method, slot, date, now, counts, limits });
  if (problem === "FULL") throw new ApiError(409, "This delivery slot is fully booked. Please choose another");
  if (problem) throw new ApiError(400, "This delivery slot has closed. Please choose another");

  return {
    charge: Number(slot.method.charge) + Number(row.extraCharge),
    fields: {
      deliveryDate: date,
      deliverySlotId: slot.id,
      deliverySlotLabel: slotLabel(slot),
      deliveryMethodName: slot.method.name,
    },
  };
}
