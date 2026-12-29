import crypto from "crypto";
import { ApiError } from "./ApiError.js";

/**
 * PhonePe Payment Gateway helper (Pay Page, salt-key API "v1").
 *
 * Flow: pay (server -> PhonePe, get the pay-page URL) -> customer pays on PhonePe ->
 *       PhonePe sends the customer back (POST) and also calls our callback ->
 *       we ask PhonePe for the transaction status (never trust the POST alone) -> create the order.
 *
 * TEST uses PhonePe's sandbox, LIVE uses production.
 */

export const phonepeHost = (mode) =>
  String(mode).toUpperCase() === "LIVE"
    ? "https://api.phonepe.com/apis/hermes"
    : "https://api-preprod.phonepe.com/apis/pg-sandbox";

const xVerify = (base64OrEmpty, path, saltKey, saltIndex) =>
  `${crypto.createHash("sha256").update(`${base64OrEmpty}${path}${saltKey}`).digest("hex")}###${saltIndex}`;

async function call(url, options) {
  const res = await fetch(url, options);
  let json = null;
  try {
    json = await res.json();
  } catch {
    /* handled below */
  }
  if (!json) throw new ApiError(502, `PhonePe did not answer correctly (HTTP ${res.status})`);
  return json;
}

export async function initiatePhonePePayment({ config, transactionId, amount, customerId, redirectUrl, callbackUrl }) {
  const { merchantId, saltKey, saltIndex, mode } = config;
  const payload = {
    merchantId,
    merchantTransactionId: transactionId,
    merchantUserId: String(customerId).replace(/[^A-Za-z0-9]/g, "").slice(0, 36) || "customer",
    amount: Math.round(Number(amount) * 100), // paise
    redirectUrl,
    redirectMode: "POST",
    callbackUrl,
    paymentInstrument: { type: "PAY_PAGE" },
  };
  const base64 = Buffer.from(JSON.stringify(payload)).toString("base64");
  const json = await call(`${phonepeHost(mode)}/pg/v1/pay`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-VERIFY": xVerify(base64, "/pg/v1/pay", saltKey, saltIndex) },
    body: JSON.stringify({ request: base64 }),
  });
  const url = json?.data?.instrumentResponse?.redirectInfo?.url;
  if (!json.success || !url) {
    throw new ApiError(400, `PhonePe could not start the payment: ${json?.message || "unknown error"} (${json?.code || "-"})`);
  }
  return { paymentUrl: url };
}

export async function getPhonePeStatus({ config, transactionId }) {
  const { merchantId, saltKey, saltIndex, mode } = config;
  const path = `/pg/v1/status/${merchantId}/${transactionId}`;
  const json = await call(`${phonepeHost(mode)}${path}`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      "X-VERIFY": xVerify("", path, saltKey, saltIndex),
      "X-MERCHANT-ID": merchantId,
    },
  });
  const code = json?.code || "";
  return {
    raw: json,
    success: json?.success === true && code === "PAYMENT_SUCCESS",
    pending: code === "PAYMENT_PENDING",
    status: code || "UNKNOWN",
    message: json?.message || "",
    txnId: json?.data?.transactionId || null, // PhonePe's own id
    amount: json?.data?.amount !== undefined ? json.data.amount / 100 : null,
    paymentMode: json?.data?.paymentInstrument?.type || null,
  };
}

export async function initiatePhonePeRefund({ config, originalTransactionId, refundTransactionId, customerId, amount, callbackUrl }) {
  const { merchantId, saltKey, saltIndex, mode } = config;
  const payload = {
    merchantId,
    merchantUserId: String(customerId).replace(/[^A-Za-z0-9]/g, "").slice(0, 36) || "customer",
    originalTransactionId,
    merchantTransactionId: refundTransactionId,
    amount: Math.round(Number(amount) * 100),
    callbackUrl,
  };
  const base64 = Buffer.from(JSON.stringify(payload)).toString("base64");
  const json = await call(`${phonepeHost(mode)}/pg/v1/refund`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-VERIFY": xVerify(base64, "/pg/v1/refund", saltKey, saltIndex) },
    body: JSON.stringify({ request: base64 }),
  });
  const code = json?.code || "";
  const accepted = json?.success === true || code === "PAYMENT_PENDING" || code === "PAYMENT_SUCCESS";
  return {
    accepted,
    done: code === "PAYMENT_SUCCESS",
    refundId: json?.data?.transactionId || refundTransactionId,
    message: json?.message || "",
    raw: json,
  };
}

/** PhonePe instrument type -> our PaymentMethod enum. */
export function mapPhonePeMethod(type) {
  switch (String(type || "").toUpperCase()) {
    case "UPI":
      return "UPI";
    case "CARD":
      return "CARD";
    case "NETBANKING":
      return "NETBANKING";
    case "WALLET":
      return "WALLET";
    default:
      return "OTHER";
  }
}
