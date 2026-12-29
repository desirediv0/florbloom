import crypto from "crypto";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponsive } from "../utils/ApiResponsive.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { prisma } from "../config/db.js";
import { getNotificationSetting, eventConfig, smsReady, normalizePhone, PLACEHOLDER_EMAIL_DOMAIN, notifyCustomer } from "../utils/notify.js";
import { generateAccessAndRefreshTokens, setCookies } from "../helper/generateAccessAndRefreshTokens.js";

const OTP_MINUTES = 10;
const MAX_ATTEMPTS = 5;
const MAX_SENDS_PER_HOUR = 5;
const RESEND_SECONDS = 30;

const hash = (otp, phone) =>
  crypto.createHash("sha256").update(`${otp}:${phone}:${process.env.ACCESS_JWT_SECRET || ""}`).digest("hex");

// What the storefront should offer, straight from the admin's Notification settings
export const getAuthConfig = asyncHandler(async (req, res) => {
  const row = await getNotificationSetting();
  const otp = eventConfig(row, "AUTH_OTP");
  const smsOk = smsReady(row, "AUTH_OTP");
  const methods = row.authMethods || "EMAIL";
  res.status(200).json(
    new ApiResponsive(
      200,
      {
        // phone sign-in only counts as available when the code can really be sent by SMS
        email: methods === "EMAIL" || methods === "BOTH",
        phone: (methods === "PHONE" || methods === "BOTH") && smsOk,
        otp: { email: !!otp.email, sms: smsOk },
        countryCode: row.countryCode || "91",
      },
      "OK"
    )
  );
});

const requirePhoneLogin = async () => {
  const row = await getNotificationSetting();
  const methods = row.authMethods || "EMAIL";
  if (methods === "EMAIL") throw new ApiError(403, "Phone sign-in is switched off");
  if (!smsReady(row, "AUTH_OTP")) throw new ApiError(503, "Phone sign-in is not available right now. Please use email.");
  return row;
};

const readPhone = (row, raw) => {
  const phone = normalizePhone(raw, row.countryCode || "91");
  if (!phone) throw new ApiError(400, "Enter a valid mobile number");
  return phone;
};

export const sendPhoneOtp = asyncHandler(async (req, res) => {
  const row = await requirePhoneLogin();
  const phone = readPhone(row, req.body?.phone);
  const name = String(req.body?.name || "").trim().slice(0, 80) || null;

  const recent = await prisma.phoneOtp.findMany({
    where: { phone, createdAt: { gt: new Date(Date.now() - 3600 * 1000) } },
    orderBy: { createdAt: "desc" },
  });
  if (recent[0] && Date.now() - recent[0].createdAt.getTime() < RESEND_SECONDS * 1000) {
    throw new ApiError(429, `Please wait ${RESEND_SECONDS} seconds before asking for another code`);
  }
  if (recent.length >= MAX_SENDS_PER_HOUR) throw new ApiError(429, "Too many codes requested. Please try again in an hour.");

  const otp = String(crypto.randomInt(100000, 1000000));
  const result = await notifyCustomer({
    event: "AUTH_OTP",
    // SMS only: a phone number has no email to send to
    phone,
    vars: { otp },
  });
  if (!result.sms) throw new ApiError(502, "We could not send the SMS. Please try again in a moment.");

  await prisma.phoneOtp.create({
    data: { phone, otpHash: hash(otp, phone), name, expiresAt: new Date(Date.now() + OTP_MINUTES * 60000) },
  });
  // old, unused codes are cleaned up here so the table stays small
  await prisma.phoneOtp.deleteMany({ where: { expiresAt: { lt: new Date(Date.now() - 24 * 3600 * 1000) } } }).catch(() => null);

  res.status(200).json(new ApiResponsive(200, { phone: phone.slice(-10), expiresInMinutes: OTP_MINUTES }, "Code sent by SMS"));
});

const newReferralCode = (id) => `REF${id.slice(-6).toUpperCase()}${Math.random().toString(36).substring(2, 5).toUpperCase()}`;

export const verifyPhoneOtp = asyncHandler(async (req, res) => {
  const row = await requirePhoneLogin();
  const phone = readPhone(row, req.body?.phone);
  const code = String(req.body?.otp || "").trim();
  if (!/^\d{6}$/.test(code)) throw new ApiError(400, "Enter the 6-digit code");

  const challenge = await prisma.phoneOtp.findFirst({ where: { phone }, orderBy: { createdAt: "desc" } });
  if (!challenge || challenge.expiresAt < new Date()) throw new ApiError(400, "The code has expired. Please ask for a new one.");
  if (challenge.attempts >= MAX_ATTEMPTS) throw new ApiError(429, "Too many wrong tries. Please ask for a new code.");

  const a = Buffer.from(hash(code, phone));
  const b = Buffer.from(challenge.otpHash);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    await prisma.phoneOtp.update({ where: { id: challenge.id }, data: { attempts: { increment: 1 } } });
    throw new ApiError(400, "Incorrect code");
  }
  await prisma.phoneOtp.deleteMany({ where: { phone } });

  // Existing account with this number, else create one
  const last10 = phone.slice(-10);
  const matches = await prisma.user.findMany({ where: { phone: { endsWith: last10 } }, orderBy: { createdAt: "asc" } });
  let user = matches.find((u) => u.isActive && u.otpVerified) || matches.find((u) => u.isActive) || null;
  if (!user && matches.length) throw new ApiError(403, "Your account has been deactivated");

  let isNew = false;
  if (!user) {
    isNew = true;
    const name = String(req.body?.name || "").trim().slice(0, 80) || challenge.name || "Customer";
    user = await prisma.user.create({
      data: { name, email: `p${phone}${PLACEHOLDER_EMAIL_DOMAIN}`, phone: last10, otpVerified: true },
    });
    user = await prisma.user.update({ where: { id: user.id }, data: { referralCode: newReferralCode(user.id) } });
  }

  const { accessToken, refreshToken } = await generateAccessAndRefreshTokens(user.id);
  setCookies(res, accessToken, refreshToken);

  const safe = { ...user };
  delete safe.password;
  delete safe.otp;
  res.status(200).json(new ApiResponsive(200, { user: safe, accessToken, isNew }, isNew ? "Account created" : "Logged in successfully"));
});
