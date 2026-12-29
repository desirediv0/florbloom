import express from "express";
import { verifyAdminJWT, hasRole } from "../middlewares/admin.middleware.js";
import {
  createAdmin,
  getAccessCatalog,
  getActivityLog,
  getActivitySummary,
  getAdmin,
  listAdmins,
  removeAdmin,
  resetAdminPassword,
  updateAdmin,
} from "../controllers/admin.team.controller.js";

const router = express.Router();

// Everything under /api/admin/team is for Super Admins only
router.use(verifyAdminJWT, hasRole("SUPER_ADMIN"));

router.get("/catalog", getAccessCatalog);

router.get("/admins", listAdmins);
router.post("/admins", createAdmin);
router.get("/admins/:adminId", getAdmin);
router.patch("/admins/:adminId", updateAdmin);
router.post("/admins/:adminId/reset-password", resetAdminPassword);
router.delete("/admins/:adminId", removeAdmin);

router.get("/activity", getActivityLog);
router.get("/activity/summary", getActivitySummary);

export default router;
