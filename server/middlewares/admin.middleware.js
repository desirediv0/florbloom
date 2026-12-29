import jwt from "jsonwebtoken";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { prisma } from "../config/db.js";

// Verify admin JWT token
export const verifyAdminJWT = asyncHandler(async (req, res, next) => {
  // already verified by the central access guard for this request
  if (req.adminVerified && req.admin) return next();

  try {
    const token =
      req.cookies?.adminToken ||
      req.headers?.authorization?.replace("Bearer ", "") ||
      req.query?.adminToken;

    if (!token) {
      throw new ApiError(401, "Admin authentication required");
    }

    const decoded = jwt.verify(token, process.env.ADMIN_JWT_SECRET);

    const admin = await prisma.admin.findUnique({
      where: { id: decoded.id },
      include: {
        permissions: true,
      },
    });

    if (!admin) {
      throw new ApiError(401, "Invalid token or admin not found");
    }

    if (!admin.isActive) {
      // 401 so the admin panel signs the user out straight away
      throw new ApiError(401, "Your account has been deactivated");
    }

    // Attach admin data to request
    req.admin = {
      id: admin.id,
      email: admin.email,
      firstName: admin.firstName,
      lastName: admin.lastName,
      role: admin.role,
      permissions: admin.permissions.map((p) => `${p.resource}:${p.action}`),
    };

    req.adminVerified = true;
    next();
  } catch (error) {
    if (error instanceof ApiError) throw error; // keep the real 401 / 403 status
    console.error("Admin verification error:", error);
    if (error.name === "JsonWebTokenError") {
      throw new ApiError(401, "Invalid token");
    } else if (error.name === "TokenExpiredError") {
      throw new ApiError(401, "Token expired");
    }
    throw new ApiError(500, `Authentication error: ${error.message}`);
  }
});

// Check if admin has specific permission
export const hasPermission = (resource, action) => {
  return asyncHandler(async (req, res, next) => {
    // Super admins bypass permission checks
    if (req.admin.role === "SUPER_ADMIN") {
      return next();
    }

    // The central page guard (adminAccessGuard) already approved this request for the
    // page the URL belongs to, so the older per-route resource name is not needed.
    if (req.adminAccess?.passed) {
      return next();
    }

    const permissionString = `${resource}:${action}`;

    if (!req.admin.permissions.includes(permissionString)) {
      throw new ApiError(403, "Insufficient permissions");
    }

    next();
  });
};

// Check if admin has one of the specified roles
export const hasRole = (roles) => {
  return asyncHandler(async (req, res, next) => {
    if (!Array.isArray(roles)) {
      roles = [roles];
    }

    if (!roles.includes(req.admin.role)) {
      throw new ApiError(403, "Insufficient role permissions");
    }

    next();
  });
};
