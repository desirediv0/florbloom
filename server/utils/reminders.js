import { prisma } from "../config/db.js";
import { ApiError } from "./ApiError.js";
import { isRealEmail, notifyCustomer } from "./notify.js";
import { getStoreConfig } from "./storeConfig.js";
import { getReminderTemplate } from "../email/temp/EmailTemplate.js";

/** Birthdays and anniversaries customers save in My Account > My Reminders. One email a year for each. */
const TYPES = { BIRTHDAY: { word: "birthday", shop: "birthday" }, ANNIVERSARY: { word: "anniversary", shop: "anniversary" } };
export const DAYS_BEFORE = [1, 3, 7, 14]; // The same list is in client/src/app/account/reminders/page.js
const MAX_PER_CUSTOMER = 50;
const SEND_HOURS = [9, 21]; // India time: no emails at night
const DAY = 24 * 60 * 60 * 1000;

/** Days are handled as midnight UTC of the date in India */
export const indiaDay = (now = new Date()) => {
  const d = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
};
const isLeap = (year) => new Date(Date.UTC(year, 1, 29)).getUTCMonth() === 1;

/** The next time this day comes, today included. 29 February is kept on the 28th in other years. */
export function nextDate({ day, month }, today = indiaDay()) {
  for (let year = today.getUTCFullYear(); ; year++) {
    const date = new Date(Date.UTC(year, month - 1, day === 29 && month === 2 && !isLeap(year) ? 28 : day));
    if (date >= today) return date;
  }
}
const iso = (date) => date.toISOString().slice(0, 10);
const daysUntil = (date, today) => Math.round((date - today) / DAY);

function read(body) {
  const name = String(body.name ?? "").replace(/\s+/g, " ").trim();
  const [day, month, daysBefore] = [body.day, body.month, body.daysBefore].map(Number);
  if (!name) throw new ApiError(400, "Please enter whose day it is");
  if (name.length > 60) throw new ApiError(400, "The name can have up to 60 characters");
  if (!Object.hasOwn(TYPES, body.type)) throw new ApiError(400, "Choose birthday or anniversary");
  // 2024 is a leap year, so 29 February is accepted
  const date = new Date(Date.UTC(2024, month - 1, day));
  if (!Number.isInteger(day) || !Number.isInteger(month) || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) throw new ApiError(400, "Please choose a valid date");
  if (!DAYS_BEFORE.includes(daysBefore)) throw new ApiError(400, "Choose when to email you");
  return { name, type: body.type, day, month, daysBefore };
}

function show(r, today = indiaDay()) {
  const date = nextDate(r, today);
  return {
    id: r.id, name: r.name, type: r.type, day: r.day, month: r.month, daysBefore: r.daysBefore,
    nextDate: iso(date), daysLeft: daysUntil(date, today), emailed: r.sentFor === iso(date),
  };
}

/** Someone who saves a date on the day itself does not need an email about it */
const skipToday = (data) => {
  const today = indiaDay();
  const date = nextDate(data, today);
  return daysUntil(date, today) === 0 ? { sentFor: iso(date) } : {};
};

export async function listReminders(user) {
  const rows = await prisma.reminder.findMany({ where: { userId: user.id } });
  return {
    reminders: rows.map((r) => show(r)).sort((a, b) => a.daysLeft - b.daysLeft || a.name.localeCompare(b.name)),
    hasEmail: isRealEmail(user.email),
  };
}

export async function addReminder(userId, body) {
  const data = read(body);
  if ((await prisma.reminder.count({ where: { userId } })) >= MAX_PER_CUSTOMER) throw new ApiError(400, `You can save up to ${MAX_PER_CUSTOMER} dates`);
  return show(await prisma.reminder.create({ data: { userId, ...data, ...skipToday(data) } }));
}

export async function changeReminder(userId, id, body) {
  const data = read(body);
  if (!(await prisma.reminder.findFirst({ where: { id, userId }, select: { id: true } }))) throw new ApiError(404, "Reminder not found");
  return show(await prisma.reminder.update({ where: { id }, data: { ...data, ...skipToday(data) } }));
}

export async function deleteReminder(userId, id) {
  const { count } = await prisma.reminder.deleteMany({ where: { id, userId } });
  if (!count) throw new ApiError(404, "Reminder not found");
}

async function send(r, date, left) {
  const store = getStoreConfig();
  const base = String(process.env.FRONTEND_URL || store.websiteUrl).replace(/\/+$/, "");
  const { word, shop } = TYPES[r.type];
  const occasion = `${r.name}'s ${word}`;
  const when = left === 0 ? "today" : left === 1 ? "tomorrow" : `in ${left} days`;
  const day = date.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  const category = await prisma.subCategory.findFirst({ where: { slug: shop, isActive: true }, select: { slug: true } });
  const userName = (r.user.name || "").split(" ")[0] || "there";
  await notifyCustomer({
    event: "OCCASION_REMINDER",
    email: r.user.email,
    vars: { name: userName, occasion, date: day },
    subject: `${occasion} is ${when}`,
    html: getReminderTemplate({ userName, occasion, date: day, when, shopUrl: base + (category ? `/subcategory/${category.slug}` : "/products"), manageUrl: `${base}/account/reminders` }, store),
  });
}

/** Sends every reminder that is due. A day the server was off is made up for, until the date has passed. */
export async function sendDueReminders(now = new Date()) {
  const hour = new Date(now.getTime() + 5.5 * 60 * 60 * 1000).getUTCHours();
  if (hour < SEND_HOURS[0] || hour >= SEND_HOURS[1]) return 0;
  const today = indiaDay(now);
  const days = Array.from({ length: Math.max(...DAYS_BEFORE) + 1 }, (_, i) => new Date(today.getTime() + i * DAY));
  const dates = days.map((d) => ({ day: d.getUTCDate(), month: d.getUTCMonth() + 1 }));
  if (dates.some((d) => d.day === 28 && d.month === 2)) dates.push({ day: 29, month: 2 });
  const rows = await prisma.reminder.findMany({
    where: { OR: dates, user: { isActive: true } },
    include: { user: { select: { name: true, email: true } } },
  });
  let sent = 0;
  for (const r of rows) {
    const date = nextDate(r, today);
    const left = daysUntil(date, today);
    if (left > r.daysBefore || r.sentFor === iso(date)) continue;
    // Claimed first, so two servers never send the same one. A failed email is retried by notify.js.
    const claim = await prisma.reminder.updateMany({ where: { id: r.id, sentFor: r.sentFor }, data: { sentFor: iso(date) } });
    if (!claim.count) continue;
    try {
      await send(r, date, left);
      sent++;
    } catch (error) {
      console.error(`Reminder ${r.id}:`, error.message);
      await prisma.reminder.updateMany({ where: { id: r.id }, data: { sentFor: r.sentFor } }).catch(() => {});
    }
  }
  return sent;
}

let timer = null;
export function startReminderWorker(everyMs = Number(process.env.REVIEW_CHECK_MS) || 10 * 60 * 1000) {
  if (timer) return;
  timer = setInterval(() => sendDueReminders().catch((e) => console.error("Reminder error:", e.message)), everyMs);
  timer.unref?.();
}
