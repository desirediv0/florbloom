import { prisma } from "../config/db.js";
import { EXTRA_LABELS, PAGE_BY_KEY } from "./adminAccess.js";

const SENSITIVE = /pass|token|secret|key|otp|card|cvv|authorization|credential|hash/i;
const LABEL_KEYS = ["name", "title", "code", "sku", "orderNumber", "email", "slug", "question", "subject"];
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

const VERB = { CREATE: "Created", UPDATE: "Updated", DELETE: "Deleted", LOGIN: "Logged in", DENIED: "Was blocked from changing" };

/** Request body without secrets / huge values, safe to store and show in the report. */
export function sanitizeDetails(body, depth = 0) {
  if (body === null || body === undefined) return undefined;
  if (typeof body === "string") return body.length > 200 ? body.slice(0, 200) + "…" : body;
  if (typeof body !== "object") return body;
  if (depth > 2) return "[…]";
  if (Array.isArray(body)) return body.slice(0, 10).map((v) => sanitizeDetails(v, depth + 1));
  const out = {};
  for (const [k, v] of Object.entries(body).slice(0, 30)) {
    out[k] = SENSITIVE.test(k) ? "[hidden]" : sanitizeDetails(v, depth + 1);
  }
  return out;
}

/** Find a human-readable name (product name, coupon code, …) in a body / response object. */
export function pickLabel(obj, depth = 0) {
  if (!obj || typeof obj !== "object" || depth > 2) return undefined;
  for (const key of LABEL_KEYS) {
    if (typeof obj[key] === "string" && obj[key].trim()) return obj[key].trim().slice(0, 120);
  }
  if (obj.firstName) return `${obj.firstName} ${obj.lastName || ""}`.trim();
  for (const v of Object.values(obj)) {
    if (v && typeof v === "object" && !Array.isArray(v)) {
      const found = pickLabel(v, depth + 1);
      if (found) return found;
    }
  }
  return undefined;
}

export function pickId(obj, depth = 0) {
  if (!obj || typeof obj !== "object" || depth > 2) return undefined;
  if (typeof obj.id === "string") return obj.id;
  for (const v of Object.values(obj)) {
    if (v && typeof v === "object" && !Array.isArray(v)) {
      const found = pickId(v, depth + 1);
      if (found) return found;
    }
  }
  return undefined;
}

// Only store details that fit comfortably; a huge payload is replaced by a marker.
const safeDetails = (details) => {
  if (!details || typeof details !== "object" || !Object.keys(details).length) return undefined;
  const text = JSON.stringify(details);
  return text.length > 4000 ? { note: "Details too large to store" } : details;
};

const clientIp = (req) =>
  (req.headers["x-forwarded-for"] || "").toString().split(",")[0].trim() || req.ip || req.socket?.remoteAddress || null;

/**
 * Write one row to the admin activity report. Never throws: a logging problem must
 * never break the admin's actual action.
 */
export async function logAdminActivity({
  admin,
  action,
  resource,
  entityId,
  entityName,
  req,
  statusCode,
  details,
  description,
}) {
  try {
    if (!admin?.email) return;
    const label = PAGE_BY_KEY[resource]?.label || EXTRA_LABELS[resource] || resource;
    const verb = VERB[action] || action;
    const text =
      description ||
      (action === "LOGIN"
        ? "Logged in"
        : `${verb} ${label}${entityName ? `: ${entityName}` : ""}`);

    await prisma.adminActivityLog.create({
      data: {
        adminId: admin.id || null,
        adminName: `${admin.firstName || ""} ${admin.lastName || ""}`.trim() || admin.email,
        adminEmail: admin.email,
        adminRole: admin.role || "ADMIN",
        action,
        resource,
        resourceLabel: label,
        entityId: entityId || null,
        entityName: entityName || null,
        description: text.slice(0, 300),
        method: req?.method || null,
        path: req ? (req.originalUrl || "").split("?")[0].slice(0, 300) : null,
        statusCode: statusCode ?? null,
        ipAddress: req ? clientIp(req) : null,
        userAgent: req?.headers?.["user-agent"]?.slice(0, 250) || null,
        details: safeDetails(details),
      },
    });
  } catch (error) {
    console.error("Admin activity log failed:", error.message);
  }
}

export { UUID };
