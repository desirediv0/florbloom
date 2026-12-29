import { ApiError } from "../utils/ApiError.js";
import { ApiResponsive } from "../utils/ApiResponsive.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { prisma } from "../config/db.js";
import { encrypt, decrypt, maskSecret } from "../utils/encryption.js";
import { clearEmailConfigCache, sendTestEmail } from "../utils/sendEmail.js";
import {
  EVENTS, getNotificationSetting, clearNotificationCache, eventConfig, normalizePhone, sendMsg91,
  retryNotification, runNotificationRetries, MAX_ATTEMPTS,
} from "../utils/notify.js";

const send = (res, data, message, code = 200) => res.status(code).json(new ApiResponsive(code, data, message));

const view = (row) => {
  let masked = "";
  let maskedSmtp = "";
  try { maskedSmtp = row.smtpPassword ? maskSecret(decrypt(row.smtpPassword)) : ""; } catch { maskedSmtp = ""; }
  try { masked = row.msg91AuthKey ? maskSecret(decrypt(row.msg91AuthKey)) : ""; } catch { masked = ""; }
  return {
    msg91Enabled: row.msg91Enabled,
    msg91AuthKey: masked,
    msg91SenderId: row.msg91SenderId || "",
    countryCode: row.countryCode || "91",
    authMethods: row.authMethods || "EMAIL",
    smtp: {
      host: row.smtpHost || "",
      port: row.smtpPort || 587,
      secure: !!row.smtpSecure,
      user: row.smtpUser || "",
      password: maskedSmtp,
      fromName: row.fromName || "",
      fromEmail: row.fromEmail || "",
      // where emails are really sent from right now
      source: row.smtpHost && row.smtpUser && row.smtpPassword ? "admin" : process.env.SMTP_USER ? "env" : "none",
    },
    events: Object.entries(EVENTS).map(([key, e]) => ({
      key, label: e.label, description: e.description, vars: e.vars, sample: e.sample, ...eventConfig(row, key),
    })),
  };
};

export const getNotificationSettings = asyncHandler(async (req, res) => {
  clearNotificationCache();
  send(res, view(await getNotificationSetting()), "OK");
});

export const saveNotificationSettings = asyncHandler(async (req, res) => {
  const { msg91Enabled, msg91AuthKey, msg91SenderId, countryCode, events, authMethods, smtp } = req.body || {};
  const row = await getNotificationSetting();
  const data = { updatedBy: req.admin?.id || null };

  if (msg91AuthKey !== undefined && !String(msg91AuthKey).includes("****")) {
    const k = String(msg91AuthKey).trim();
    data.msg91AuthKey = k ? encrypt(k) : null;
  }
  if (msg91SenderId !== undefined) data.msg91SenderId = String(msg91SenderId).trim().slice(0, 20) || null;
  if (countryCode !== undefined) {
    const c = String(countryCode).replace(/\D/g, "");
    if (!c || c.length > 4) throw new ApiError(400, "Country code must be digits only, like 91");
    data.countryCode = c;
  }
  if (msg91Enabled !== undefined) data.msg91Enabled = !!msg91Enabled;
  if (smtp && typeof smtp === "object") {
    const host = String(smtp.host || "").trim();
    const user = String(smtp.user || "").trim();
    const fromEmail = String(smtp.fromEmail || "").trim();
    if (fromEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fromEmail)) throw new ApiError(400, "\"From\" email is not a valid address");
    const port = Number(smtp.port);
    if (host && (!Number.isInteger(port) || port < 1 || port > 65535)) throw new ApiError(400, "Port must be a number like 587 or 465");
    data.smtpHost = host || null;
    data.smtpPort = host ? port : null;
    data.smtpSecure = !!smtp.secure;
    data.smtpUser = user || null;
    data.fromName = String(smtp.fromName || "").trim().slice(0, 80) || null;
    data.fromEmail = fromEmail || null;
    if (smtp.password !== undefined && !String(smtp.password).includes("****")) {
      const pw = String(smtp.password);
      data.smtpPassword = pw ? encrypt(pw) : null;
    }
    const hasPw = data.smtpPassword !== undefined ? !!data.smtpPassword : !!row.smtpPassword;
    if (host && (!user || !hasPw)) throw new ApiError(400, "Email server needs the username and password too");
    if (!host) { data.smtpUser = null; data.smtpPassword = null; }
  }
  if (authMethods !== undefined) {
    if (!["EMAIL", "PHONE", "BOTH"].includes(authMethods)) throw new ApiError(400, "Sign-in method must be Email, Phone or Both");
    data.authMethods = authMethods;
  }

  if (events && typeof events === "object") {
    const next = { ...(row.events || {}) };
    for (const key of Object.keys(EVENTS)) {
      if (!events[key]) continue;
      const cur = eventConfig(row, key);
      next[key] = {
        email: events[key].email !== undefined ? !!events[key].email : cur.email,
        sms: events[key].sms !== undefined ? !!events[key].sms : cur.sms,
        templateId: events[key].templateId !== undefined ? String(events[key].templateId).trim().slice(0, 60) : cur.templateId,
      };
    }
    data.events = next;
  }

  // SMS needs MSG91 to be ready; email can never all be switched off for nothing to go anywhere is fine, but SMS without setup is a mistake
  const finalEnabled = data.msg91Enabled !== undefined ? data.msg91Enabled : row.msg91Enabled;
  const finalKey = data.msg91AuthKey !== undefined ? data.msg91AuthKey : row.msg91AuthKey;
  const finalEvents = data.events || row.events || {};
  const smsOn = Object.keys(EVENTS).filter((k) => ({ email: true, sms: false, templateId: "", ...(finalEvents[k] || {}) }).sms);
  if (smsOn.length) {
    if (!finalEnabled || !finalKey) throw new ApiError(400, "To send SMS, switch MSG91 on and enter the Auth key first");
    const missing = smsOn.filter((k) => !((finalEvents[k] || {}).templateId));
    if (missing.length) throw new ApiError(400, `Enter the MSG91 template ID for: ${missing.map((k) => EVENTS[k].label).join(", ")}`);
  }

  // The sign-in code (OTP) must go somewhere, and phone sign-in can only work over SMS
  const otpCfg = { email: true, sms: false, templateId: "", ...(finalEvents.AUTH_OTP || {}) };
  if (!otpCfg.email && !otpCfg.sms) throw new ApiError(400, "Sign-in codes (OTP) must go by Email, SMS or both. Tick at least one.");
  const methods = data.authMethods || row.authMethods || "EMAIL";
  if ((methods === "PHONE" || methods === "BOTH") && !otpCfg.sms) {
    throw new ApiError(400, "Phone sign-in sends the code by SMS. Tick SMS for the sign-in code, or choose Email only.");
  }

  const saved = await prisma.notificationSetting.update({ where: { id: "default" }, data });
  clearNotificationCache();
  clearEmailConfigCache();
  send(res, view(saved), "Saved");
});

