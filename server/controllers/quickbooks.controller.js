import jwt from "jsonwebtoken";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponsive } from "../utils/ApiResponsive.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { prisma } from "../config/db.js";
import { encrypt, maskSecret, decrypt } from "../utils/encryption.js";
import {
  getSettings, redirectUri, buildAuthUrl, exchangeCode, revokeConnection,
  fetchCompanyName, listAccounts, syncOrder,
} from "../utils/quickbooks.js";

const STATE_SECRET = () => process.env.ADMIN_JWT_SECRET || process.env.JWT_SECRET;
const adminUrl = () => (process.env.ADMIN_URL || "http://localhost:4173").replace(/\/$/, "");

const view = (s) => ({
  clientId: s.clientId || "",
  clientSecret: s.clientSecret ? maskSecret(decrypt(s.clientSecret)) : "",
  hasSecret: !!s.clientSecret,
  environment: s.environment,
  connected: !!(s.realmId && s.refreshToken),
  realmId: s.realmId,
  companyName: s.companyName,
  incomeAccountId: s.incomeAccountId || "",
  depositAccountId: s.depositAccountId || "",
  autoSync: s.autoSync,
  connectedAt: s.connectedAt,
  refreshExpiresAt: s.refreshExpiresAt,
  lastError: s.lastError,
  redirectUri: redirectUri(),
  ready: !!(s.realmId && s.incomeAccountId && s.depositAccountId),
});

export const getQuickBooks = asyncHandler(async (req, res) => {
  const s = await getSettings();
  const counts = await prisma.quickBooksSync.groupBy({ by: ["status"], _count: true });
  const stats = { SYNCED: 0, FAILED: 0, PENDING: 0 };
  counts.forEach((c) => (stats[c.status] = c._count));
  res.json(new ApiResponsive(200, { ...view(s), stats }, "OK"));
});

export const saveQuickBooks = asyncHandler(async (req, res) => {
  const { clientId, clientSecret, environment, incomeAccountId, depositAccountId, autoSync } = req.body;
  const data = {};
  if (clientId !== undefined) data.clientId = String(clientId).trim() || null;
  if (clientSecret !== undefined && !String(clientSecret).includes("****")) {
    data.clientSecret = String(clientSecret).trim() ? encrypt(String(clientSecret).trim()) : null;
  }
  if (environment !== undefined) {
    if (!["sandbox", "production"].includes(environment)) throw new ApiError(400, "Invalid environment");
    data.environment = environment;
  }
  if (incomeAccountId !== undefined) data.incomeAccountId = incomeAccountId || null;
  if (depositAccountId !== undefined) data.depositAccountId = depositAccountId || null;
  if (autoSync !== undefined) data.autoSync = !!autoSync;

  const cur = await getSettings();
  // switching Sandbox <-> Live (or changing the app keys) invalidates the old connection
  const envChanged = data.environment && data.environment !== cur.environment;
  const keyChanged = data.clientId !== undefined && data.clientId !== cur.clientId;
  if ((envChanged || keyChanged) && cur.realmId) {
    Object.assign(data, {
      realmId: null, companyName: null, accessToken: null, refreshToken: null,
      accessExpiresAt: null, refreshExpiresAt: null, connectedAt: null,
      incomeAccountId: null, depositAccountId: null,
    });
    await prisma.quickBooksMap.deleteMany({});
    await prisma.quickBooksSync.deleteMany({});
  }
  const s = await prisma.quickBooksSetting.update({ where: { id: "default" }, data });
  res.json(new ApiResponsive(200, view(s), "Saved"));
});

export const connectQuickBooks = asyncHandler(async (req, res) => {
  const s = await getSettings();
  if (!s.clientId || !s.clientSecret) throw new ApiError(400, "Save Client ID and Client Secret first");
  const state = jwt.sign({ a: req.admin.id, p: "qb" }, STATE_SECRET(), { expiresIn: "15m" });
  res.json(new ApiResponsive(200, { url: buildAuthUrl(s, state) }, "OK"));
});

