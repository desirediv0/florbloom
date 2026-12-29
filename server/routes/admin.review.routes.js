import express from "express";
import {
  getReviews,
  getReviewById,
  updateReview,
  deleteReview,
  replyToReview,
  getReviewStats,
  createAdminReview,
} from "../controllers/admin.review.controller.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiResponsive } from "../utils/ApiResponsive.js";
import { getReviewEmail, saveReviewEmail } from "../utils/reviewEmail.js";
import { uploadFiles } from "../middlewares/multer.middlerware.js";
import {
  verifyAdminJWT,
  hasPermission,
} from "../middlewares/admin.middleware.js";

const router = express.Router();

// Admin Review Management Routes
// GET all reviews with pagination and filtering
router.get(
  "/reviews",
  verifyAdminJWT,
  hasPermission("reviews", "read"),
  getReviews
);

// POST: add a review from the admin panel (on behalf of a customer)
router.post(
  "/reviews",
  verifyAdminJWT,
  hasPermission("reviews", "create"),
  uploadFiles.array("images", 5),
  createAdminReview
);

// When the review email goes out, and its text
router.get("/review-email", verifyAdminJWT, hasPermission("reviews", "read"), asyncHandler(async (req, res) => {
  res.json(new ApiResponsive(200, await getReviewEmail(), "Review email settings fetched"));
}));
router.put("/review-email", verifyAdminJWT, hasPermission("reviews", "update"), asyncHandler(async (req, res) => {
  res.json(new ApiResponsive(200, await saveReviewEmail(req.body), "Review email saved"));
}));

// GET review stats for dashboard
router.get(
  "/review-stats",
  verifyAdminJWT,
  hasPermission("reviews", "read"),
  getReviewStats
);

// GET a single review by ID
router.get(
  "/reviews/:reviewId",
  verifyAdminJWT,
  hasPermission("reviews", "read"),
  getReviewById
);

// UPDATE a review - change status, add admin comment
router.patch(
  "/reviews/:reviewId",
  verifyAdminJWT,
  hasPermission("reviews", "update"),
  updateReview
);

// DELETE a review
router.delete(
  "/reviews/:reviewId",
  verifyAdminJWT,
  hasPermission("reviews", "delete"),
  deleteReview
);

// POST a reply to a review
router.post(
  "/reviews/:reviewId/reply",
  verifyAdminJWT,
  hasPermission("reviews", "update"),
  replyToReview
);

export default router;
