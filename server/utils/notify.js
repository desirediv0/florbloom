/**
 * Customer notifications: each message can go by email, SMS (MSG91) or both, as the admin chooses
 * in Notification Settings. Nothing here is hardcoded: keys, sender, templates and channels all
 * come from the NotificationSetting row.
 */
import { prisma } from "../config/db.js";
import { encrypt, decrypt } from "./encryption.js";
import sendEmail from "./sendEmail.js";

// What can be sent. `vars` are the placeholders an SMS template may use (##name## style on MSG91).
export const EVENTS = {
  ORDER_CONFIRMED: {
    label: "Order placed",
    description: "Sent right after an order is placed (online payment or cash on delivery).",
    vars: ["name", "order_number", "amount"],
    sample: "Hi ##name##, your order ##order_number## of Rs ##amount## has been received. Thank you for shopping with us.",
  },
  ORDER_ACCEPTED: {
    label: "Order confirmed",
    description: "Sent when you mark the order Confirmed.",
    vars: ["name", "order_number"],
    sample: "Hi ##name##, your order ##order_number## is confirmed.",
  },
  ORDER_PREPARING: {
    label: "Order being prepared",
    description: "Sent when you mark the order Preparing.",
    vars: ["name", "order_number"],
    sample: "Hi ##name##, your order ##order_number## is being prepared.",
  },
  ORDER_OUT_FOR_DELIVERY: {
    label: "Out for delivery",
    description: "Sent when you mark the order Out for Delivery.",
    vars: ["name", "order_number"],
    sample: "Hi ##name##, your order ##order_number## is out for delivery.",
  },
  ORDER_DELIVERED: {
    label: "Order delivered",
    description: "Sent when you mark the order Delivered. It also has the review links, unless you chose another time for them on the Reviews page.",
    vars: ["name", "order_number"],
    sample: "Hi ##name##, your order ##order_number## has been delivered. Thank you for shopping with us.",
  },
  ORDER_SHIPPED: {
    label: "Shipped by courier",
    description: "Only used with a courier company: sent with the tracking number.",
    vars: ["name", "order_number", "courier", "tracking_number"],
    sample: "Hi ##name##, your order ##order_number## has been shipped via ##courier##. Tracking no: ##tracking_number##.",
  },
  ORDER_CANCELLED: {
    label: "Order cancelled",
    description: "Sent when an order is cancelled (by you or by the customer).",
    vars: ["name", "order_number"],
    sample: "Hi ##name##, your order ##order_number## has been cancelled. Any payment made will be refunded.",
  },
  AUTH_OTP: {
    label: "Sign-in / sign-up code (OTP)",
    description: "The one-time code customers get to verify their account or sign in with their phone number.",
    vars: ["otp"],
    sample: "Your verification code is ##otp##. It is valid for 10 minutes. Do not share it with anyone.",
  },
  REVIEW_REQUEST: {
    label: "Review request",
    description: "Asks the customer for a review after the order is delivered.",
    vars: ["name", "order_number"],
    sample: "Hi ##name##, how was your order ##order_number##? Please share a quick review on our website.",
  },
  SUBSCRIPTION: {
    label: "Flower subscription",
    description: "Sent when a subscription is paid, a delivery is moved, or the subscription is cancelled.",
    vars: ["name", "subscription_number"],
    sample: "Hi ##name##, there is news about your flower subscription ##subscription_number##. Please see My Account on our website.",
  },
  OCCASION_REMINDER: {
    label: "Birthday & anniversary reminder",
    description: "Sent before a date the customer saved under My Reminders in their account.",
    vars: ["name", "occasion", "date"],
    sample: "Hi ##name##, ##occasion## is on ##date##. Order a gift in time on our website.",
  },
};

const DEFAULT_EVENT = { email: true, sms: false, templateId: "" };

// Phone-number accounts have no real email: they get this placeholder, which must never be emailed
export const PLACEHOLDER_EMAIL_DOMAIN = "@phone.invalid";
export const isRealEmail = (email) => !!email && !String(email).toLowerCase().endsWith(PLACEHOLDER_EMAIL_DOMAIN);

let cache = { at: 0, row: null };
export const clearNotificationCache = () => { cache = { at: 0, row: null }; };

