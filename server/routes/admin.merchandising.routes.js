import express from "express";
import { createBadge, deleteBadge, getAdminBadges, setProductBadges, updateBadge } from "../controllers/badge.controller.js";
import { getAdminPersonalisation, setPersonalisation } from "../controllers/personalisation.controller.js";
import { getAdminPopularSearches, setPopularSearches } from "../controllers/search.controller.js";
import { verifyAdminJWT, hasPermission } from "../middlewares/admin.middleware.js";

const router = express.Router();
const allow = (action) => [verifyAdminJWT, hasPermission("products", action)];

router.get("/badges", allow("read"), getAdminBadges);
router.post("/badges", allow("create"), createBadge);
router.put("/badges/products", allow("update"), setProductBadges);
router.patch("/badges/:id", allow("update"), updateBadge);
router.delete("/badges/:id", allow("delete"), deleteBadge);

router.get("/personalisation", allow("read"), getAdminPersonalisation);
router.put("/personalisation", allow("update"), setPersonalisation);

router.get("/popular-searches", allow("read"), getAdminPopularSearches);
router.put("/popular-searches", allow("update"), setPopularSearches);

export default router;
