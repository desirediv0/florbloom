import { prisma } from "../config/db.js";
import { ApiError } from "../utils/ApiError.js";
import { verifyAdminJWT } from "./admin.middleware.js";
import { PAGE_BY_KEY, actionFromMethod, resolveAdminResource } from "../utils/adminAccess.js";
import {
  UUID,
  logAdminActivity,
  pickId,
  pickLabel,
  sanitizeDetails,
} from "../utils/adminActivity.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const ACTION_BY_METHOD = { POST: "CREATE", PUT: "UPDATE", PATCH: "UPDATE", DELETE: "DELETE" };
const VERB = { read: "view", create: "add to", update: "edit", delete: "delete from" };

const fallbackResource = (sub) => (sub.split("/").filter(Boolean)[0] || "admin").replace(/-/g, "_");

/**
 * Records every change an admin makes (add / edit / delete) and every blocked attempt.
 * Reads (GET) are not logged — they would drown the report.
 */
function attachActivityLogger(req, res, sub) {
  let responseBody;
  const originalJson = res.json.bind(res);
  res.json = (body) => {
    responseBody = body;
    return originalJson(body);
  };

  res.on("finish", async () => {
    const admin = req.admin;
    if (!admin) return;
    const status = res.statusCode;
    const denied = status === 403;
    if (status >= 400 && !denied) return;

    const resource = resolveAdminResource(sub) || fallbackResource(sub);
    let action = denied ? "DENIED" : ACTION_BY_METHOD[req.method];
    if (!denied && sub.endsWith("/reset-password")) action = "UPDATE";
    if (!action) return;

    const entityId = (sub.match(UUID) || [])[0] || pickId(responseBody?.data);
    let entityName = pickLabel(req.body) || pickLabel(responseBody?.data);
    let description;

    // Admin-management actions get plain-English descriptions
    if (!denied && resource === "team" && sub.startsWith("/team/admins")) {
      const targetId = (sub.match(UUID) || [])[0];
      if (targetId && !entityName) {
        const target = await prisma.admin.findUnique({ where: { id: targetId }, select: { email: true } }).catch(() => null);
        entityName = target?.email;
      }
      const who = entityName || "an admin";
      if (req.method === "POST" && sub.endsWith("/reset-password")) description = `Reset the password of ${who}`;
      else if (req.method === "POST") description = `Created admin account: ${who}`;
      else if (req.method === "DELETE") description = `Deleted admin account: ${who}`;
      else if (req.body?.permissions !== undefined) description = `Changed page access for ${who}`;
      else if (req.body?.isActive === false) description = `Deactivated admin: ${who}`;
      else if (req.body?.isActive === true) description = `Activated admin: ${who}`;
      else description = `Edited admin: ${who}`;
    }

    logAdminActivity({
      admin,
      action,
      resource,
      entityId,
      entityName,
      req,
      statusCode: status,
      description,
      details: sanitizeDetails(req.body),
    });
  });
}

/**
 * Central page-permission check for ALL /api/admin/* routes.
 *   - looks up which admin page the URL belongs to (see utils/adminAccess.js)
 *   - Super Admins pass; others need "<page>:<action>" (create OR update for POST)
 *   - URLs that don't belong to a catalog page keep their existing route-level checks
 */
export const adminAccessGuard = (req, res, next) => {
  if (req.method === "OPTIONS") return next();
  const sub = req.path;
  if (sub === "/login") return next();

  if (!SAFE_METHODS.has(req.method)) attachActivityLogger(req, res, sub);

  const resource = resolveAdminResource(sub);
  if (!resource) return next();

  verifyAdminJWT(req, res, (err) => {
    if (err) return next(err);

    if (req.admin.role === "SUPER_ADMIN") {
      req.adminAccess = { resource, passed: true };
      return next();
    }

    const wanted = actionFromMethod(req.method, true).split("|");
    const allowed = wanted.some((action) => req.admin.permissions.includes(`${resource}:${action}`));
    if (!allowed) {
      const label = PAGE_BY_KEY[resource]?.label || resource;
      return next(new ApiError(403, `You don't have permission to ${VERB[wanted[0]] || "use"} ${label}`));
    }

    req.adminAccess = { resource, passed: true };
    next();
  });
};
