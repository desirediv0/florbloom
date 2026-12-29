import PaytmChecksum from "paytmchecksum";
import { ApiError } from "./ApiError.js";

/**
 * Paytm Payment Gateway helper (hosted checkout page).
 *
 * Flow:  initiate (server -> Paytm, get txnToken)  ->  customer pays on Paytm's page  ->
 *        Paytm POSTs the result to our callback  ->  we ask Paytm for the transaction status
 *        (never trust the browser or the callback alone)  ->  create the order.
 *
 * TEST uses Paytm's staging servers (securegw-stage.paytm.in), LIVE uses securegw.paytm.in.
 */

export const paytmHost = (mode) =>
  String(mode).toUpperCase() === "LIVE" ? "https://securegw.paytm.in" : "https://securegw-stage.paytm.in";

export const defaultWebsite = (mode) => (String(mode).toUpperCase() === "LIVE" ? "DEFAULT" : "WEBSTAGING");

async function post(url, payload) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    /* handled below */
  }
  if (!json) throw new ApiError(502, `Paytm did not answer correctly (HTTP ${res.status})`);
  return json;
}

/** Ask Paytm for a transaction token for a new payment. */
export async function initiatePaytmTransaction({ config, orderId, amount, customerId, callbackUrl }) {
  const { merchantId, merchantKey, website, mode } = config;
  const body = {
    requestType: "Payment",
    mid: merchantId,
    websiteName: website || defaultWebsite(mode),
    orderId,
    callbackUrl,
    txnAmount: { value: Number(amount).toFixed(2), currency: "INR" },
    userInfo: { custId: String(customerId) },
  };
  const signature = await PaytmChecksum.generateSignature(JSON.stringify(body), merchantKey);
  const url = `${paytmHost(mode)}/theia/api/v1/initiateTransaction?mid=${encodeURIComponent(merchantId)}&orderId=${encodeURIComponent(orderId)}`;
  const json = await post(url, { body, head: { signature } });

  const info = json?.body?.resultInfo;
  if (info?.resultStatus !== "S" || !json?.body?.txnToken) {
    throw new ApiError(400, `Paytm could not start the payment: ${info?.resultMsg || "unknown error"} (${info?.resultCode || "-"})`);
  }
  return {
    txnToken: json.body.txnToken,
    paymentUrl: `${paytmHost(mode)}/theia/api/v1/showPaymentPage?mid=${encodeURIComponent(merchantId)}&orderId=${encodeURIComponent(orderId)}`,
  };
}

/** Authoritative payment result straight from Paytm. */
export async function getPaytmTransactionStatus({ config, orderId }) {
  const { merchantId, merchantKey, mode } = config;
  const body = { mid: merchantId, orderId };
  const signature = await PaytmChecksum.generateSignature(JSON.stringify(body), merchantKey);
  const json = await post(`${paytmHost(mode)}/v3/order/status`, { body, head: { signature } });
  const b = json?.body || {};
  return {
    raw: json,
    success: b.resultInfo?.resultStatus === "TXN_SUCCESS",
    pending: b.resultInfo?.resultStatus === "PENDING",
    status: b.resultInfo?.resultStatus || "UNKNOWN",
    message: b.resultInfo?.resultMsg || "",
    txnId: b.txnId || null,
    bankTxnId: b.bankTxnId || null,
    amount: b.txnAmount !== undefined ? parseFloat(b.txnAmount) : null,
    paymentMode: b.paymentMode || null,
  };
}

/** Check the checksum Paytm attaches to its callback. `fields` = the POSTed form (with CHECKSUMHASH). */
export async function verifyPaytmCallback(fields, merchantKey) {
  const { CHECKSUMHASH, ...rest } = fields || {};
  if (!CHECKSUMHASH) return false;
  try {
    return await PaytmChecksum.verifySignature(rest, merchantKey, CHECKSUMHASH);
  } catch {
    return false;
  }
}

/** Map Paytm's paymentMode to our PaymentMethod enum. */
export function mapPaytmMethod(mode) {
  switch (String(mode || "").toUpperCase()) {
    case "UPI":
      return "UPI";
    case "CC":
    case "DC":
      return "CARD";
    case "NB":
      return "NETBANKING";
    case "PPI":
    case "PAYTM_DIGITAL_CREDIT":
      return "WALLET";
    case "EMI":
      return "EMI";
    default:
      return "OTHER";
  }
}

/** Refund a Paytm payment (full or partial). refId must be unique per refund request. */
export async function initiatePaytmRefund({ config, orderId, txnId, refId, amount }) {
  const { merchantId, merchantKey, mode } = config;
  const body = {
    mid: merchantId,
    txnType: "REFUND",
    orderId,
    txnId,
    refId,
    refundAmount: Number(amount).toFixed(2),
  };
  const signature = await PaytmChecksum.generateSignature(JSON.stringify(body), merchantKey);
  const json = await post(`${paytmHost(mode)}/refund/apply`, { body, head: { signature } });
  const info = json?.body?.resultInfo || {};
  // TXN_SUCCESS = refunded, PENDING = accepted and being processed by Paytm
  const accepted = info.resultStatus === "TXN_SUCCESS" || info.resultStatus === "PENDING";
  return {
    accepted,
    done: info.resultStatus === "TXN_SUCCESS",
    refundId: json?.body?.refundId || refId,
    message: info.resultMsg || "",
    raw: json,
  };
}
