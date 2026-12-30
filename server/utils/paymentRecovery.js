import crypto from "crypto";
import { prisma } from "../config/db.js";
import { getPaymentGatewayConfig, paymentVerification } from "../controllers/payment.controller.js";
import { getSubscriptionTemplate } from "../email/temp/EmailTemplate.js";
import { describeDelivery, slotTrouble } from "./delivery.js";
import { decrypt } from "./encryption.js";
import { notifyCustomer } from "./notify.js";
import { afterCheck } from "./paymentChecks.js";
import { activate } from "./subscription.js";

/**
 * Orders for customers who paid, but whose page closed before it could tell us.
 *
 * Two ways lead here: Razorpay's webhook (seconds after the payment) and a timer that asks
 * Razorpay about unfinished checkouts, a few times each (paymentChecks.js). Both ask Razorpay
 * itself if the money was taken, and create the order with the same code as the checkout page.
 * The payment id is unique in the database, so page, webhook and timer can never make two orders.
 *
 * Nothing is refunded here. What can't become an order is emailed to the shop, once.
 */

const EVERY_MS = Number(process.env.REVIEW_CHECK_MS) || 10 * 60 * 1000;
const WEBHOOK_WAIT_MS = Number(process.env.REVIEW_CHECK_MS) || 8000; // the customer's page usually gets there first
const BATCH = 50;
const GIVE_UP_MS = 7 * 24 * 60 * 60 * 1000;

const ORDER = { waiting: "INITIATED", table: () => prisma.paytmTransaction };
const SUBSCRIPTION = { waiting: "PENDING", table: () => prisma.subscription };

/* -------------------- EMAILS TO THE SHOP -------------------- */

const rupees = (value) => `₹${Number(value).toLocaleString("en-IN")}`;

async function tellShop({ subject, intro, rows, note }) {
  const shop = process.env.ADMIN_EMAIL || process.env.SMTP_USER || process.env.STORE_EMAIL;
  if (!shop) return;
  try {
    await notifyCustomer({
      event: "Payment needs attention (to you)",
      email: shop,
      subject,
      html: getSubscriptionTemplate({ title: subject, accent: "Please Check", greeting: "Hello,", intro, rows: rows.filter(([, value]) => value), note }),
    });
  } catch (error) {
    console.error("Payment alert email:", error.message);
  }
}

async function paidRows(row, payment) {
  const { cartSnapshot = [], delivery, shippingAddressId } = row.context || {};
  const [user, address, variants] = await Promise.all([
    prisma.user.findUnique({ where: { id: row.userId }, select: { name: true, email: true, phone: true } }),
    shippingAddressId ? prisma.address.findUnique({ where: { id: shippingAddressId } }) : null,
    prisma.productVariant.findMany({
      where: { id: { in: cartSnapshot.map((item) => item.productVariantId).filter(Boolean) } },
      select: { id: true, sku: true, product: { select: { name: true } } },
    }),
  ]);
  const items = cartSnapshot.map((item) => {
    const variant = variants.find((v) => v.id === item.productVariantId);
    return `${item.quantity} x ${variant ? `${variant.product.name} (${variant.sku})` : item.bundleCampaignId ? "bundle" : "deleted product"}`;
  });
  return [
    ["Amount", rupees(row.amount)],
    ["Razorpay payment", payment.id],
    ["Subscription", row.number],
    ["Customer", [user?.name, user?.email, user?.phone].filter(Boolean).join(", ")],
    ["Products", items.join(", ")],
    ["Deliver to", address && [address.name, address.street, address.city, address.postalCode, address.phone].filter(Boolean).join(", ")],
    ["Delivery", describeDelivery(delivery)],
  ];
}

