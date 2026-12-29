import { prisma } from "../config/db.js";
import { encrypt, decrypt } from "./encryption.js";

const AUTH_URL = "https://appcenter.intuit.com/connect/oauth2";
const TOKEN_URL = "https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer";
const REVOKE_URL = "https://developer.api.intuit.com/v2/oauth2/tokens/revoke";
const HOSTS = {
  sandbox: "https://sandbox-quickbooks.api.intuit.com",
  production: "https://quickbooks.api.intuit.com",
};
const PREPAID = ["RAZORPAY", "PAYTM", "PHONEPE", "STRIPE", "PAYPAL"];
const PREPAID_OK = ["PAID", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED"];

export const getSettings = async () =>
  (await prisma.quickBooksSetting.findUnique({ where: { id: "default" } })) ||
  (await prisma.quickBooksSetting.create({ data: { id: "default" } }));

export const redirectUri = () =>
  `${(process.env.BASE_URL || "http://localhost:4000").replace(/\/$/, "")}/api/quickbooks/callback`;

const basic = (s) =>
  "Basic " + Buffer.from(`${s.clientId}:${decrypt(s.clientSecret)}`).toString("base64");

export const buildAuthUrl = (s, state) => {
  const q = new URLSearchParams({
    client_id: s.clientId,
    response_type: "code",
    scope: "com.intuit.quickbooks.accounting",
    redirect_uri: redirectUri(),
    state,
  });
  return `${AUTH_URL}?${q}`;
};

const saveTokens = async (t, extra = {}) =>
  prisma.quickBooksSetting.update({
    where: { id: "default" },
    data: {
      accessToken: encrypt(t.access_token),
      refreshToken: encrypt(t.refresh_token),
      accessExpiresAt: new Date(Date.now() + (t.expires_in - 60) * 1000),
      refreshExpiresAt: new Date(Date.now() + (t.x_refresh_token_expires_in || 8640000) * 1000),
      lastError: null,
      ...extra,
    },
  });

const tokenCall = async (s, params) => {
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: {
      Authorization: basic(s),
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    },
    body: new URLSearchParams(params),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error_description || json.error || `Token error ${res.status}`);
  return json;
};

export const exchangeCode = async (s, code, realmId) => {
  const t = await tokenCall(s, { grant_type: "authorization_code", code, redirect_uri: redirectUri() });
  return saveTokens(t, { realmId, connectedAt: new Date() });
};

let refreshing = null;
const freshToken = async () => {
  let s = await getSettings();
  if (!s.realmId || !s.refreshToken) throw new Error("QuickBooks is not connected");
  if (s.accessToken && s.accessExpiresAt && s.accessExpiresAt > new Date()) {
    return { s, token: decrypt(s.accessToken) };
  }
  if (!refreshing) {
    const cur = s;
    refreshing = (async () => {
      const t = await tokenCall(cur, { grant_type: "refresh_token", refresh_token: decrypt(cur.refreshToken) });
      return saveTokens(t);
    })().finally(() => (refreshing = null));
  }
  try {
    s = await refreshing;
  } catch (e) {
    await prisma.quickBooksSetting.update({
      where: { id: "default" },
      data: { lastError: `Reconnect needed: ${e.message}` },
    });
    throw new Error(`QuickBooks login expired, please reconnect (${e.message})`);
  }
  return { s, token: decrypt(s.accessToken) };
};

const qbError = (json, status) => {
  const f = json?.Fault?.Error?.[0];
  const e = new Error(f ? `${f.Message}${f.Detail ? ": " + f.Detail : ""}` : `QuickBooks error ${status}`);
  e.code = f?.code;
  return e;
};