// Sends one real SMS to check the keys + template
export const testSms = asyncHandler(async (req, res) => {
  const row = await getNotificationSetting();
  const event = String(req.body?.event || "");
  if (!EVENTS[event]) throw new ApiError(400, "Choose a message to test");
  if (!row.msg91AuthKey) throw new ApiError(400, "Save the MSG91 Auth key first");
  const cfg = eventConfig(row, event);
  if (!cfg.templateId) throw new ApiError(400, "Save a template ID for this message first");
  const mobile = normalizePhone(req.body?.phone, row.countryCode || "91");
  if (!mobile) throw new ApiError(400, "Enter a valid mobile number");
  const vars = Object.fromEntries(EVENTS[event].vars.map((v) => [v, v === "name" ? "Test" : v === "amount" ? "999" : `TEST-${v}`]));
  try {
    await sendMsg91({ authKey: decrypt(row.msg91AuthKey), templateId: cfg.templateId, mobile, vars });
  } catch (e) {
    throw new ApiError(502, e.message);
  }
  send(res, { to: mobile }, "Test SMS sent");
});

export const notificationLog = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(50, parseInt(req.query.limit) || 10);
  const where = ["SENT", "FAILED", "SKIPPED"].includes(req.query.status) ? { status: req.query.status } : {};
  const [items, total] = await Promise.all([
    prisma.notificationLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * limit, take: limit }),
    prisma.notificationLog.count({ where }),
  ]);
  send(res, { items: items.map(({ payload, ...l }) => ({ ...l, canRetry: l.status === "FAILED" && !!payload })), pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) } }, "OK");
});

// Send a failed message again right now
export const retryOne = asyncHandler(async (req, res) => {
  const r = await retryNotification(req.params.id);
  if (!r.ok) throw new ApiError(400, r.reason || "Could not send it again");
  send(res, null, "Sent");
});

export const retryAllFailed = asyncHandler(async (req, res) => {
  const r = await runNotificationRetries({ force: true, limit: 50 });
  send(res, { ...r, maxAttempts: MAX_ATTEMPTS }, `Tried ${r.tried}, sent ${r.sent}`);
});

// Sends one real email with the saved email settings
export const testEmail = asyncHandler(async (req, res) => {
  const to = String(req.body?.to || "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) throw new ApiError(400, "Enter a valid email address");
  clearEmailConfigCache();
  try {
    const r = await sendTestEmail(to);
    send(res, { to, from: r.from }, "Test email sent");
  } catch (e) {
    throw new ApiError(502, e.message);
  }
});