/** Paid, but we can't make an order of it. Only the first caller gets to send the email. */
async function needsShop(kind, row, payment, error) {
  const isOrder = kind === ORDER;
  const { count } = await kind.table().updateMany({
    where: { id: row.id, status: kind.waiting, ...(!isOrder && { nextCheckAt: { not: null } }) },
    data: { nextCheckAt: null, ...(isOrder && { status: "NEEDS_REVIEW" }) },
  });
  if (!count) return;
  const twice = error.message === "No items in cart";
  await tellShop({
    subject: twice ? "Possible double payment" : `Payment received without ${isOrder ? "an order" : "a subscription"}`,
    intro: twice
      ? "This customer paid, and then placed another order with the same products. They may have paid twice."
      : `This customer has paid, but the website could not create the ${isOrder ? "order" : "subscription"}. Reason: ${error.message}`,
    rows: await paidRows(row, payment),
    note: twice
      ? "Please ask the customer. If it was a mistake, refund this payment in Razorpay. Nothing has been refunded automatically."
      : "Please contact the customer, then create the order in the admin or refund the payment in Razorpay. Nothing has been refunded automatically.",
  });
}

/* -------------------- CREATING THE ORDER -------------------- */

const hasOrder = (paymentId) => prisma.razorpayPayment.findUnique({ where: { razorpayPaymentId: paymentId }, select: { id: true } });

/** Runs the checkout page's own "payment done" step. Razorpay just told us itself that it is paid. */
function createOrder(row, payment, user, keySecret) {
  const razorpay_signature = crypto.createHmac("sha256", keySecret).update(`${row.orderId}|${payment.id}`).digest("hex");
  const req = {
    user,
    recovery: true,
    body: { razorpay_order_id: row.orderId, razorpay_payment_id: payment.id, razorpay_signature, shippingAddressId: row.context?.shippingAddressId },
  };
  return new Promise((resolve, reject) => {
    const res = { status: () => res, json: (body) => resolve(body.data) };
    paymentVerification(req, res, reject);
  });
}

async function finishOrder(row, payment, keySecret) {
  const done = () => prisma.paytmTransaction.update({ where: { id: row.id }, data: { status: "USED", nextCheckAt: null } });
  if (await hasOrder(payment.id)) return done();
  const user = await prisma.user.findUnique({ where: { id: row.userId } });
  try {
    if (!user) throw Object.assign(new Error("The customer's account no longer exists"), { statusCode: 404 });
    const result = await createOrder(row, payment, user, keySecret);
    if (result.alreadyProcessed) return done();
    console.log(`Order ${result.orderNumber} created for payment ${payment.id}, which the customer's page did not report`);
    const order = await prisma.order.findUnique({ where: { id: result.orderId } });
    const trouble = await slotTrouble(order);
    if (trouble) {
      await tellShop({
        subject: `Delivery time to check: order #${order.orderNumber}`,
        intro: `This order was created late, because the customer's page closed after paying. ${trouble}`,
        rows: await paidRows(row, payment),
        note: "Please agree a delivery time with the customer.",
      });
    }
  } catch (error) {
    // The page was faster, for example it took the last one in stock
    if (await hasOrder(payment.id)) return done();
    throw error;
  }
}

/** Asks Razorpay about one unfinished checkout. `counts`: this was one of its planned checks. */
async function check(kind, row, { razorpayInstance, paymentSettings }, counts) {
  let payment;
  try {
    const { items } = await razorpayInstance.orders.fetchPayments(kind === ORDER ? row.orderId : row.razorpayOrderId);
    payment = items.find((p) => p.status === "captured");
  } catch (error) {
    const code = error?.statusCode;
    console.error(`Payment check ${row.id}:`, error?.error?.description || error?.message);
    // Razorpay can't be reached: try again next time, without using up a check
    if (!(code >= 400 && code < 500) || code === 401 || code === 429) return;
  }
  const next = afterCheck(row.createdAt, row.checks + 1);
  if (payment) {
    try {
      if (kind === ORDER) await finishOrder(row, payment, paymentSettings.razorpayKeySecret);
      else await activate(row.id, payment.id);
      return;
    } catch (error) {
      console.error(`Order for payment ${payment.id}:`, error.message);
      // Something about the order itself is wrong, or we have tried often enough: a person must look at it
      if (error.statusCode < 500 || !next.nextCheckAt) return needsShop(kind, row, payment, error);
    }
  }
  if (counts) await kind.table().updateMany({ where: { id: row.id, status: kind.waiting }, data: next });
}