export async function getNotificationSetting() {
  if (cache.row && Date.now() - cache.at < 15000) return cache.row;
  const row =
    (await prisma.notificationSetting.findUnique({ where: { id: "default" } })) ||
    (await prisma.notificationSetting.create({ data: { id: "default" } }));
  cache = { at: Date.now(), row };
  return row;
}

/** Channels for one event, merged over the defaults (email on, SMS off = the behaviour before this feature) */
export const eventConfig = (row, event) => ({ ...DEFAULT_EVENT, ...((row.events && row.events[event]) || {}) });

// Failed messages wait this long before each automatic retry (minutes). 1 first try + 3 retries.
export const RETRY_DELAYS_MIN = [2, 10, 30];
export const MAX_ATTEMPTS = RETRY_DELAYS_MIN.length + 1;

const record = (event, channel, recipient, status, error, payload) =>
  prisma.notificationLog
    .create({
      data: {
        event,
        channel,
        recipient: String(recipient || "-").slice(0, 120),
        status,
        error: error ? String(error).slice(0, 300) : null,
        ...(status === "FAILED" && payload ? { payload, nextRetryAt: new Date(Date.now() + RETRY_DELAYS_MIN[0] * 60000) } : {}),
      },
    })
    .catch(() => null);

export const normalizePhone = (phone, countryCode = "91") => {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return null;
  if (digits.length === 10) return `${countryCode}${digits}`;
  if (digits.length === 12 && digits.startsWith(countryCode)) return digits;
  if (digits.length > 10 && digits.length <= 15) return digits;
  return null;
};

/** One SMS through MSG91's Flow API. `vars` keys must match the ##placeholders## in the approved template. */
export async function sendMsg91({ authKey, templateId, mobile, vars = {} }) {
  const res = await fetch("https://control.msg91.com/api/v5/flow/", {
    method: "POST",
    headers: { authkey: authKey, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ template_id: templateId, short_url: "0", recipients: [{ mobiles: mobile, ...vars }] }),
  });
  let json = null;
  try { json = await res.json(); } catch { /* handled below */ }
  if (!res.ok || !json || json.type === "error") {
    throw new Error(json?.message || `MSG91 error (HTTP ${res.status})`);
  }
  return json;
}

const smsVars = (event, vars = {}) => {
  const out = {};
  for (const k of EVENTS[event]?.vars || []) out[k] = String(vars[k] ?? "").slice(0, 60);
  return out;
};

async function findPhone({ phone, email, vars }) {
  if (phone) return phone;
  try {
    if (vars?.order_number) {
      const o = await prisma.order.findUnique({ where: { orderNumber: String(vars.order_number) }, select: { orderFor: true, senderPhone: true, shippingAddress: { select: { phone: true } }, user: { select: { phone: true } } } });
      // The address on a gift belongs to the receiver: messages about the order go to the sender only
      if (o?.orderFor === "GIFT") return o.senderPhone || o.user?.phone || null;
      if (o?.shippingAddress?.phone) return o.shippingAddress.phone;
      if (o?.user?.phone) return o.user.phone;
    }
    if (email) {
      const u = await prisma.user.findUnique({ where: { email }, select: { phone: true } });
      if (u?.phone) return u.phone;
    }
  } catch { /* no phone found */ }
  return null;
}

/**
 * Send a customer message on the channels the admin picked for `event`.
 * Same shape as sendEmail, plus `event` and `vars` (for the SMS). Never throws: a failed channel is
 * written to the notification log, so an SMS problem can never break checkout or an order update.
 */
