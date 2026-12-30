import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import Razorpay from "razorpay";
import { logger } from "./utils/logger.js";

// Routes
import userRoutes from "./routes/user.routes.js";
import partnerRoutes from "./routes/partner.routes.js";
import partnerAuthRoutes from "./routes/partner.auth.routes.js";
import adminPartnerRoutes from "./routes/admin.partner.routes.js";
import adminPartnerListRoutes from "./routes/admin.partner.list.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import adminProductRoutes from "./routes/admin.product.routes.js";
import adminOrderRoutes from "./routes/admin.order.routes.js";
import adminCategoryRoutes from "./routes/admin.category.routes.js";
import adminAttributeRoutes from "./routes/admin.attribute.routes.js";
import adminAttributeValueRoutes from "./routes/admin.attribute-value.routes.js";
import adminCouponRoutes from "./routes/admin.coupon.routes.js";
import adminContentRoutes from "./routes/admin.content.routes.js";
import adminReviewRoutes from "./routes/admin.review.routes.js";
import adminFaqRoutes from "./routes/admin.faq.routes.js";
import publicRoutes from "./routes/public.routes.js";
import cartRoutes from "./routes/cart.routes.js";
import paymentRoutes from "./routes/payment.routes.js";
import couponRoutes from "./routes/coupon.routes.js";
import contentRoutes from "./routes/content.routes.js";
import faqRoutes from "./routes/faq.routes.js";
import adminBrandRoutes from "./routes/admin.brand.routes.js";
import adminBannerRoutes from "./routes/admin.banner.routes.js";
import adminProductSectionRoutes from "./routes/admin.product-section.routes.js";
import adminSubCategoryRoutes from "./routes/admin.subcategory.routes.js";
import adminFlashSaleRoutes from "./routes/admin.flashsale.routes.js";
import referralRoutes from "./routes/referral.routes.js";
import adminReferralRoutes from "./routes/admin.referral.routes.js";
import returnRoutes from "./routes/return.routes.js";
import adminReturnRoutes from "./routes/admin.return.routes.js";
import adminMOQRoutes from "./routes/admin.moq.routes.js";
import adminTeamRoutes from "./routes/admin.team.routes.js";
import adminSeoPagesRoutes from "./routes/admin.seo-pages.routes.js";
import adminBlogRoutes from "./routes/admin.blog.routes.js";
import { adminAccessGuard } from "./middlewares/adminAccess.middleware.js";
import adminNotificationRoutes from "./routes/admin.notification.routes.js";
import adminQuickBooksRoutes from "./routes/admin.quickbooks.routes.js";
import { quickBooksCallback } from "./controllers/quickbooks.controller.js";
import adminPaymentGatewayRoutes from "./routes/admin.payment-gateway.routes.js";
import adminShiprocketRoutes from "./routes/admin.shiprocket.routes.js";
import { handleWebhook as shiprocketWebhook } from "./controllers/admin.shiprocket.controller.js";
import adminDelhiveryRoutes from "./routes/admin.delhivery.routes.js";
import adminCourierRoutes from "./routes/admin.courier.routes.js";
import { courierWebhook } from "./controllers/admin.courier.controller.js";
import { razorpayWebhook } from "./utils/paymentRecovery.js";
import webhooksDelhiveryRoutes from "./routes/webhooks.delhivery.routes.js";
import adminVideoReelRoutes from "./routes/admin.video-reel.routes.js";
import adminBundleRoutes from "./routes/admin.bundle.routes.js";
import bundleRoutes from "./routes/bundle.routes.js";
import adminSecretAccessRoutes from "./routes/admin.secretAccess.routes.js";
import secretAccessRoutes from "./routes/secretAccess.routes.js";
import adminProductQuizRoutes from "./routes/admin.product-quiz.routes.js";
import productQuizRoutes from "./routes/product-quiz.routes.js";
import adminEmailMarketingRoutes from "./routes/admin.email-marketing.routes.js";
import newsletterRoutes from "./routes/newsletter.routes.js";
import adminNewsletterRoutes from "./routes/admin.newsletter.routes.js";
import adminDeliveryRoutes from "./routes/admin.delivery.routes.js";
import subscriptionRoutes from "./routes/subscription.routes.js";
import adminSubscriptionRoutes from "./routes/admin.subscription.routes.js";
import adminMerchandisingRoutes from "./routes/admin.merchandising.routes.js";
import adminAddOnRoutes from "./routes/admin.addon.routes.js";
import adminCheckoutRecommendationRoutes from "./routes/admin.checkout-recommendation.routes.js";

const app = express();

/* -------------------- TRUST PROXY -------------------- */

// Required for rate limiters to work correctly behind Nginx/Cloudflare
app.set('trust proxy', 1);

/* -------------------- BASIC MIDDLEWARE -------------------- */

app.use(express.json({
  limit: '50mb',
  // Razorpay signs the exact text it sent
  verify: (req, _res, body) => { if (req.originalUrl.startsWith("/api/webhooks/razorpay")) req.rawBody = body; },
}));
app.use(express.urlencoded({ extended: false, limit: '50mb' }));
app.use(cookieParser());

/* -------------------- REQUEST LOGGER -------------------- */

app.use((req, res, next) => {
  logger(
    "REQUEST",
    `${req.method} ${req.originalUrl}`,
    `IP: ${req.ip}`
  );
  next();
});

/* -------------------- CORS -------------------- */

const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(",").map((o) => o.trim())
  : [];

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);

      if (
        allowedOrigins.includes(origin) ||
        process.env.NODE_ENV === "development"
      ) {
        callback(null, true);
      } else {
        const error = new Error("Not allowed by CORS");
        logger("ERROR", "CORS BLOCKED", origin);
        callback(error);
      }
    },
    credentials: true,
  })
);

