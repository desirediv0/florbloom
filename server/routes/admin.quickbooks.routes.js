import express from "express";
import { verifyAdminJWT } from "../middlewares/admin.middleware.js";
import {
  getQuickBooks, saveQuickBooks, connectQuickBooks, disconnectQuickBooks,
  quickBooksAccounts, testQuickBooks, listSyncs, retrySync, syncAll,
} from "../controllers/quickbooks.controller.js";

const router = express.Router();
router.use(verifyAdminJWT);
router.get("/quickbooks", getQuickBooks);
router.put("/quickbooks", saveQuickBooks);
router.post("/quickbooks/connect", connectQuickBooks);
router.post("/quickbooks/disconnect", disconnectQuickBooks);
router.get("/quickbooks/accounts", quickBooksAccounts);
router.post("/quickbooks/test", testQuickBooks);
router.get("/quickbooks/syncs", listSyncs);
router.post("/quickbooks/syncs/:orderId/retry", retrySync);
router.post("/quickbooks/sync-all", syncAll);
export default router;
