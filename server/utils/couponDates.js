import { ApiError } from "./ApiError.js";

// The admin picks plain dates, saved as midnight UTC. They are read as whole
// days in the store's timezone (India by default), and the end date is included.
const OFFSET_MS = Number(process.env.STORE_UTC_OFFSET_MINUTES ?? 330) * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const localMidnight = (date) => {
  const time = new Date(date).getTime();
  return time % DAY_MS === 0 ? time - OFFSET_MS : null; // null: an exact time was saved
};

/** Throws if the coupon has not started yet or has expired. */
export function assertCouponDates(coupon, now = new Date()) {
  if (coupon.startDate) {
    const start = localMidnight(coupon.startDate) ?? new Date(coupon.startDate).getTime();
    if (now.getTime() < start) throw new ApiError(400, "This coupon is not active yet");
  }
  if (coupon.endDate) {
    const midnight = localMidnight(coupon.endDate);
    const end = midnight === null ? new Date(coupon.endDate).getTime() : midnight + DAY_MS;
    if (now.getTime() >= end) throw new ApiError(400, "This coupon has expired");
  }
}
