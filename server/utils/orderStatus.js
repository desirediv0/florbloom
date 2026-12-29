/**
 * The steps an order goes through, moved by hand in the admin, and the email for each step.
 * PENDING (cash) and PAID (online) are both "order placed": the shop has not confirmed it yet.
 */
import { prisma } from "../config/db.js";
import { notifyCustomer } from "./notify.js";
import { describeDelivery } from "./delivery.js";
import { getProductsToReview, scheduleReviewRequest } from "./reviewRequest.js";
import { fillText, getReviewEmail } from "./reviewEmail.js";
import { getOrderStatusTemplate } from "../email/temp/EmailTemplate.js";

const STEP = { PENDING: 0, PAID: 0, CONFIRMED: 1, PROCESSING: 2, SHIPPED: 3, DELIVERED: 4 };

const TRANSITIONS = {
  PENDING: ["CONFIRMED", "PROCESSING", "CANCELLED"],
  PAID: ["CONFIRMED", "PROCESSING", "SHIPPED", "CANCELLED", "REFUNDED"],
  CONFIRMED: ["PROCESSING", "SHIPPED", "CANCELLED"],
  // Each step can go one back, to correct a wrong click
  PROCESSING: ["CONFIRMED", "SHIPPED", "CANCELLED"],
  SHIPPED: ["PROCESSING", "DELIVERED", "CANCELLED"],
  DELIVERED: ["SHIPPED", "REFUNDED"],
  CANCELLED: ["CONFIRMED", "PROCESSING", "PAID", "PENDING", "REFUNDED"],
  REFUNDED: [],
};

export const canMoveTo = (from, to) => TRANSITIONS[from]?.includes(to) ?? false;

/** Emails go out when an order moves forward (or is reopened), not when a wrong click is corrected. */
const movesForward = (from, to) => STEP[to] > 0 && (from === "CANCELLED" || STEP[to] > STEP[from]);

const EMAILS = {
  CONFIRMED: { event: "ORDER_ACCEPTED", title: "Your order is confirmed", text: () => "We have confirmed your order. We will email you when we start preparing it." },
  PROCESSING: { event: "ORDER_PREPARING", title: "We are preparing your order", text: () => "Our team has started preparing your order." },
  SHIPPED: { event: "ORDER_OUT_FOR_DELIVERY", title: "Your order is out for delivery", text: (gift) => (gift ? "Your gift is on its way to the receiver." : "Your order is on its way to you.") },
  DELIVERED: { event: "ORDER_DELIVERED", title: "Your order has been delivered", text: (gift) => (gift ? "Your gift has been delivered. Thank you for choosing us." : "Your order has been delivered. We hope you love it.") },
};

/**
 * Tells the customer about a new step. Never throws.
 * Returns "sent", "failed", or "off" when no email was due.
 */
export async function sendOrderStatusEmail(orderId, from, to) {
  const step = EMAILS[to];
  if (!step || !movesForward(from, to)) return "off";
  try {
    const review = await getReviewEmail();
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { user: { select: { id: true, name: true, email: true } }, shippingAddress: true, items: { select: { productId: true } } },
    });
    // A courier booking already sends its own "shipped" email with the tracking number
    if (!order?.user?.email || (to === "SHIPPED" && (order.shiprocketOrderId || order.delhiveryWaybill || order.extCourierWaybill))) return "off";

    // Unless the admin chose another time, the delivered email carries the review links, so the customer gets one email instead of two
    const products = to === "DELIVERED" && review.timing === "DELIVERED" && !order.reviewRequestSentAt ? await getProductsToReview(order) : [];
    if (to === "DELIVERED" && review.timing === "LATER") await scheduleReviewRequest(orderId);
    const name = order.user.name || "Customer";
    const result = await notifyCustomer({
      event: step.event,
      vars: { name, order_number: order.orderNumber },
      email: order.user.email,
      subject: `${step.title} - #${order.orderNumber}`,
      html: getOrderStatusTemplate({
        title: step.title,
        text: step.text(order.orderFor === "GIFT"),
        step: STEP[to],
        userName: name,
        order,
        delivery: describeDelivery(order),
        cashDue: order.paymentMethod === "CASH" && to === "SHIPPED" ? Number(order.total) : null,
        products,
        reviewMessage: fillText(review.message, { name: name.split(" ")[0], order_number: order.orderNumber }),
      }),
    });
    if (result.email && products.length) {
      await prisma.order.update({ where: { id: orderId }, data: { reviewRequestSentAt: new Date() } });
    }
    return result.email === undefined ? "off" : result.email ? "sent" : "failed";
  } catch (error) {
    console.error(`Status email failed for order ${orderId}:`, error.message);
    return "failed";
  }
}
