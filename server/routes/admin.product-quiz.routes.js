import express from "express";
import {
  getQuizSettings,
  updateQuizSettings,
  getQuestions,
  createQuestion,
  updateQuestion,
  deleteQuestion,
  reorderQuestions,
  createOption,
  updateOption,
  deleteOption,
  getRules,
  createRule,
  updateRule,
  deleteRule,
  toggleRuleStatus,
  getQuizAnalytics,
  getQuizResponses,
} from "../controllers/admin.product-quiz.controller.js";
import {
  verifyAdminJWT,
  hasPermission,
} from "../middlewares/admin.middleware.js";

const router = express.Router();

// All routes require admin authentication
router.use(verifyAdminJWT);

// ─── Quiz Settings ─────────────────────────────────────────────

router.get(
  "/settings",
  hasPermission("product_quiz", "read"),
  getQuizSettings
);

router.put(
  "/settings",
  hasPermission("product_quiz", "update"),
  updateQuizSettings
);

// ─── Questions ─────────────────────────────────────────────────

router.get(
  "/questions",
  hasPermission("product_quiz", "read"),
  getQuestions
);

router.post(
  "/questions",
  hasPermission("product_quiz", "create"),
  createQuestion
);

// IMPORTANT: reorder MUST be before /:questionId to avoid param capture
router.patch(
  "/questions/reorder",
  hasPermission("product_quiz", "update"),
  reorderQuestions
);

router.put(
  "/questions/:questionId",
  hasPermission("product_quiz", "update"),
  updateQuestion
);

router.delete(
  "/questions/:questionId",
  hasPermission("product_quiz", "delete"),
  deleteQuestion
);

// ─── Options ───────────────────────────────────────────────────

router.post(
  "/questions/:questionId/options",
  hasPermission("product_quiz", "create"),
  createOption
);

router.put(
  "/options/:optionId",
  hasPermission("product_quiz", "update"),
  updateOption
);

router.delete(
  "/options/:optionId",
  hasPermission("product_quiz", "delete"),
  deleteOption
);

// ─── Rules ─────────────────────────────────────────────────────

router.get(
  "/rules",
  hasPermission("product_quiz", "read"),
  getRules
);

router.post(
  "/rules",
  hasPermission("product_quiz", "create"),
  createRule
);

router.put(
  "/rules/:ruleId",
  hasPermission("product_quiz", "update"),
  updateRule
);

router.delete(
  "/rules/:ruleId",
  hasPermission("product_quiz", "delete"),
  deleteRule
);

router.patch(
  "/rules/:ruleId/toggle-status",
  hasPermission("product_quiz", "update"),
  toggleRuleStatus
);

// ─── Analytics & Responses ─────────────────────────────────────

router.get(
  "/analytics",
  hasPermission("product_quiz", "read"),
  getQuizAnalytics
);

router.get(
  "/responses",
  hasPermission("product_quiz", "read"),
  getQuizResponses
);

export default router;
