import nodemailer from "nodemailer";
import { ApiError } from "./ApiError.js";
import { getFromName, getFromEmail } from "./storeConfig.js";
import { prisma } from "../config/db.js";
import { decrypt } from "./encryption.js";

// Email server settings saved in the admin (Notification settings). When present they win over
// the server .env values, so the store owner never has to touch a file.
let dbCache = { at: 0, cfg: undefined };
export const clearEmailConfigCache = () => { dbCache = { at: 0, cfg: undefined }; };

export async function getSavedEmailConfig() {
  if (dbCache.cfg !== undefined && Date.now() - dbCache.at < 15000) return dbCache.cfg;
  let cfg = null;
  try {
    const row = await prisma.notificationSetting.findUnique({ where: { id: "default" } });
    if (row?.smtpHost && row.smtpUser && row.smtpPassword) {
      cfg = {
        host: row.smtpHost,
        port: row.smtpPort || 587,
        secure: row.smtpSecure,
        user: row.smtpUser,
        pass: decrypt(row.smtpPassword),
        fromName: row.fromName || null,
        fromEmail: row.fromEmail || null,
      };
    } else if (row?.fromName || row?.fromEmail) {
      cfg = { fromOnly: true, fromName: row.fromName || null, fromEmail: row.fromEmail || null };
    }
  } catch { /* fall back to .env */ }
  dbCache = { at: Date.now(), cfg };
  return cfg;
}

// Builds the mail transport + the "from" address from the saved settings, else .env, else (dev only) a test inbox
async function makeTransport() {
  const saved = await getSavedEmailConfig();
  const fromName = saved?.fromName || getFromName();
  const fromEmail = saved?.fromEmail || (saved && !saved.fromOnly ? saved.user : null) || getFromEmail();
  const from = `${fromName} <${fromEmail}>`;

  if (saved && !saved.fromOnly) {
    return {
      source: "admin",
      from,
      transporter: nodemailer.createTransport({
        host: saved.host,
        port: saved.port,
        secure: saved.secure,
        auth: { user: saved.user, pass: saved.pass },
      }),
    };
  }

  const hasSmtpCreds = Boolean(process.env.SMTP_USER && (process.env.SMTP_SERVICE || process.env.SMTP_HOST));
  if (!hasSmtpCreds && process.env.NODE_ENV !== "production") {
    // Dev fallback: use Ethereal test account if SMTP is not configured
    const testAccount = await nodemailer.createTestAccount();
    console.warn("Using Ethereal test SMTP account for emails. Preview URLs will be logged.");
    return {
      source: "test",
      from,
      transporter: nodemailer.createTransport({
        host: "smtp.ethereal.email",
        port: 587,
        secure: false,
        auth: { user: testAccount.user, pass: testAccount.pass },
      }),
    };
  }

  const port = Number(process.env.SMTP_PORT || 587);
  const secure = process.env.SMTP_SECURE ? String(process.env.SMTP_SECURE).toLowerCase() === "true" : port === 465;
  const transportConfig = process.env.SMTP_SERVICE
    ? { service: process.env.SMTP_SERVICE, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } }
    : { host: process.env.SMTP_HOST, port, secure, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } };
  return { source: "env", from, transporter: nodemailer.createTransport(transportConfig) };
}

const sendEmail = async (options) => {
  try {
    const { transporter, source, from } = await makeTransport();

    if (process.env.NODE_ENV !== "production" && source !== "test") {
      try {
        await transporter.verify();
      } catch (verifyError) {
        console.error("SMTP verification failed:", verifyError?.message || verifyError);
        throw new ApiError(500, `Email service not configured correctly: ${verifyError?.message || "cannot connect"}`);
      }
    }

    // While testing, EMAIL_OVERRIDE_TO redirects every outgoing email (order
    // confirmations, shipping updates, admin alerts, everything) to one inbox
    // so real customer addresses never receive test traffic. Remove the env
    // var once you're ready for emails to go to their real recipients.
    const overrideTo = process.env.EMAIL_OVERRIDE_TO;
    const actualTo = overrideTo || options.email;
    const subject =
      overrideTo && overrideTo !== options.email
        ? `[to: ${options.email}] ${options.subject}`
        : options.subject;

    const info = await transporter.sendMail({
      from,
      to: actualTo,
      subject,
      html: options.html,
      attachments: options.attachments || [],
      // Optional extra headers (e.g. List-Unsubscribe on marketing emails).
      ...(options.headers && { headers: options.headers }),
    });

    // Log preview URL for Ethereal in dev
    if (source === "test" && nodemailer.getTestMessageUrl) {
      const previewUrl = nodemailer.getTestMessageUrl(info);
      if (previewUrl) console.log("Email preview URL:", previewUrl);
    }

    return info;
  } catch (error) {
    console.error("Email sending error:", error);
    throw new ApiError(500, `Failed to send email: ${error?.message || "unknown error"}`.slice(0, 280));
  }
};

/**
 * Admin "Send test email": always talks to the real server (no override, no test inbox) and
 * reports the real reason when it fails, so the owner can fix the settings.
 */
export async function sendTestEmail(to) {
  const saved = await getSavedEmailConfig();
  const usingEnv = !saved || saved.fromOnly;
  if (usingEnv && !(process.env.SMTP_USER && (process.env.SMTP_SERVICE || process.env.SMTP_HOST))) {
    throw new Error("No email server is set up yet. Fill in the email server details and save first.");
  }
  const { transporter, from, source } = await makeTransport();
  try {
    await transporter.verify();
  } catch (e) {
    throw new Error(`Could not log in to the email server: ${e?.message || "connection failed"}`);
  }
  try {
    await transporter.sendMail({
      from,
      to,
      subject: "Test email from your store",
      html: "<p>This is a test email. If you can read this, your email settings work.</p>",
    });
  } catch (e) {
    throw new Error(`The email server refused the message: ${e?.message || "unknown error"}`);
  }
  return { source, from };
}

export default sendEmail;
