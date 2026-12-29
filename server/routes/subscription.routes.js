import express from "express";
import { confirm, mine, offer, start } from "../controllers/subscription.controller.js";
import { verifyJWTToken } from "../middlewares/auth.middleware.js";

const router = express.Router();

router.get("/offer", offer);
router.get("/mine", verifyJWTToken, mine);
router.post("/start", verifyJWTToken, start);
router.post("/confirm", verifyJWTToken, confirm);

export default router;