/* -------------------- TIMER -------------------- */

/** One quick lookup, and usually nothing to do */
export async function checkPayments(now = new Date()) {
  const due = (kind) => kind.table().findMany({
    where: { status: kind.waiting, nextCheckAt: { lte: now }, createdAt: { gte: new Date(now.getTime() - GIVE_UP_MS) } },
    orderBy: { nextCheckAt: "asc" },
    take: BATCH,
  });
  const work = [...(await due(ORDER)).map((row) => [ORDER, row]), ...(await due(SUBSCRIPTION)).map((row) => [SUBSCRIPTION, row])];
  if (!work.length) return;
  const config = await getPaymentGatewayConfig(null, "RAZORPAY");
  for (const [kind, row] of work) {
    try {
      await check(kind, row, config, true);
    } catch (error) {
      console.error(`Payment check ${row.id}:`, error.message);
    }
  }
}

let timer = null;
let busy = false;
export function startPaymentWorker() {
  if (timer) return;
  timer = setInterval(async () => {
    if (busy) return;
    busy = true;
    try {
      await checkPayments();
    } catch (error) {
      console.error("Payment check:", error.message);
    } finally {
      busy = false;
    }
  }, EVERY_MS);
  timer.unref?.();
}

/* -------------------- WEBHOOK -------------------- */

async function checkOne(razorpayOrderId) {
  const [order, subscription] = await Promise.all([
    prisma.paytmTransaction.findFirst({ where: { orderId: razorpayOrderId, gateway: "RAZORPAY", status: ORDER.waiting } }),
    prisma.subscription.findFirst({ where: { razorpayOrderId, status: SUBSCRIPTION.waiting } }),
  ]);
  if (!order && !subscription) return; // done already, or not from this website
  const config = await getPaymentGatewayConfig(null, "RAZORPAY");
  await check(order ? ORDER : SUBSCRIPTION, order || subscription, config, false);
}

/** POST /api/webhooks/razorpay. Set up in Razorpay with the event payment.captured. */
export async function razorpayWebhook(req, res) {
  try {
    const setting = await prisma.paymentGatewaySetting.findFirst({
      where: { gateway: "RAZORPAY", isActive: true, razorpayWebhookSecret: { not: null } },
      select: { razorpayWebhookSecret: true },
    });
    if (!setting) return res.status(400).json({ success: false, message: "No webhook secret is saved in Payment Gateway Settings" });

    const sent = Buffer.from(String(req.headers["x-razorpay-signature"] || ""));
    const expected = Buffer.from(crypto.createHmac("sha256", decrypt(setting.razorpayWebhookSecret)).update(req.rawBody || "").digest("hex"));
    if (sent.length !== expected.length || !crypto.timingSafeEqual(sent, expected)) {
      return res.status(400).json({ success: false, message: "Wrong signature" });
    }
  } catch (error) {
    console.error("Razorpay webhook:", error.message);
    return res.status(500).json({ success: false, message: "Please try again" }); // Razorpay sends it again later
  }

  // Razorpay wants an answer within seconds, so the work comes after it. If it fails, the timer does it.
  res.status(200).json({ success: true });
  const orderId = req.body?.payload?.payment?.entity?.order_id;
  if (["payment.captured", "order.paid"].includes(req.body?.event) && orderId) {
    setTimeout(() => checkOne(String(orderId)).catch((error) => console.error("Razorpay webhook:", error.message)), WEBHOOK_WAIT_MS);
  }
}
