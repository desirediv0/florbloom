import express from "express";
import { verifyAdminJWT } from "../middlewares/admin.middleware.js";
import {
  getCourierSettings, updateCourierSettings, testCourier, setDefaultCourier, enabledCouriers,
  bookShipment, orderTracking, cancelShipment, downloadLabel,
} from "../controllers/admin.courier.controller.js";

// Mounted at /api/admin/couriers. /settings and /default need the "settings" permission,
// the order actions need "orders" (see utils/adminAccess.js).
const router = express.Router();
router.use(verifyAdminJWT);
router.get("/settings", getCourierSettings);
router.put("/settings/:provider", updateCourierSettings);
router.post("/settings/:provider/test", testCourier);
router.put("/default", setDefaultCourier);
router.get("/enabled", enabledCouriers);
router.post("/orders/:orderId/book", bookShipment);
router.get("/orders/:orderId/tracking", orderTracking);
router.post("/orders/:orderId/cancel", cancelShipment);
router.get("/orders/:orderId/label/download", downloadLabel);
export default router;
