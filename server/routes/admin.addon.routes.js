import express from "express";
import { getAdminAddOns, setAdminAddOns } from "../controllers/addon.controller.js";
import { verifyAdminJWT, hasPermission } from "../middlewares/admin.middleware.js";

const router = express.Router();

router.get("/add-ons", verifyAdminJWT, hasPermission("products", "read"), getAdminAddOns);
router.put("/add-ons", verifyAdminJWT, hasPermission("products", "update"), setAdminAddOns);

export default router;
