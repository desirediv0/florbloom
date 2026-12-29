import express from "express";
import { verifyAdminJWT } from "../middlewares/admin.middleware.js";
import { adminList, adminGet, adminCreate, adminUpdate, adminDelete } from "../controllers/seoPage.controller.js";

// Mounted at /api/admin/seo-pages. Permission ("blog") is enforced by adminAccessGuard.
const router = express.Router();
router.use(verifyAdminJWT);
router.get("/", adminList);
router.get("/:id", adminGet);
router.post("/", adminCreate);
router.put("/:id", adminUpdate);
router.delete("/:id", adminDelete);
export default router;
