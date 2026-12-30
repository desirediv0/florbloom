import rateLimit, { ipKeyGenerator } from "express-rate-limit";

// Rate limiter for OTP / register / resend (per email or IP — avoid blocking legitimate retries)
export const otpRateLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 8,
    message: {
        success: false,
        message: "Too many requests. Please try again after a minute.",
    },
    standardHeaders: true,
    legacyHeaders: false,

    keyGenerator: (req) => {
        // 1) If email is provided, use that
        try {
            const bodyEmail =
                req.body?.email || req.body?.data?.email;

            if (bodyEmail) return String(bodyEmail).toLowerCase();
        } catch (_) { }

        // 2) Otherwise use IPv6-safe builtin key generator
        return ipKeyGenerator(req.ip);
    },
});


// Customer photos for personalised products. Guests can upload, so the number per address is limited.
export const photoRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 40,
    message: { success: false, message: "Too many photos in a short time. Please try again in 15 minutes." },
    standardHeaders: true,
    legacyHeaders: false,
});

// Contact and enquiry forms: each one sends an email to the shop
export const enquiryRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: { success: false, message: "Too many messages in a short time. Please try again in 15 minutes." },
    standardHeaders: true,
    legacyHeaders: false,
});

// Sign-in for customers, partners and the admin: only wrong attempts count
export const loginRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 20,
    skipSuccessfulRequests: true,
    message: { success: false, message: "Too many wrong attempts. Please try again in 15 minutes." },
    standardHeaders: true,
    legacyHeaders: false,
});

// Generic rate limiter (optional)
export const generalRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
});

export default otpRateLimiter;
