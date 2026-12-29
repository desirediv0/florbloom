import bcrypt from "bcrypt";
import { prisma } from "../config/db.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponsive } from "../utils/ApiResponsive.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ADMIN_PAGES, EXTRA_LABELS, PAGE_BY_KEY, sanitizePermissions } from "../utils/adminAccess.js";

// Everything here is Super Admin only (enforced in the routes with hasRole).

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

const publicAdmin = (admin, activityCount = 0) => {
  const permissions = (admin.permissions || []).map((p) => `${p.resource}:${p.action}`);
  const pages = [...new Set((admin.permissions || []).filter((p) => p.action === "read").map((p) => p.resource))];
  return {
    id: admin.id,
    email: admin.email,
    firstName: admin.firstName,
    lastName: admin.lastName,
    role: admin.role,
    isActive: admin.isActive,
    lastLogin: admin.lastLogin,
    createdAt: admin.createdAt,
    permissions,
    pageCount: admin.role === "SUPER_ADMIN" ? ADMIN_PAGES.length : pages.length,
    activityCount,
  };
};

const assertPassword = (password) => {
  if (typeof password !== "string" || password.length < MIN_PASSWORD) {
    throw new ApiError(400, `Password must be at least ${MIN_PASSWORD} characters`);
  }
};

/** Pages + actions a Super Admin can hand out (drives the permission screen). */
export const getAccessCatalog = asyncHandler(async (req, res) => {
  res.status(200).json(new ApiResponsive(200, { pages: ADMIN_PAGES }, "Access catalog"));
});

export const listAdmins = asyncHandler(async (req, res) => {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const [admins, counts] = await Promise.all([
    prisma.admin.findMany({ include: { permissions: true }, orderBy: { createdAt: "asc" } }),
    prisma.adminActivityLog.groupBy({
      by: ["adminId"],
      where: { createdAt: { gte: since }, action: { in: ["CREATE", "UPDATE", "DELETE"] } },
      _count: { _all: true },
    }),
  ]);
  const countByAdmin = Object.fromEntries(counts.map((c) => [c.adminId, c._count._all]));
  res.status(200).json(
    new ApiResponsive(
      200,
      { admins: admins.map((a) => publicAdmin(a, countByAdmin[a.id] || 0)) },
      "Admins fetched successfully"
    )
  );
});

export const getAdmin = asyncHandler(async (req, res) => {
  const admin = await prisma.admin.findUnique({
    where: { id: req.params.adminId },
    include: { permissions: true },
  });
  if (!admin) throw new ApiError(404, "Admin not found");
  res.status(200).json(new ApiResponsive(200, { admin: publicAdmin(admin) }, "Admin fetched successfully"));
});

export const createAdmin = asyncHandler(async (req, res) => {
  const firstName = String(req.body.firstName || "").trim();
  const lastName = String(req.body.lastName || "").trim();
  const email = String(req.body.email || "").trim().toLowerCase();
  const { password } = req.body;

  if (!firstName) throw new ApiError(400, "First name is required");
  if (!EMAIL_RE.test(email)) throw new ApiError(400, "Enter a valid email address");
  assertPassword(password);

  const exists = await prisma.admin.findUnique({ where: { email } });
  if (exists) throw new ApiError(409, "An admin with this email already exists");

  const permissions = sanitizePermissions(req.body.permissions);
  const hashed = await bcrypt.hash(password, 10);

  const admin = await prisma.$transaction(async (tx) => {
    const created = await tx.admin.create({
      data: { email, password: hashed, firstName, lastName: lastName || "-", role: "ADMIN" },
    });
    if (permissions.length) {
      await tx.permission.createMany({
        data: permissions.map((p) => ({ adminId: created.id, resource: p.resource, action: p.action })),
      });
    }
    return tx.admin.findUnique({ where: { id: created.id }, include: { permissions: true } });
  });

  res.status(201).json(new ApiResponsive(201, { admin: publicAdmin(admin) }, "Admin created successfully"));
});

export const updateAdmin = asyncHandler(async (req, res) => {
  const { adminId } = req.params;
  const target = await prisma.admin.findUnique({ where: { id: adminId } });
  if (!target) throw new ApiError(404, "Admin not found");

  const isSelf = adminId === req.admin.id;
  const isSuper = target.role === "SUPER_ADMIN";

  const data = {};
  if (req.body.firstName !== undefined) {
    const v = String(req.body.firstName).trim();
    if (!v) throw new ApiError(400, "First name is required");
    data.firstName = v;
  }
  if (req.body.lastName !== undefined) data.lastName = String(req.body.lastName).trim() || "-";
  if (req.body.email !== undefined) {
    const email = String(req.body.email).trim().toLowerCase();
    if (!EMAIL_RE.test(email)) throw new ApiError(400, "Enter a valid email address");
    if (email !== target.email) {
      const taken = await prisma.admin.findUnique({ where: { email } });
      if (taken) throw new ApiError(409, "An admin with this email already exists");
      data.email = email;
    }
  }
  if (req.body.isActive !== undefined) {
    if ((isSelf || isSuper) && req.body.isActive === false) {
      throw new ApiError(400, "You cannot deactivate a Super Admin or your own account");
    }
    data.isActive = !!req.body.isActive;
  }

  const replacePermissions = req.body.permissions !== undefined;
  if (replacePermissions && isSuper) {
    throw new ApiError(400, "A Super Admin always has access to everything");
  }
  const permissions = replacePermissions ? sanitizePermissions(req.body.permissions) : null;

  const admin = await prisma.$transaction(async (tx) => {
    if (Object.keys(data).length) await tx.admin.update({ where: { id: adminId }, data });
    if (permissions) {
      await tx.permission.deleteMany({ where: { adminId } });
      if (permissions.length) {
        await tx.permission.createMany({
          data: permissions.map((p) => ({ adminId, resource: p.resource, action: p.action })),
        });
      }
    }
    return tx.admin.findUnique({ where: { id: adminId }, include: { permissions: true } });
  });

  res.status(200).json(new ApiResponsive(200, { admin: publicAdmin(admin) }, "Admin updated successfully"));
});

