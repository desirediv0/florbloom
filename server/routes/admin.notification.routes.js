import express from "express";
import { verifyAdminJWT } from "../middlewares/admin.middleware.js";
import { getNotificationSettings, saveNotificationSettings, testSms, notificationLog, retryOne, retryAllFailed, testEmail } from "../controllers/notification.controller.js";

// Mounted at /api/admin/notifications. Needs the "settings" permission (utils/adminAccess.js).
const router = express.Router();
router.use(verifyAdminJWT);
router.get("/", getNotificationSettings);
router.put("/", saveNotificationSettings);
router.post("/test-sms", testSms);
router.post("/test-email", testEmail);
router.get("/log", notificationLog);
router.post("/log/:id/retry", retryOne);
router.post("/retry-failed", retryAllFailed);
export default router;
