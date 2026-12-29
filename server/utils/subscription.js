/**
 * Flower subscriptions. The customer picks a size (plan), how often, for how long and a weekday,
 * and pays for all deliveries at the start through Razorpay. The price includes delivery.
 * Prices are always worked out here, never taken from the browser.
 */
import crypto from "crypto";
import { prisma } from "../config/db.js";
import { ApiError } from "./ApiError.js";
import { findServiceablePincode, istDate, slotLabel } from "./delivery.js";
import { getFileUrl } from "./deleteFromS3.js";
import { notifyCustomer } from "./notify.js";
import { getStoreConfig } from "./storeConfig.js";
import { getSubscriptionTemplate } from "../email/temp/EmailTemplate.js";
import { getPaymentGatewayConfig } from "../controllers/payment.controller.js";

export const PLACES = { HOME: "Home", OFFICE: "Office", CAFE: "Café or restaurant" };
// Monthly is every 4 weeks, so it always falls on the chosen weekday
export const FREQUENCIES = {
  WEEKLY: { label: "Every week", days: 7, perMonth: 4 },
  BIWEEKLY: { label: "Every 2 weeks", days: 14, perMonth: 2 },
  MONTHLY: { label: "Every 4 weeks", days: 28, perMonth: 1 },
};
export const MONTHS = [1, 3, 6, 12];
export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const addDays = (date, days) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
const weekdayOf = (date) => new Date(`${date}T00:00:00Z`).getUTCDay();
export const showDate = (date) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const rupees = (amount) => `₹${Number(amount).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const text = (value, max) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);

export const getSettings = async () =>
  (await prisma.subscriptionSetting.findUnique({ where: { id: "default" } })) ||
  prisma.subscriptionSetting.upsert({ where: { id: "default" }, update: {}, create: { id: "default" } });

/** Razorpay is switched on and has its keys */
export async function canPay() {
  const [settings, keys] = await Promise.all([
    prisma.paymentSettings.findFirst({ select: { razorpayEnabled: true } }),
    prisma.paymentGatewaySetting.findFirst({
      where: { gateway: "RAZORPAY", isActive: true, razorpayKeyId: { not: null }, razorpayKeySecret: { not: null } },
      select: { id: true },
    }),
  ]);
  return Boolean(settings?.razorpayEnabled && keys);
}

/** The longer delivery windows of Standard delivery, e.g. "9 AM – 1 PM" */
async function getTimes() {
  const slots = await prisma.deliverySlot.findMany({ where: { isActive: true, method: { code: "STANDARD" } }, orderBy: { startTime: "asc" } });
  return slots.length ? slots.map(slotLabel) : ["9 AM – 1 PM", "1 PM – 5 PM", "5 PM – 9 PM"];
}

/** First delivery for each weekday, Sunday first */
const firstDates = (startDays, now = new Date()) => {
  const earliest = istDate(now, startDays);
  return WEEKDAYS.map((_, day) => addDays(earliest, (day - weekdayOf(earliest) + 7) % 7));
};

const discountFor = (settings, months) => Number(settings.discounts?.[months]) || 0;
const showPlan = (p) => ({ id: p.id, name: p.name, description: p.description, price: Number(p.price), image: p.image ? getFileUrl(p.image) : null });

/** Everything the store page needs */
export async function getOffer() {
  const [plans, settings, times, payable] = await Promise.all([
    prisma.subscriptionPlan.findMany({ where: { isActive: true }, orderBy: [{ position: "asc" }, { createdAt: "asc" }] }),
    getSettings(),
    getTimes(),
    canPay(),
  ]);
  return {
    open: settings.isOpen && payable && plans.length > 0,
    plans: plans.map(showPlan),
    times,
    firstDates: firstDates(settings.startDays),
    places: Object.entries(PLACES).map(([key, label]) => ({ key, label })),
    frequencies: Object.entries(FREQUENCIES).map(([key, f]) => ({ key, ...f })),
    durations: MONTHS.map((months) => ({ months, discount: discountFor(settings, months) })),
  };
}

/** Checks the form and works out the price. Returns the fields of the Subscription row. */
async function readSubscription(body) {
  const settings = await getSettings();
  if (!settings.isOpen || !(await canPay())) throw new ApiError(400, "Subscriptions are not open yet");
  const plan = await prisma.subscriptionPlan.findFirst({ where: { id: String(body.planId || ""), isActive: true } });
  if (!plan) throw new ApiError(400, "Please choose a size");
  if (!Object.hasOwn(PLACES, body.place)) throw new ApiError(400, "Please choose where the flowers go");
  if (!Object.hasOwn(FREQUENCIES, body.frequency)) throw new ApiError(400, "Please choose how often");
  const months = Number(body.months);
  if (!MONTHS.includes(months)) throw new ApiError(400, "Please choose for how long");
  const weekday = Number(body.weekday);
  if (body.weekday === "" || body.weekday === null || !Number.isInteger(weekday) || !WEEKDAYS[weekday]) throw new ApiError(400, "Please choose a day");
  if (!(await getTimes()).includes(body.time)) throw new ApiError(400, "Please choose a time");

  const name = text(body.name, 100);
  const phone = String(body.phone ?? "").replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
  const street = text(body.street, 300);
  if (!name) throw new ApiError(400, "Please enter a name");
  if (phone.length !== 10) throw new ApiError(400, "Please enter a 10-digit phone number");
  if (street.length < 5) throw new ApiError(400, "Please enter the full address");
  const area = await findServiceablePincode(body.pincode);
  if (!area) throw new ApiError(400, "Sorry, we don't deliver to this pincode yet");

  const deliveries = FREQUENCIES[body.frequency].perMonth * months;
  const discountPercent = discountFor(settings, months);
  const amount = Math.round(Number(plan.price) * deliveries * (1 - discountPercent / 100));
  if (amount < 1) throw new ApiError(400, "This plan has no price yet");
  if (Number(body.amount) !== amount) throw new ApiError(409, "The price has changed. Please refresh the page and check it again.");
  return {
    planId: plan.id, planName: plan.name, price: plan.price, place: body.place, frequency: body.frequency, months, deliveries, weekday,
    timeLabel: body.time, startDate: firstDates(settings.startDays)[weekday],
    name, phone, street, city: area.city || "", pincode: area.code, notes: text(body.notes, 500) || null, discountPercent, amount,
  };
}

/** Saves the unpaid subscription and opens a Razorpay order for it */
export async function startSubscription(user, body) {
  const data = await readSubscription(body);
  const { razorpayInstance, paymentSettings } = await getPaymentGatewayConfig(null, "RAZORPAY");
  const number = `SUB-${istDate().slice(2).replace(/-/g, "")}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  let order;
  try {
    order = await razorpayInstance.orders.create({ amount: data.amount * 100, currency: "INR", receipt: number, notes: { subscription: number } });
  } catch (error) {
    console.error("Subscription payment could not start:", error?.error?.description || error?.message);
    throw new ApiError(502, "The payment could not be started. Please try again in a moment.");
  }
  await prisma.subscription.create({ data: { ...data, number, userId: user.id, razorpayOrderId: order.id } });
  return { orderId: order.id, amount: order.amount, currency: order.currency, key: paymentSettings.razorpayKeyId, number };
}