app.options("*", cors());

/* -------------------- SECURITY HEADERS -------------------- */

app.use((req, res, next) => {
  res.header("Cache-Control", "no-store");
  res.header("X-Content-Type-Options", "nosniff");
  res.header("X-Frame-Options", "DENY");
  next();
});

/* -------------------- STATIC -------------------- */

app.use(express.static("public/upload"));

/* -------------------- RAZORPAY -------------------- */

let razorpay = null;

if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
  try {
    razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET,
    });

    logger("SUCCESS", "Razorpay Initialized from ENV");
  } catch (error) {
    logger("ERROR", "Razorpay Init Failed", error);
  }
} else {
  logger("INFO", "Razorpay using DB-based keys");
}

export { razorpay };

/* -------------------- ROUTES -------------------- */

app.use("/api/users", userRoutes);
app.use("/api/partner/auth", partnerAuthRoutes);
app.use("/api/partner", partnerRoutes);
// Central page-permission check + activity log for every /api/admin/* request
app.get("/api/quickbooks/callback", quickBooksCallback);
app.use("/api/admin", adminAccessGuard);
app.use("/api/admin/team", adminTeamRoutes);
app.use("/api/admin/blog-cms", adminBlogRoutes);
app.use("/api/admin/seo-pages", adminSeoPagesRoutes);
app.use("/api/admin", adminPartnerListRoutes);
app.use("/api/admin/partners", adminPartnerRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/admin", adminProductRoutes);
app.use("/api/admin", adminOrderRoutes);
app.use("/api/admin", adminCategoryRoutes);
app.use("/api/admin", adminAttributeRoutes);
app.use("/api/admin", adminAttributeValueRoutes);
app.use("/api/admin", adminCouponRoutes);
app.use("/api/admin", adminContentRoutes);
app.use("/api/admin", adminReviewRoutes);
app.use("/api/admin/faqs", adminFaqRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/payment", paymentRoutes);
app.use("/api/public", publicRoutes);
app.use("/api/coupons", couponRoutes);
app.use("/api/content", contentRoutes);
app.use("/api/faqs", faqRoutes);
app.use("/api/admin", adminBrandRoutes);
app.use("/api/admin", adminBannerRoutes);
app.use("/api/admin", adminProductSectionRoutes);
app.use("/api/admin", adminSubCategoryRoutes);
app.use("/api/admin/flash-sales", adminFlashSaleRoutes);
app.use("/api/referrals", referralRoutes);
app.use("/api/admin/referrals", adminReferralRoutes);
app.use("/api/returns", returnRoutes);
app.use("/api/admin/returns", adminReturnRoutes);
app.use("/api/admin", adminMOQRoutes);
app.use("/api/admin", adminPaymentGatewayRoutes);
app.use("/api/admin", adminQuickBooksRoutes);
app.use("/api/admin/notifications", adminNotificationRoutes);
app.use("/api/admin/shiprocket", adminShiprocketRoutes);
app.use("/api/admin/delhivery", adminDelhiveryRoutes);
app.use("/api/admin/couriers", adminCourierRoutes);
app.use("/api/admin", adminVideoReelRoutes);
app.use("/api/admin/bundles", adminBundleRoutes);
app.use("/api/bundles", bundleRoutes);
app.use("/api/admin/secret-access", adminSecretAccessRoutes);
app.use("/api/secret-access", secretAccessRoutes);
  app.use("/api/admin/product-quiz", adminProductQuizRoutes);

app.use("/api/admin", adminEmailMarketingRoutes);
app.use("/api/admin", adminNewsletterRoutes);
app.use("/api/newsletter", newsletterRoutes);
app.use("/api/product-quiz", productQuizRoutes);
app.use("/api/admin", adminCheckoutRecommendationRoutes);
app.use("/api/admin", adminAddOnRoutes);
app.use("/api/admin", adminMerchandisingRoutes);
app.use("/api/admin", adminDeliveryRoutes);
app.use("/api/subscriptions", subscriptionRoutes);
app.use("/api/admin/subscriptions", adminSubscriptionRoutes);

// Razorpay tells us about payments (public, checked by its signature)
app.post("/api/webhooks/razorpay", razorpayWebhook);

// Shiprocket webhook (public endpoint)
app.use("/api/webhooks/shiprocket", adminShiprocketRoutes);
// Same webhook without the word "shiprocket": their panel rejects URLs that contain it
app.post("/api/webhooks/delivery-updates", shiprocketWebhook);

// Delhivery webhook (public endpoint — only the single /webhook route, not
// the whole admin router, unlike the Shiprocket mount above)
app.use("/api/webhooks/delhivery", webhooksDelhiveryRoutes);

// Blue Dart / DTDC / Shadowfax webhook (public, protected by a secret from the admin page)
app.post("/api/webhooks/couriers/:provider", courierWebhook);

/* -------------------- HEALTH CHECK -------------------- */

app.get("/health", (req, res) => {
  res.json({
    status: "OK",
    time: new Date().toISOString(),
  });
});

/* -------------------- ERROR HANDLER -------------------- */

app.use((err, req, res, next) => {
  const statusCode = err.statusCode || err.status || 500;

  // Only log unexpected errors (exclude 401 auth errors)
  if (statusCode !== 401) {
    logger("ERROR", err.message, {
      url: req.originalUrl,
      method: req.method,
      stack: err.stack,
    });
  }

  res.status(statusCode).json({
    success: false,
    statusCode,
    message: err.message || "Internal Server Error",
    errors: err.errors || [],
    data: null,
  });
});

/* -------------------- 404 HANDLER -------------------- */

app.use((req, res) => {
  logger("404", `${req.method} ${req.originalUrl}`);
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

export default app;
