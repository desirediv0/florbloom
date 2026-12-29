import express from "express";
import {
  addPincodes, addSlot, deleteLimit, deletePincode, deleteSlot, getDeliverySettings,
  setLimit, updateMethod, updatePincode, updateSlot,
} from "../controllers/delivery.controller.js";
import { verifyAdminJWT, hasPermission } from "../middlewares/admin.middleware.js";

const router = express.Router();
const allow = (action) => [verifyAdminJWT, hasPermission("delivery", action)];

router.get("/delivery", allow("read"), getDeliverySettings);
router.post("/delivery/pincodes", allow("create"), addPincodes);
router.patch("/delivery/pincodes/:id", allow("update"), updatePincode);
router.delete("/delivery/pincodes/:id", allow("delete"), deletePincode);
router.patch("/delivery/methods/:id", allow("update"), updateMethod);
router.post("/delivery/slots", allow("create"), addSlot);
router.patch("/delivery/slots/:id", allow("update"), updateSlot);
router.delete("/delivery/slots/:id", allow("delete"), deleteSlot);
router.post("/delivery/limits", allow("create"), setLimit);
router.delete("/delivery/limits/:id", allow("delete"), deleteLimit);

export default router;