// Public: Intuit sends the admin's browser back here.
export const quickBooksCallback = async (req, res) => {
  const back = (q) => res.redirect(`${adminUrl()}/quickbooks?${q}`);
  try {
    const { code, state, realmId, error } = req.query;
    if (error) return back(`error=${encodeURIComponent(String(error))}`);
    const p = jwt.verify(String(state || ""), STATE_SECRET());
    if (p.p !== "qb" || !code || !realmId) throw new Error("Invalid callback");
    const s = await getSettings();
    await exchangeCode(s, String(code), String(realmId));
    try {
      const name = await fetchCompanyName();
      await prisma.quickBooksSetting.update({ where: { id: "default" }, data: { companyName: name } });
    } catch {}
    return back("connected=1");
  } catch (e) {
    return back(`error=${encodeURIComponent(e.message)}`);
  }
};

export const disconnectQuickBooks = asyncHandler(async (req, res) => {
  const s = await revokeConnection();
  res.json(new ApiResponsive(200, view(s), "Disconnected"));
});

export const quickBooksAccounts = asyncHandler(async (req, res) => {
  try {
    res.json(new ApiResponsive(200, await listAccounts(), "OK"));
  } catch (e) {
    throw new ApiError(502, e.message);
  }
});

export const testQuickBooks = asyncHandler(async (req, res) => {
  try {
    const name = await fetchCompanyName();
    await prisma.quickBooksSetting.update({ where: { id: "default" }, data: { companyName: name, lastError: null } });
    res.json(new ApiResponsive(200, { companyName: name }, "Connection works"));
  } catch (e) {
    throw new ApiError(502, e.message);
  }
});

export const listSyncs = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(50, parseInt(req.query.limit) || 15);
  const where = {};
  if (["SYNCED", "FAILED", "PENDING"].includes(req.query.status)) where.status = req.query.status;
  if (req.query.search) where.orderNumber = { contains: String(req.query.search), mode: "insensitive" };
  const [items, total] = await Promise.all([
    prisma.quickBooksSync.findMany({ where, orderBy: { updatedAt: "desc" }, skip: (page - 1) * limit, take: limit }),
    prisma.quickBooksSync.count({ where }),
  ]);
  res.json(new ApiResponsive(200, { items, pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) } }, "OK"));
});

const requireReady = async () => {
  const s = await getSettings();
  if (!s.realmId) throw new ApiError(400, "Connect QuickBooks first");
  if (!s.incomeAccountId || !s.depositAccountId) throw new ApiError(400, "Choose the Income and Deposit accounts first");
};

export const retrySync = asyncHandler(async (req, res) => {
  await requireReady();
  const r = await syncOrder(req.params.orderId);
  if (r.error) throw new ApiError(502, r.error);
  res.json(new ApiResponsive(200, r, r.skipped ? `Skipped: ${r.skipped}` : "Synced"));
});

// Sends failed rows again, and (optionally) paid orders since a date that were never sent
export const syncAll = asyncHandler(async (req, res) => {
  await requireReady();
  const ids = new Set();
  (await prisma.quickBooksSync.findMany({ where: { status: { in: ["FAILED", "PENDING"] } }, select: { orderId: true }, take: 200 }))
    .forEach((r) => ids.add(r.orderId));
  if (req.body?.since) {
    const since = new Date(req.body.since);
    if (isNaN(since)) throw new ApiError(400, "Invalid date");
    const known = (await prisma.quickBooksSync.findMany({ select: { orderId: true } })).map((r) => r.orderId);
    const orders = await prisma.order.findMany({
      where: { createdAt: { gte: since }, status: { notIn: ["PENDING", "CANCELLED"] }, id: { notIn: known } },
      select: { id: true },
      take: 500,
    });
    orders.forEach((o) => ids.add(o.id));
  }
  let synced = 0, failed = 0, skipped = 0;
  for (const id of ids) {
    const r = await syncOrder(id);
    if (r.synced) synced++;
    else if (r.error) failed++;
    else skipped++;
  }
  res.json(new ApiResponsive(200, { total: ids.size, synced, failed, skipped }, `Done: ${synced} synced, ${failed} failed`));
});
