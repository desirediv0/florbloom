import express from "express";
import {
  registerUser,
  loginUser,
  guestCheckoutInit,
  guestCheckoutVerifyOtp,
  logoutUser,
  refreshAccessToken,
  verifyEmail,
  forgotPassword,
  resetPassword,
  changePassword,
  getCurrentUser,
  updateUserProfile,
  addUserAddress,
  updateUserAddress,
  deleteUserAddress,
  getUserAddresses,
  setDefaultAddress,
  addToWishlist,
  removeFromWishlist,
  getUserWishlist,
  getUserOrders,
  getOrderDetails,
  cancelOrder,
  requestAccountDeletion,
  confirmAccountDeletion,
  getUserReviews,
  addReview,
  updateReview,
  deleteReview,
  resendVerificationEmail,
  verifyOtp,
} from "../controllers/user.controller.js";
import { getAuthConfig, sendPhoneOtp, verifyPhoneOtp } from "../controllers/phoneAuth.controller.js";
import { verifyJWTToken } from "../middlewares/auth.middleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiResponsive } from "../utils/ApiResponsive.js";
import { prisma } from "../config/db.js";
import { getVouchers } from "../utils/couponCustomer.js";
import { addReminder, changeReminder, deleteReminder, listReminders } from "../utils/reminders.js";
import { uploadFiles } from "../middlewares/multer.middlerware.js";
import otpRateLimiter, { loginRateLimiter } from "../middlewares/rateLimiter.js";

const router = express.Router();

// Auth routes
// Apply otpRateLimiter to endpoints that generate or resend OTPs / reset links
router.post("/register", otpRateLimiter, registerUser);
router.post("/login", loginRateLimiter, loginUser);
router.get("/auth-config", getAuthConfig);
router.post("/phone/send-otp", otpRateLimiter, sendPhoneOtp);
router.post("/phone/verify-otp", loginRateLimiter, verifyPhoneOtp);
// Guest checkout, straight from the checkout form. New email -> account created
// and signed in immediately. Email matching an existing account -> a code is
// sent to that account and verify-otp signs in. Rate-limited.
router.post("/guest-checkout/init", otpRateLimiter, guestCheckoutInit);
router.post("/guest-checkout/verify-otp", otpRateLimiter, guestCheckoutVerifyOtp);
router.post("/logout", logoutUser);
router.post("/refresh-token", refreshAccessToken);
router.get("/verify-email/:token", verifyEmail); // legacy link-based, kept for backward compatibility
router.post("/verify-otp", loginRateLimiter, verifyOtp);
router.post("/resend-verification", otpRateLimiter, resendVerificationEmail);
router.post("/forgot-password", otpRateLimiter, forgotPassword);
router.post("/reset-password/:token", resetPassword);
router.post("/change-password", verifyJWTToken, changePassword);

// Profile routes
router.get("/me", verifyJWTToken, getCurrentUser);
router.patch(
  "/update-profile",
  verifyJWTToken,
  uploadFiles.single("profileImage"),
  updateUserProfile
);
router.post(
  "/request-account-deletion",
  verifyJWTToken,
  requestAccountDeletion
);
router.get("/confirm-account-deletion/:token", confirmAccountDeletion);

// Address routes
router.get("/addresses", verifyJWTToken, getUserAddresses);
router.post("/addresses", verifyJWTToken, addUserAddress);
router.patch("/addresses/:addressId", verifyJWTToken, updateUserAddress);
router.patch("/addresses/:addressId/default", verifyJWTToken, setDefaultAddress);
router.delete("/addresses/:addressId", verifyJWTToken, deleteUserAddress);

// Coupons given to this customer's email
router.get("/vouchers", verifyJWTToken, asyncHandler(async (req, res) => {
  res.json(new ApiResponsive(200, { vouchers: await getVouchers(req.user, prisma) }, "Vouchers fetched"));
}));

// Birthdays and anniversaries the customer gets an email about
router.get("/reminders", verifyJWTToken, asyncHandler(async (req, res) => {
  res.json(new ApiResponsive(200, await listReminders(req.user), "Reminders fetched"));
}));
router.post("/reminders", verifyJWTToken, asyncHandler(async (req, res) => {
  res.status(201).json(new ApiResponsive(201, { reminder: await addReminder(req.user.id, req.body) }, "Reminder saved"));
}));
router.patch("/reminders/:id", verifyJWTToken, asyncHandler(async (req, res) => {
  res.json(new ApiResponsive(200, { reminder: await changeReminder(req.user.id, req.params.id, req.body) }, "Reminder saved"));
}));
router.delete("/reminders/:id", verifyJWTToken, asyncHandler(async (req, res) => {
  await deleteReminder(req.user.id, req.params.id);
  res.json(new ApiResponsive(200, {}, "Reminder deleted"));
}));

// Wishlist routes
router.get("/wishlist", verifyJWTToken, getUserWishlist);
router.post("/wishlist", verifyJWTToken, addToWishlist);
router.delete("/wishlist/:wishlistItemId", verifyJWTToken, removeFromWishlist);

// Order routes
router.get("/orders", verifyJWTToken, getUserOrders);
router.get("/orders/:orderId", verifyJWTToken, getOrderDetails);
router.post("/orders/:orderId/cancel", verifyJWTToken, cancelOrder);

// Review routes
router.get("/reviews", verifyJWTToken, getUserReviews);
router.post("/reviews", verifyJWTToken, uploadFiles.array("images", 5), addReview);
router.patch("/reviews/:reviewId", verifyJWTToken, updateReview);
router.delete("/reviews/:reviewId", verifyJWTToken, deleteReview);

export default router;
