import crypto from "crypto";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponsive } from "../utils/ApiResponsive.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { prisma } from "../config/db.js";
import {
  EXTRA_PROVIDERS, ADAPTERS, isExtraProvider, publicView, saveSetting, testConnection,
  bookOrder, cancelOrderShipment, trackOrder, labelFor, handleWebhook, getSetting,
} from "../utils/couriers/index.js";

const send = (res, data, message, code = 200) => res.status(code).json(new ApiResponsive(code, data, message));
const provider = (req) => {
  const p = String(req.params.provider || "").toUpperCase();
  if (!isExtraProvider(p)) throw new ApiError(404, "Unknown courier");
  return p;
};
const ALL_DEFAULTS = ["SHIPROCKET", "DELHIVERY", ...EXTRA_PROVIDERS];

export const getCourierSettings = asyncHandler(async (req, res) => {
  const couriers = await Promise.all(EXTRA_PROVIDERS.map(publicView));
  const sr = await prisma.shiprocketSettings.findFirst({ select: { defaultCourierProvider: true } });
  send(res, { couriers, defaultCourierProvider: sr?.defaultCourierProvider || "SHIPROCKET" }, "OK");
});

export const updateCourierSettings = asyncHandler(async (req, res) => {
  try {
    send(res, await saveSetting(provider(req), req.body || {}, req.admin?.id), "Saved");
  } catch (e) {
    throw e instanceof ApiError ? e : new ApiError(400, e.message);
  }
});

export const testCourier = asyncHandler(async (req, res) => {
  try {
    send(res, { message: await testConnection(provider(req)) }, "OK");
  } catch (e) {
    throw e instanceof ApiError ? e : new ApiError(502, e.message);
  }
});

export const setDefaultCourier = asyncHandler(async (req, res) => {
  const p = String(req.body?.provider || "");
  if (!ALL_DEFAULTS.includes(p)) throw new ApiError(400, "Unknown courier");
  if (isExtraProvider(p)) {
    const s = await getSetting(p);
    if (!s.isEnabled) throw new ApiError(400, "Switch this courier on first");
  }
  const r = await prisma.shiprocketSettings.updateMany({ data: { defaultCourierProvider: p } });
  if (!r.count) throw new ApiError(400, "Open the Shiprocket settings page once and save it, then try again");
  send(res, { defaultCourierProvider: p }, "Default courier updated");
});

// Couriers the order page can offer
export const enabledCouriers = asyncHandler(async (req, res) => {
  const rows = await prisma.courierSetting.findMany({ where: { isEnabled: true }, select: { provider: true } });
  send(res, { couriers: rows.map((r) => ({ provider: r.provider, label: ADAPTERS[r.provider]?.meta.label || r.provider })) }, "OK");
});

const getOrder = async (id) => {
  const order = await prisma.order.findUnique({ where: { id } });
  if (!order) throw new ApiError(404, "Order not found");
  return order;
};

export const bookShipment = asyncHandler(async (req, res) => {
  const p = String(req.body?.provider || "").toUpperCase();
  if (!isExtraProvider(p)) throw new ApiError(400, "Choose a courier");
  await getOrder(req.params.orderId);
  try {
    const r = await bookOrder(p, req.params.orderId, { manual: true });
    send(res, { waybill: r.waybill }, `Shipment booked with ${ADAPTERS[p].meta.label}`);
  } catch (e) {
    throw new ApiError(502, e.message);
  }
});

export const orderTracking = asyncHandler(async (req, res) => {
  const order = await getOrder(req.params.orderId);
  try {
    send(res, await trackOrder(order), "OK");
  } catch (e) {
    throw new ApiError(502, e.message);
  }
});

export const cancelShipment = asyncHandler(async (req, res) => {
  const order = await getOrder(req.params.orderId);
  try {
    await cancelOrderShipment(order);
    send(res, null, "Shipment cancelled");
  } catch (e) {
    throw new ApiError(502, e.message);
  }
});

export const downloadLabel = asyncHandler(async (req, res) => {
  const order = await getOrder(req.params.orderId);
  let buf;
  try {
    buf = await labelFor(order);
  } catch (e) {
    throw new ApiError(502, e.message);
  }
  if (!buf) throw new ApiError(400, "This courier does not give labels here. Print it from the courier portal.");
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="${order.orderNumber}-label.pdf"`);
  res.send(buf);
});

// Public: couriers call this. Protected by the secret shown in the admin settings page.
export const courierWebhook = async (req, res) => {
  try {
    const p = String(req.params.provider || "").toUpperCase();
    if (!isExtraProvider(p)) return res.status(404).json({ status: "unknown" });
    const s = await getSetting(p);
    const given = String(req.query.secret || req.headers["x-webhook-secret"] || "");
    const a = Buffer.from(given);
    const b = Buffer.from(s.webhookSecret || "");
    if (!b.length || a.length !== b.length || !crypto.timingSafeEqual(a, b)) return res.status(401).json({ status: "unauthorized" });
    await handleWebhook(p, req.body || {});
    return res.status(200).json({ status: "ok" });
  } catch (e) {
    console.error("Courier webhook error:", e.message);
    return res.status(200).json({ status: "ok" });
  }
};