export const qbRequest = async (method, path, body) => {
  const { s, token } = await freshToken();
  const sep = path.includes("?") ? "&" : "?";
  const res = await fetch(`${HOSTS[s.environment] || HOSTS.sandbox}/v3/company/${s.realmId}/${path}${sep}minorversion=70`, {
    method,
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json", "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.Fault) throw qbError(json, res.status);
  return json;
};

const esc = (v) => String(v).replace(/\\/g, "\\\\").replace(/'/g, "\\'");
export const qbQuery = async (q) =>
  (await qbRequest("GET", `query?query=${encodeURIComponent(q)}`)).QueryResponse || {};

export const revokeConnection = async () => {
  const s = await getSettings();
  if (s.refreshToken && s.clientId && s.clientSecret) {
    try {
      await fetch(REVOKE_URL, {
        method: "POST",
        headers: { Authorization: basic(s), "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ token: decrypt(s.refreshToken) }),
      });
    } catch {}
  }
  return prisma.quickBooksSetting.update({
    where: { id: "default" },
    data: {
      realmId: null, companyName: null, accessToken: null, refreshToken: null,
      accessExpiresAt: null, refreshExpiresAt: null, connectedAt: null,
      incomeAccountId: null, depositAccountId: null,
    },
  });
};

export const fetchCompanyName = async () => {
  const s = await getSettings();
  const r = await qbRequest("GET", `companyinfo/${s.realmId}`);
  return r.CompanyInfo?.CompanyName || null;
};

export const listAccounts = async () => {
  const income = await qbQuery("select Id, Name from Account where AccountType = 'Income' and Active = true maxresults 200");
  const bank = await qbQuery("select Id, Name, AccountType from Account where AccountType in ('Bank','Other Current Asset') and Active = true maxresults 200");
  return { income: income.Account || [], deposit: bank.Account || [] };
};

// ---------- mapping helpers (find or create, remembered in QuickBooksMap) ----------
const mapped = async (kind, key, make) => {
  const hit = await prisma.quickBooksMap.findUnique({ where: { kind_key: { kind, key } } });
  if (hit) return hit.qbId;
  const qbId = await make();
  await prisma.quickBooksMap.upsert({
    where: { kind_key: { kind, key } },
    update: { qbId },
    create: { kind, key, qbId },
  });
  return qbId;
};

const clean = (t, n) => String(t || "").replace(/[:\t\r\n"]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);

const ensureCustomer = (order) =>
  mapped("CUSTOMER", (order.user?.email || order.userId).toLowerCase(), async () => {
    const email = order.user?.email;
    const name = clean(order.user?.name || email || "Customer", 90);
    if (email) {
      const r = await qbQuery(`select Id from Customer where PrimaryEmailAddr = '${esc(email)}'`);
      if (r.Customer?.[0]) return r.Customer[0].Id;
    }
    const a = order.shippingAddress;
    const make = (display) =>
      qbRequest("POST", "customer", {
        DisplayName: display,
        PrimaryEmailAddr: email ? { Address: email } : undefined,
        PrimaryPhone: order.user?.phone ? { FreeFormNumber: String(order.user.phone) } : undefined,
        BillAddr: a ? { Line1: a.street, City: a.city, CountrySubDivisionCode: a.state, PostalCode: a.postalCode, Country: a.country } : undefined,
      });
    try {
      return (await make(name)).Customer.Id;
    } catch (e) {
      if (e.code === "6240") {
        // same display name already used by someone else: make it unique
        return (await make(`${name} (${email || order.userId.slice(0, 6)})`)).Customer.Id;
      }
      throw e;
    }
  });

const ensureItem = (key, name, incomeAccountId) =>
  mapped("ITEM", key, async () => {
    const nm = clean(name, 95);
    const found = await qbQuery(`select Id from Item where Name = '${esc(nm)}'`);
    if (found.Item?.[0]) return found.Item[0].Id;
    const r = await qbRequest("POST", "item", {
      Name: nm,
      Type: "NonInventory",
      IncomeAccountRef: { value: incomeAccountId },
    });
    return r.Item.Id;
  });

const r2 = (n) => Math.round(Number(n || 0) * 100) / 100;

const buildLines = async (order, incomeAccountId) => {
  const lines = [];
  for (const it of order.items) {
    const snap = it.productSnapshot || {};
    const sku = snap.sku || it.variantId || it.productId;
    const name = snap.name || "Product";
    const itemId = await ensureItem(`SKU:${sku}`, `${name} [${sku}]`, incomeAccountId);
    lines.push({
      Amount: r2(it.price * it.quantity),
      DetailType: "SalesItemLineDetail",
      Description: clean(name, 200),
      SalesItemLineDetail: { ItemRef: { value: itemId }, Qty: it.quantity, UnitPrice: r2(it.price) },
    });
  }
  const extra = async (key, label, amount) => {
    if (r2(amount) <= 0) return;
    const id = await ensureItem(`SYS:${key}`, label, incomeAccountId);
    lines.push({
      Amount: r2(amount),
      DetailType: "SalesItemLineDetail",
      Description: label,
      SalesItemLineDetail: { ItemRef: { value: id }, Qty: 1, UnitPrice: r2(amount) },
    });
  };
  await extra("SHIPPING", "Shipping Charges", order.shippingCost);
  await extra("COD", "COD Charges", order.codCharge);
  await extra("TAX", "Tax Collected", order.tax);
  const disc = r2(order.discount);
  const sum = lines.reduce((a, l) => a + l.Amount, 0) - disc;
  const diff = r2(order.total - sum);
  // order total is higher than the lines: add the missing amount so QuickBooks matches the order
  if (diff > 0.009) await extra("ADJUST", "Order Adjustment", diff);
  if (disc > 0) {
    lines.push({
      Amount: disc,
      DetailType: "DiscountLineDetail",
      Description: order.couponCode ? `Discount (${order.couponCode})` : "Discount",
      DiscountLineDetail: { PercentBased: false },
    });
  }
  // order total is lower than the lines: add an extra discount for the same reason
  if (diff < -0.009) {
    lines.push({ Amount: r2(-diff), DetailType: "DiscountLineDetail", Description: "Order Adjustment", DiscountLineDetail: { PercentBased: false } });
  }
  return lines;
};

const loadOrder = (orderId) =>
  prisma.order.findUnique({
    where: { id: orderId },
    include: { items: true, user: true, shippingAddress: true },
  });

export const shouldSyncSale = (o) =>
  PREPAID.includes(o.paymentMethod) ? PREPAID_OK.includes(o.status) : ["PAID", "DELIVERED"].includes(o.status);

const txnDate = (d) => new Date(d).toISOString().slice(0, 10);

// Pushes one order. Safe to call many times: never creates a second receipt.
export const syncOrder = async (orderId) => {
  const s = await getSettings();
  if (!s.realmId || !s.incomeAccountId || !s.depositAccountId) return { skipped: "not configured" };
  const order = await loadOrder(orderId);
  if (!order) return { skipped: "order missing" };
  let row = await prisma.quickBooksSync.findUnique({ where: { orderId } });
  const isRefund = order.status === "REFUNDED";

  if (isRefund && !row?.qbSalesReceiptId) return { skipped: "refunded before sync" };
  if (isRefund && row?.qbRefundId) return { skipped: "already refunded" };
  if (!isRefund && row?.qbSalesReceiptId) return { skipped: "already synced" };
  if (!isRefund && !shouldSyncSale(order)) return { skipped: "not payable yet" };

  row = await prisma.quickBooksSync.upsert({
    where: { orderId },
    update: { attempts: { increment: 1 } },
    create: { orderId, orderNumber: order.orderNumber, status: "PENDING", attempts: 1 },
  });
  try {
    const customerId = await ensureCustomer(order);
    const lines = await buildLines(order, s.incomeAccountId);
    const base = {
      CustomerRef: { value: customerId },
      TxnDate: txnDate(order.createdAt),
      Line: lines,
      DepositToAccountRef: { value: s.depositAccountId },
      BillEmail: order.user?.email ? { Address: order.user.email } : undefined,
      PrivateNote: `Website order ${order.orderNumber} (${order.paymentMethod})`,
    };
    let data;
    if (isRefund) {
      const r = await qbRequest("POST", "refundreceipt", { ...base, DocNumber: clean(`R-${order.orderNumber}`, 21), TxnDate: txnDate(new Date()) });
      data = { qbRefundId: r.RefundReceipt.Id };
    } else {
      const r = await qbRequest("POST", "salesreceipt", { ...base, DocNumber: clean(order.orderNumber, 21) });
      data = { qbSalesReceiptId: r.SalesReceipt.Id, qbDocNumber: r.SalesReceipt.DocNumber };
    }
    await prisma.quickBooksSync.update({
      where: { orderId },
      data: { ...data, status: "SYNCED", lastError: null, syncedAt: new Date() },
    });
    return { synced: true };
  } catch (e) {
    await prisma.quickBooksSync.update({ where: { orderId }, data: { status: "FAILED", lastError: String(e.message).slice(0, 500) } });
    return { error: e.message };
  }
};

// Fire-and-forget: never blocks or breaks checkout.
export const queueQuickBooksSync = (orderId) => {
  if (!orderId) return;
  setImmediate(async () => {
    try {
      const s = await prisma.quickBooksSetting.findUnique({ where: { id: "default" } });
      if (!s?.autoSync || !s.realmId) return;
      await syncOrder(orderId);
    } catch (e) {
      console.error("QuickBooks queue error:", e.message);
    }
  });
};