export const datesOf = ({ startDate, frequency, deliveries }) =>
  Array.from({ length: deliveries }, (_, i) => addDays(startDate, i * FREQUENCIES[frequency].days));

/** Turns a paid subscription on, once, and plans its deliveries */
async function activate(id, paymentId) {
  const done = await prisma.$transaction(async (tx) => {
    const { count } = await tx.subscription.updateMany({
      where: { id, status: "PENDING" },
      data: { status: "ACTIVE", razorpayPaymentId: paymentId, paidAt: new Date() },
    });
    if (!count) return false;
    let row = await tx.subscription.findUnique({ where: { id } });
    // A payment confirmed late can have its first day behind it
    const tomorrow = istDate(new Date(), 1);
    if (row.startDate < tomorrow) {
      const startDate = addDays(tomorrow, (row.weekday - weekdayOf(tomorrow) + 7) % 7);
      row = await tx.subscription.update({ where: { id }, data: { startDate } });
    }
    await tx.subscriptionVisit.createMany({ data: datesOf(row).map((date) => ({ subscriptionId: id, date })) });
    return true;
  });
  if (done) await sendStarted(id);
}

/** Called by the store after paying. Safe to call twice. */
export async function confirmSubscription(user, body) {
  const [orderId, paymentId, signature] = [body.razorpay_order_id, body.razorpay_payment_id, body.razorpay_signature].map((v) => String(v || ""));
  const row = await prisma.subscription.findFirst({ where: { razorpayOrderId: orderId, userId: user.id } });
  if (!row) throw new ApiError(404, "Payment not found");
  const { paymentSettings } = await getPaymentGatewayConfig(null, "RAZORPAY");
  const expected = crypto.createHmac("sha256", paymentSettings.razorpayKeySecret).update(`${orderId}|${paymentId}`).digest("hex");
  if (!paymentId || !/^[0-9a-f]{64}$/.test(signature) || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))) {
    throw new ApiError(400, "The payment could not be confirmed. If money was taken, please contact us.");
  }
  await activate(row.id, paymentId);
  return prisma.subscription.findUnique({ where: { id: row.id }, select: { number: true, startDate: true, status: true } });
}

