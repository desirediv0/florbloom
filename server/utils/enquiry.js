import { ApiError } from "./ApiError.js";
import { notifyCustomer } from "./notify.js";
import { getEnquiryTemplate } from "../email/temp/EmailTemplate.js";

/**
 * Forms on the store that send a message to the shop. They are emailed to the shop and shown in
 * the admin: "contact" in Support > Contact, "corporate" in Orders > Corporate Enquiries,
 * "decor" in Orders > Decor Enquiries. `extra` is saved in ContactSubmission.details, and the field
 * named in `inSubject` is added to the subject, so it shows in the admin list and can be searched.
 */
const FORMS = {
  contact: { needsMessage: true, extra: [] },
  corporate: {
    subject: "Corporate gifts",
    inSubject: "company",
    needsPhone: true,
    extra: [
      { key: "company", label: "Company", required: true },
      { key: "quantity", label: "Quantity", required: true },
      { key: "budget", label: "Budget" },
      { key: "requiredDate", label: "Required date", date: true },
    ],
  },
  decor: {
    subject: "Event decor",
    inSubject: "eventType",
    needsPhone: true,
    extra: [
      // The same list is in client/src/components/decor/DecorForm.jsx
      { key: "eventType", label: "Event type", required: true, options: ["Birthday", "Wedding", "Anniversary", "Other"] },
      { key: "eventDate", label: "Event date", date: true },
      { key: "venue", label: "Venue / city", required: true },
    ],
  },
};

const text = (value, max) => String(value ?? "").trim().slice(0, max);

export function readEnquiry(body) {
  const key = body.form || "contact";
  const form = Object.hasOwn(FORMS, key) ? FORMS[key] : null;
  if (!form) throw new ApiError(400, "Unknown form");
  const data = {
    form: key,
    name: text(body.name, 100),
    email: text(body.email, 200),
    phone: text(body.phone, 30) || null,
    subject: form.subject || text(body.subject, 150) || null,
    message: text(body.message, 3000),
  };
  if (!data.name) throw new ApiError(400, "Please enter your name");
  if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(data.email)) throw new ApiError(400, "Please enter a valid email");
  if (form.needsPhone && String(data.phone || "").replace(/\D/g, "").length < 10) throw new ApiError(400, "Please enter a valid phone number");
  if (form.needsMessage && !data.message) throw new ApiError(400, "Please write a message");

  const details = form.extra.flatMap(({ key, label, required, date, options }) => {
    let value = text(body[key], 150);
    if (!value) {
      if (required) throw new ApiError(400, `Please fill in: ${label}`);
      return [];
    }
    if (options && !options.includes(value)) throw new ApiError(400, `Please check: ${label}`);
    if (date) {
      const day = new Date(`${value}T00:00:00Z`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(day.getTime())) throw new ApiError(400, `Please check: ${label}`);
      value = day.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
    }
    return [{ label, value }];
  });
  if (form.inSubject) data.subject += ` - ${text(body[form.inSubject], 150)}`;
  return details.length ? { ...data, details } : data;
}

/** Emails the shop. Never throws: the enquiry is already saved, and a failed email is retried. */
export async function emailEnquiry(enquiry) {
  const to = process.env.ADMIN_EMAIL || process.env.SMTP_USER || process.env.STORE_EMAIL;
  if (!to) return console.error("No admin email is set, so the enquiry was saved but not emailed");
  await notifyCustomer({
    event: "New enquiry (to you)",
    email: to,
    subject: `New enquiry: ${enquiry.subject || "Contact form"} - ${enquiry.name}`.replace(/\s+/g, " "),
    html: getEnquiryTemplate(enquiry),
    headers: { "Reply-To": enquiry.email },
  }).catch((e) => console.error("Enquiry email failed:", e.message));
}
