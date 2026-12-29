import express from "express";
import {
  adminAddPlan, adminCancel, adminDeletePlan, adminList, adminSavePlan, adminSaveSettings, adminSchedule, adminSetup, adminSetVisit,
} from "../controllers/subscription.controller.js";
import { hasPermission, verifyAdminJWT } from "../middlewares/admin.middleware.js";
import { uploadFiles } from "../middlewares/multer.middlerware.js";

const router = express.Router();
const allow = (action) => [verifyAdminJWT, hasPermission("orders", action)];

router.get("/", allow("read"), adminList);
router.get("/setup", allow("read"), adminSetup);
router.get("/schedule", allow("read"), adminSchedule);
router.put("/settings", allow("update"), adminSaveSettings);
router.post("/plans", allow("create"), uploadFiles.single("image"), adminAddPlan);
router.patch("/plans/:id", allow("update"), uploadFiles.single("image"), adminSavePlan);
router.delete("/plans/:id", allow("delete"), adminDeletePlan);
router.patch("/visits/:id", allow("update"), adminSetVisit);
router.patch("/:id/cancel", allow("update"), adminCancel);

export default router;
