import { prisma } from "../config/db.js";
import { getNotificationSetting, clearNotificationCache } from "./notify.js";
import { ApiError } from "./ApiError.js";

/** When the review email goes out by itself. The button on the order page always works. */
export const REVIEW_TIMINGS = ["DELIVERED", "LATER", "MANUAL"];

export const REVIEW_DEFAULTS = {
  subject: "How was your order #{order_number}?",
  message: "We hope you love it! Your review helps us and other customers. It takes less than a minute.",
};

export async function getReviewEmail() {
  const row = await getNotificationSetting();
  return {
    timing: row.reviewTiming,
    delayDays: row.reviewDelayDays,
    subject: row.reviewSubject || REVIEW_DEFAULTS.subject,
    message: row.reviewMessage || REVIEW_DEFAULTS.message,
  };
}

export async function saveReviewEmail(body) {
  const delayDays = Number(body.delayDays);
  const subject = String(body.subject ?? "").replace(/\s+/g, " ").trim();
  const message = String(body.message ?? "").trim();
  if (!REVIEW_TIMINGS.includes(body.timing)) throw new ApiError(400, "Choose when the review email goes out");
  if (!Number.isInteger(delayDays) || delayDays < 1 || delayDays > 60) throw new ApiError(400, "Days after delivery must be between 1 and 60");
  if (subject.length > 150) throw new ApiError(400, "The subject can have up to 150 characters");
  if (message.length > 1000) throw new ApiError(400, "The message can have up to 1000 characters");
  await getNotificationSetting(); // makes sure the row exists
  await prisma.notificationSetting.update({
    where: { id: "default" },
    // The standard text is not stored, so an emptied box goes back to it
    data: {
      reviewTiming: body.timing,
      reviewDelayDays: delayDays,
      reviewSubject: subject && subject !== REVIEW_DEFAULTS.subject ? subject : null,
      reviewMessage: message && message !== REVIEW_DEFAULTS.message ? message : null,
    },
  });
  clearNotificationCache();
  return getReviewEmail();
}

/** Fills {name} and {order_number} */
export const fillText = (text, vars) => text.replace(/\{(name|order_number)\}/g, (_, key) => vars[key] ?? "");