export const resetAdminPassword = asyncHandler(async (req, res) => {
  const { adminId } = req.params;
  const target = await prisma.admin.findUnique({ where: { id: adminId } });
  if (!target) throw new ApiError(404, "Admin not found");
  assertPassword(req.body.password);

  await prisma.admin.update({
    where: { id: adminId },
    data: { password: await bcrypt.hash(req.body.password, 10) },
  });
  res.status(200).json(new ApiResponsive(200, {}, "Password updated successfully"));
});

export const removeAdmin = asyncHandler(async (req, res) => {
  const { adminId } = req.params;
  if (adminId === req.admin.id) throw new ApiError(400, "You cannot delete your own account");

  const target = await prisma.admin.findUnique({ where: { id: adminId } });
  if (!target) throw new ApiError(404, "Admin not found");
  if (target.role === "SUPER_ADMIN") throw new ApiError(400, "A Super Admin cannot be deleted here");

  try {
    await prisma.admin.delete({ where: { id: adminId } });
  } catch (error) {
    if (error.code === "P2003") {
      throw new ApiError(409, "This admin has content linked to their account. Deactivate them instead.");
    }
    throw error;
  }
  res.status(200).json(new ApiResponsive(200, {}, "Admin deleted successfully"));
});

// -------------------------------- Activity report --------------------------------

const startOfDay = (d) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};

export const getActivityLog = asyncHandler(async (req, res) => {
  const { adminId = "", action = "", resource = "", from = "", to = "", search = "" } = req.query;
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 25));

  const range = {};
  if (from) {
    const d = new Date(from);
    if (!isNaN(d)) range.gte = startOfDay(d);
  }
  if (to) {
    const d = new Date(to);
    if (!isNaN(d)) {
      const end = startOfDay(d);
      end.setDate(end.getDate() + 1); // include the whole "to" day
      range.lt = end;
    }
  }
  const term = String(search).trim();

  const where = {
    ...(adminId && { adminId }),
    ...(action && { action }),
    ...(resource && { resource }),
    ...(Object.keys(range).length && { createdAt: range }),
    ...(term && {
      OR: [
        { description: { contains: term, mode: "insensitive" } },
        { entityName: { contains: term, mode: "insensitive" } },
        { adminName: { contains: term, mode: "insensitive" } },
        { adminEmail: { contains: term, mode: "insensitive" } },
      ],
    }),
  };

  const [logs, total] = await Promise.all([
    prisma.adminActivityLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.adminActivityLog.count({ where }),
  ]);

  res.status(200).json(
    new ApiResponsive(
      200,
      { logs, pagination: { total, page, limit, pages: Math.ceil(total / limit) } },
      "Activity fetched successfully"
    )
  );
});

export const getActivitySummary = asyncHandler(async (req, res) => {
  const now = new Date();
  const today = startOfDay(now);
  const weekAgo = new Date(today);
  weekAgo.setDate(weekAgo.getDate() - 6);
  const changes = { in: ["CREATE", "UPDATE", "DELETE"] };

  const [todayChanges, weekChanges, byAction, byAdmin, activeToday, deniedWeek, resources] = await Promise.all([
    prisma.adminActivityLog.count({ where: { createdAt: { gte: today }, action: changes } }),
    prisma.adminActivityLog.count({ where: { createdAt: { gte: weekAgo }, action: changes } }),
    prisma.adminActivityLog.groupBy({
      by: ["action"],
      where: { createdAt: { gte: weekAgo } },
      _count: { _all: true },
    }),
    prisma.adminActivityLog.groupBy({
      by: ["adminId", "adminName", "adminEmail"],
      where: { createdAt: { gte: weekAgo } },
      _count: { _all: true },
      orderBy: { _count: { adminId: "desc" } },
      take: 8,
    }),
    prisma.adminActivityLog.findMany({
      where: { createdAt: { gte: today } },
      distinct: ["adminId"],
      select: { adminId: true },
    }),
    prisma.adminActivityLog.count({ where: { createdAt: { gte: weekAgo }, action: "DENIED" } }),
    prisma.adminActivityLog.findMany({
      distinct: ["resource"],
      select: { resource: true, resourceLabel: true },
    }),
  ]);

  res.status(200).json(
    new ApiResponsive(
      200,
      {
        todayChanges,
        weekChanges,
        activeToday: activeToday.length,
        deniedWeek,
        byAction: Object.fromEntries(byAction.map((a) => [a.action, a._count._all])),
        byAdmin: byAdmin.map((a) => ({
          adminId: a.adminId,
          name: a.adminName,
          email: a.adminEmail,
          count: a._count._all,
        })),
        // for the "page" filter: everything that appears in the log
        resources: resources
          .map((r) => ({
            key: r.resource,
            label: PAGE_BY_KEY[r.resource]?.label || EXTRA_LABELS[r.resource] || r.resourceLabel || r.resource,
          }))
          .sort((a, b) => a.label.localeCompare(b.label)),
      },
      "Activity summary"
    )
  );
});
