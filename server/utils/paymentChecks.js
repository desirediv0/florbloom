/**
 * When to ask Razorpay about a payment that has no order yet, counted from the start of the checkout.
 * After the last one we stop asking.
 */
const MINUTE = 60 * 1000;
const FIRST = Number(process.env.REVIEW_CHECK_MS) || 5 * MINUTE; // shorter in tests
const DELAYS = [FIRST, 15 * MINUTE, 60 * MINUTE, 24 * 60 * MINUTE];

export const firstCheck = () => new Date(Date.now() + DELAYS[0]);

/** What to save after check number `done`, or null dates when that was the last one */
export const afterCheck = (createdAt, done) => ({
  checks: done,
  nextCheckAt: DELAYS[done] ? new Date(createdAt.getTime() + DELAYS[done]) : null,
});