/** Someone who paid but closed the page before it could tell us: ask Razorpay */
export async function recoverPayments(minAgeMs = 5 * 60 * 1000) {
  const waiting = await prisma.subscription.findMany({
    where: { status: "PENDING", createdAt: { gte: new Date(Date.now() - 3 * 86400000), lte: new Date(Date.now() - minAgeMs) } },
    select: { id: true, razorpayOrderId: true },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  for (const row of waiting) {
    try {
      const { razorpayInstance } = await getPaymentGatewayConfig(null, "RAZORPAY");
      const payments = await razorpayInstance.orders.fetchPayments(row.razorpayOrderId);
      const paid = payments.items.find((p) => p.status === "captured");
      if (paid) await activate(row.id, paid.id);
    } catch (error) {
      console.error(`Subscription payment check ${row.id}:`, error?.error?.description || error?.message);
    }
  }
}

let timer = null;
export function startSubscriptionWorker(everyMs = Number(process.env.REVIEW_CHECK_MS) || 10 * 60 * 1000) {
  if (timer) return;
  const minAge = Number(process.env.REVIEW_CHECK_MS) || undefined;
  timer = setInterval(() => recoverPayments(minAge).catch((e) => console.error("Subscription check:", e.message)), everyMs);
  timer.unref?.();
}

/* -------------------- EMAILS -------------------- */

const siteUrl = () => String(process.env.FRONTEND_URL || getStoreConfig().websiteUrl).replace(/\/+$/, "");
const detailRows = (s) => [
  ["Subscription", s.number],
  ["Flowers", `${s.planName}, ${FREQUENCIES[s.frequency].label.toLowerCase()}`],
  ["Deliveries", `${s.deliveries}, on ${WEEKDAYS[s.weekday]}s, ${s.timeLabel}`],
  ["Address", [s.name, s.street, s.city, s.pincode].filter(Boolean).join(", ")],
  ["Phone", s.phone],
];

async function tell(s, { title, accent, intro, rows, note }) {
  await notifyCustomer({
    event: "SUBSCRIPTION",
    email: s.user.email,
    vars: { name: (s.user.name || s.name).split(" ")[0], subscription_number: s.number },
    subject: `${title} (${s.number})`,
    html: getSubscriptionTemplate({
      title, accent, intro, rows, note,
      greeting: `Dear ${(s.user.name || s.name).split(" ")[0]},`,
      link: { url: `${siteUrl()}/account/subscriptions`, text: "See my subscription" },
    }),
  });
}

const withUser = { user: { select: { name: true, email: true } } };

async function sendStarted(id) {
  try {
    const s = await prisma.subscription.findUnique({ where: { id }, include: withUser });
    const paid = ["Paid", `${rupees(s.amount)} for ${s.deliveries} ${s.deliveries === 1 ? "delivery" : "deliveries"}`];
    const first = ["First delivery", showDate(s.startDate)];
    await tell(s, {
      title: "Your flower subscription is on", accent: "Thank You",
      intro: "We have received your payment. This is what you ordered:",
      rows: [...detailRows(s), first, paid],
      note: "To move a delivery, please contact us at least 2 days before it.",
    });
    const shop = process.env.ADMIN_EMAIL || process.env.SMTP_USER || process.env.STORE_EMAIL;
    if (shop) {
      await notifyCustomer({
        event: "New subscription (to you)",
        email: shop,
        subject: `New flower subscription: ${s.planName}, ${s.name} (${s.number})`,
        html: getSubscriptionTemplate({
          title: "New flower subscription", accent: PLACES[s.place], greeting: "Hello,", intro: `${s.user.name || s.name} has paid for a flower subscription.`,
          rows: [...detailRows(s), ["Email", s.user.email], ["Notes", s.notes], first, paid],
          note: "You find it in the admin under Orders > Subscriptions.",
        }),
      });
    }
  } catch (error) {
    console.error(`Subscription email ${id}:`, error.message);
  }
}

/* -------------------- ADMIN -------------------- */

const getVisit = async (id) => {
  const visit = await prisma.subscriptionVisit.findUnique({ where: { id }, include: { subscription: { include: withUser } } });
  if (!visit) throw new ApiError(404, "Delivery not found");
  if (!["ACTIVE", "COMPLETED"].includes(visit.subscription.status)) throw new ApiError(400, "This subscription is cancelled");
  return visit;
};

/** Marks a delivery as done, or back to planned. The subscription ends by itself with its last delivery. */
export async function setDelivered(id, delivered) {
  const visit = await getVisit(id);
  await prisma.$transaction(async (tx) => {
    await tx.subscriptionVisit.update({ where: { id }, data: { status: delivered ? "DELIVERED" : "PLANNED", deliveredAt: delivered ? new Date() : null } });
    const left = await tx.subscriptionVisit.count({ where: { subscriptionId: visit.subscriptionId, status: "PLANNED" } });
    await tx.subscription.update({ where: { id: visit.subscriptionId }, data: { status: left ? "ACTIVE" : "COMPLETED" } });
  });
}

export async function moveVisit(id, date) {
  const visit = await getVisit(id);
  if (visit.status !== "PLANNED") throw new ApiError(400, "This delivery is already done");
  if (date < istDate()) throw new ApiError(400, "Choose today or a later date");
  if (date === visit.date) return;
  if (await prisma.subscriptionVisit.count({ where: { subscriptionId: visit.subscriptionId, date, id: { not: id } } })) throw new ApiError(400, "This subscription already has a delivery on that day");
  await prisma.subscriptionVisit.update({ where: { id }, data: { date } });
  await tell(visit.subscription, {
    title: "Your flower delivery has moved", accent: "New Date", intro: "We have changed the date of one delivery of your subscription.",
    rows: [["Subscription", visit.subscription.number], ["Old date", showDate(visit.date)], ["New date", showDate(date)], ["Time", visit.subscription.timeLabel]],
    note: "If this day does not suit you, please contact us.",
  });
}

/** What the deliveries still to come cost, at the price that was paid */
export const unusedAmount = (s) =>
  Math.round((Number(s.amount) / s.deliveries) * s.visits.filter((v) => v.status !== "DELIVERED").length);

export async function cancelSubscription(id, note) {
  const s = await prisma.subscription.findUnique({ where: { id }, include: { ...withUser, visits: true } });
  if (!s) throw new ApiError(404, "Subscription not found");
  const { count } = await prisma.subscription.updateMany({ where: { id, status: "ACTIVE" }, data: { status: "CANCELLED", cancelledAt: new Date(), cancelNote: text(note, 500) || null } });
  if (!count) throw new ApiError(400, "Only an active subscription can be cancelled");
  await prisma.subscriptionVisit.updateMany({ where: { subscriptionId: id, status: "PLANNED" }, data: { status: "CANCELLED" } });
  await tell(s, {
    title: "Your flower subscription is cancelled", accent: "Cancelled", intro: "There will be no more deliveries for this subscription.",
    rows: detailRows(s).slice(0, 2), note: "If you are owed a refund, we will be in touch about it.",
  });
}
