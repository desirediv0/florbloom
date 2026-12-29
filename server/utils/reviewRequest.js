import { prisma } from "../config/db.js";
import { notifyCustomer } from "./notify.js";
import sendEmail from "./sendEmail.js";
import { getStoreConfig } from "./storeConfig.js";
import { getFileUrl } from "./deleteFromS3.js";
import { getReviewRequestTemplate } from "../email/temp/EmailTemplate.js";
import { fillText, getReviewEmail } from "./reviewEmail.js";

/** Products of an order the customer has not reviewed yet. `order` needs `user.id` and `items[].productId`. */
export async function getProductsToReview(order) {
  const productIds = [...new Set(order.items.map((i) => i.productId).filter(Boolean))];
  const alreadyReviewed = await prisma.review.findMany({
    where: { userId: order.user.id, productId: { in: productIds } },
    select: { productId: true },
  });
  const reviewedSet = new Set(alreadyReviewed.map((r) => r.productId));
  const toReview = productIds.filter((id) => !reviewedSet.has(id));

  const products = await prisma.product.findMany({
    where: { id: { in: toReview }, visibility: { not: "ADDON" } },
    select: {
      name: true,
      slug: true,
      images: { orderBy: { order: "asc" }, take: 3, select: { url: true, isPrimary: true } },
    },
  });
  return products.map((p) => {
    const img = p.images.find((i) => i.isPrimary) || p.images[0];
    return { name: p.name, slug: p.slug, image: img ? getFileUrl(img.url) : null };
  });
}

/**
 * Email a customer links to review the products of a delivered order.
 *
 * Idempotent: the first caller atomically claims `reviewRequestSentAt`, so the
 * several code paths that can mark an order delivered (admin, Shiprocket,
 * Delhivery, tracking) never cause more than one email. Products the customer
 * has already reviewed are left out. `force` re-sends on admin request.
 *
 * Returns { sent: boolean, reason?: string }. Never throws.
 */
export async function sendReviewRequestForOrder(orderId, { force = false } = {}) {
  let claimed = false;
  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        user: { select: { id: true, name: true, email: true } },
        items: { select: { productId: true } },
      },
    });
    if (!order) return { sent: false, reason: "Order not found" };
    if (order.status !== "DELIVERED") return { sent: false, reason: "Order is not delivered" };
    if (!order.user?.email) return { sent: false, reason: "Customer has no email" };
    if (order.reviewRequestSentAt && !force) return { sent: false, reason: "Already sent" };

    // Claim (skipped on a forced re-send)
    if (!force) {
      const claim = await prisma.order.updateMany({
        where: { id: orderId, reviewRequestSentAt: null },
        data: { reviewRequestSentAt: new Date() },
      });
      if (claim.count === 0) return { sent: false, reason: "Already sent" };
      claimed = true;
    }

    const emailProducts = await getProductsToReview(order);
    if (emailProducts.length === 0) return { sent: false, reason: "All products already reviewed" };

    const store = getStoreConfig();
    const vars = { name: (order.user.name || "").split(" ")[0] || "there", order_number: order.orderNumber };
    const text = await getReviewEmail();
    const result = await notifyCustomer({ event: "REVIEW_REQUEST", vars,
      email: order.user.email,
      subject: fillText(text.subject, vars),
      html: getReviewRequestTemplate(
        {
          userName: (order.user.name || "").split(" ")[0] || "there",
          orderNumber: order.orderNumber,
          products: emailProducts,
          message: fillText(text.message, vars),
        },
        store
      ),
    });

    if (force && !result.email && !result.sms) {
      return { sent: false, reason: result.email === undefined ? "The review email is switched off, or the customer has no email" : "The email could not be sent" };
    }
    if (force) {
      await prisma.order.update({ where: { id: orderId }, data: { reviewRequestSentAt: new Date() } });
    }
    return { sent: true };
  } catch (error) {
    console.error(`Review request email failed for order ${orderId}:`, error.message);
    // Release the claim so the next delivered-trigger (or a manual send) can retry
    if (claimed) {
      await prisma.order
        .update({ where: { id: orderId }, data: { reviewRequestSentAt: null } })
        .catch(() => {});
    }
    return { sent: false, reason: error.message };
  }
}

/** Call when an order is delivered and the review links were not in the delivered email. Never throws. */
export async function queueReviewRequest(orderId) {
  try {
    const { timing } = await getReviewEmail();
    if (timing === "DELIVERED") await sendReviewRequestForOrder(orderId);
    if (timing === "LATER") await scheduleReviewRequest(orderId);
  } catch (error) {
    console.error(`Review request for order ${orderId}:`, error.message);
  }
}

/** Plans the review email for some days after today. An order that already has a date keeps it. */
export async function scheduleReviewRequest(orderId) {
  const { delayDays } = await getReviewEmail();
  await prisma.order.updateMany({
    where: { id: orderId, reviewRequestSentAt: null, reviewRequestDueAt: null },
    data: { reviewRequestDueAt: new Date(Date.now() + delayDays * 24 * 60 * 60 * 1000) },
  });
}

/** Sends the planned review emails whose day has come */
export async function sendDueReviewRequests() {
  if ((await getReviewEmail()).timing !== "LATER") return;
  const due = await prisma.order.findMany({
    where: { status: "DELIVERED", reviewRequestSentAt: null, reviewRequestDueAt: { lte: new Date() } },
    select: { id: true },
    take: 50,
  });
  for (const { id } of due) await sendReviewRequestForOrder(id);
}

let timer = null;
export function startReviewRequestWorker(everyMs = Number(process.env.REVIEW_CHECK_MS) || 10 * 60 * 1000) {
  if (timer) return;
  timer = setInterval(() => sendDueReviewRequests().catch((e) => console.error("Review email error:", e.message)), everyMs);
  timer.unref?.();
}
