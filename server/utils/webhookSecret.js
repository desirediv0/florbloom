import crypto from "crypto";

export const newWebhookSecret = () => crypto.randomBytes(24).toString("hex");

/** Compares two secrets without leaking how much of them matched. */
export function secretMatches(given, expected) {
  const a = Buffer.from(String(given || ""));
  const b = Buffer.from(String(expected || ""));
  return b.length > 0 && a.length === b.length && crypto.timingSafeEqual(a, b);
}
