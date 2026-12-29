import express from "express";
import { verifyAdminJWT } from "../middlewares/admin.middleware.js";
import { uploadFiles } from "../middlewares/multer.middlerware.js";
import {
  adminCreatePost,
  adminDeletePost,
  adminGetPost,
  adminListPosts,
  adminUpdatePost,
  adminUploadImage,
  categoryAdmin,
  tagAdmin,
} from "../controllers/blog.controller.js";

// Mounted at /api/admin/blog-cms. Page permission ("blog": read/create/update/delete) is
// enforced centrally by adminAccessGuard (see utils/adminAccess.js).
const router = express.Router();
router.use(verifyAdminJWT);

router.get("/posts", adminListPosts);
router.get("/posts/:id", adminGetPost);
router.post("/posts", adminCreatePost);
router.put("/posts/:id", adminUpdatePost);
router.delete("/posts/:id", adminDeletePost);

router.post("/upload-image", uploadFiles.single("image"), adminUploadImage);

router.get("/categories", categoryAdmin.list);
router.post("/categories", categoryAdmin.create);
router.put("/categories/:id", categoryAdmin.update);
router.delete("/categories/:id", categoryAdmin.remove);

router.get("/tags", tagAdmin.list);
router.post("/tags", tagAdmin.create);
router.put("/tags/:id", tagAdmin.update);
router.delete("/tags/:id", tagAdmin.remove);

export default router;