export async function notifyCustomer({ event, email, subject, html, vars, phone, attachments, headers }) {
  let row;
  try {
    row = await getNotificationSetting();
  } catch (e) {
    row = null;
  }
  const cfg = row ? eventConfig(row, event) : DEFAULT_EVENT;
  const results = {};

  if (cfg.email && email && !isRealEmail(email)) {
    await record(event, "EMAIL", email, "SKIPPED", "Phone-number account has no email");
  } else if (cfg.email && email) {
    try {
      await sendEmail({ email, subject, html, attachments, headers });
      results.email = true;
      await record(event, "EMAIL", email, "SENT");
    } catch (e) {
      results.email = false;
      await record(event, "EMAIL", email, "FAILED", e?.message, event !== "AUTH_OTP" && !attachments?.length ? { email, subject, html } : null);
    }
  }

  if (cfg.sms && row) {
    let to = null;
    try {
      if (!row.msg91Enabled || !row.msg91AuthKey) throw new Error("MSG91 is not switched on");
      if (!cfg.templateId) throw new Error("No MSG91 template ID for this message");
      const found = await findPhone({ phone, email, vars });
      to = normalizePhone(found, row.countryCode || "91");
      if (!to) {
        results.sms = false;
        await record(event, "SMS", found || email || "-", "SKIPPED", "Customer has no valid phone number");
        return results;
      }
      const override = process.env.SMS_OVERRIDE_TO; // testing: send every SMS to one phone
      await sendMsg91({
        authKey: decrypt(row.msg91AuthKey),
        templateId: cfg.templateId,
        mobile: override ? normalizePhone(override, row.countryCode || "91") || to : to,
        vars: smsVars(event, vars),
      });
      results.sms = true;
      await record(event, "SMS", to, "SENT");
    } catch (e) {
      results.sms = false;
      await record(event, "SMS", to || email || "-", "FAILED", e?.message, event !== "AUTH_OTP" && to ? { to, vars: smsVars(event, vars) } : null);
    }
  }
  return results;
}

/** Can SMS actually be sent for this event right now? (used to tell the storefront what to offer) */
export const smsReady = (row, event) => {
  const c = eventConfig(row, event);
  return !!(row.msg91Enabled && row.msg91AuthKey && c.sms && c.templateId);
};

/** Sends one logged message again (used by the automatic retry and the admin Retry button). */
export async function retryNotification(id) {
  const row = await prisma.notificationLog.findUnique({ where: { id } });
  if (!row || row.status !== "FAILED" || !row.payload) return { ok: false, reason: "Nothing to retry" };
  const attempts = row.attempts + 1;
  try {
    if (row.channel === "EMAIL") {
      await sendEmail({ email: row.payload.email, subject: row.payload.subject, html: row.payload.html });
    } else {
      const setting = await getNotificationSetting();
      const cfg = eventConfig(setting, row.event);
      if (!setting.msg91Enabled || !setting.msg91AuthKey) throw new Error("MSG91 is not switched on");
      if (!cfg.templateId) throw new Error("No MSG91 template ID for this message");
      const override = process.env.SMS_OVERRIDE_TO;
      await sendMsg91({
        authKey: decrypt(setting.msg91AuthKey),
        templateId: cfg.templateId,
        mobile: override ? normalizePhone(override, setting.countryCode || "91") || row.payload.to : row.payload.to,
        vars: row.payload.vars || {},
      });
    }
    await prisma.notificationLog.update({ where: { id }, data: { status: "SENT", error: null, payload: null, nextRetryAt: null, attempts } });
    return { ok: true };
  } catch (e) {
    const more = attempts < MAX_ATTEMPTS;
    await prisma.notificationLog.update({
      where: { id },
      data: {
        error: String(e?.message || e).slice(0, 300),
        attempts,
        nextRetryAt: more ? new Date(Date.now() + RETRY_DELAYS_MIN[attempts - 1] * 60000) : null,
        ...(more ? {} : { payload: null }), // given up: stop keeping the message body
      },
    });
    return { ok: false, reason: e?.message };
  }
}

/** One pass: retry every failed message whose time has come. */
export async function runNotificationRetries({ force = false, limit = 20 } = {}) {
  const due = await prisma.notificationLog.findMany({
    where: { status: "FAILED", payload: { not: null }, ...(force ? {} : { nextRetryAt: { lte: new Date() } }) },
    orderBy: { createdAt: "asc" },
    take: limit,
    select: { id: true },
  });
  let sent = 0;
  for (const d of due) {
    if ((await retryNotification(d.id)).ok) sent++;
  }
  return { tried: due.length, sent };
}

let retryTimer = null;
export function startNotificationRetryWorker(everyMs = 60000) {
  if (retryTimer) return;
  retryTimer = setInterval(() => {
    runNotificationRetries().catch((e) => console.error("Notification retry error:", e.message));
  }, everyMs);
  retryTimer.unref?.();
}

export { encrypt };
