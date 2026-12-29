/**
 * Who an order is for. "SELF": the buyer receives it. "GIFT": it goes to someone else,
 * so the order keeps the sender's details next to the receiver's delivery address.
 * Gifts are paid online only. Cash on Delivery is refused, because the receiver must never be asked to pay.
 */
import { prisma } from "../config/db.js";
import { ApiError } from "./ApiError.js";

export const GIFT_MESSAGE_MAX = 250;
export const ORDER_NOTE_MAX = 300;

const text = (value, max, label) => {
  const clean = String(value ?? "").trim();
  if (clean.length > max) throw new ApiError(400, `${label} can be up to ${max} characters`);
  return clean || null;
};

/** "9876543210" from "+91 98765 43210". Null when it is not an Indian mobile number. */
export const indianMobile = (value) => {
  const digits = String(value ?? "").replace(/\D/g, "").replace(/^(0|91)(?=\d{10}$)/, "");
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
};

/** The buyer may live abroad, so other countries' numbers are accepted for the sender. */
const senderMobile = (value) => {
  const digits = String(value ?? "").replace(/\D/g, "");
  return indianMobile(value) || (/^\s*\+/.test(String(value ?? "")) && digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null);
};

/** Checks what checkout sent and returns the fields for the Order row. */
export async function readOrderFor({ body, userId, address, cash = false }) {
  if (cash && (body.orderFor === "GIFT" || address?.isRecipient)) {
    throw new ApiError(400, "Cash on Delivery is not available for gifts. Please pay online.");
  }
  const notes = text(body.notes, ORDER_NOTE_MAX, "The order note");
  // The free greeting card: any order with a message gets one
  const giftMessage = text(body.giftMessage, GIFT_MESSAGE_MAX, "The card message");
  if (body.orderFor !== "GIFT") return { orderFor: "SELF", giftMessage, notes };

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { name: true, email: true, phone: true } });
  const senderName = text(body.senderName || user?.name, 80, "Your name");
  const senderPhone = senderMobile(body.senderPhone || user?.phone);
  if (!senderName) throw new ApiError(400, "Please enter your name");
  if (!senderPhone) throw new ApiError(400, "Please enter your mobile number: 10 digits, or with + and the country code");
  if (!address?.name || !indianMobile(address.phone)) {
    throw new ApiError(400, "Please add the receiver's name and mobile number");
  }
  return {
    orderFor: "GIFT",
    senderName,
    senderPhone,
    senderEmail: user?.email || null,
    hideSender: body.hideSender === true,
    giftMessage,
    notes,
  };
}
