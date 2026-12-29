// Which admin "page" (permission key) each screen of the admin panel belongs to.
// Keys and actions MUST match server/utils/adminAccess.js.
import type { Admin } from "@/types/admin";

export type PageAction = "read" | "create" | "update" | "delete";

// route prefix -> page key (longest prefix wins)
const ROUTE_RULES: Array<[string, string]> = [
  ["/dashboard/analytics", "analytics"],
  ["/dashboard", "dashboard"],

  ["/orders", "orders"],
  ["/return-requests", "orders"],
  ["/subscriptions", "orders"],
  ["/delivery", "delivery"],

  ["/products", "products"],
  ["/attributes", "products"],
  ["/attribute-values", "products"],
  ["/product-sections", "products"],
  ["/flash-sales", "products"],
  ["/checkout-recommendations", "products"],
  ["/add-ons", "products"],
  ["/badges", "products"],
  ["/personalisation", "products"],
  ["/popular-searches", "products"],
  ["/categories", "categories"],
  ["/brands", "brands"],
  ["/coupons", "coupons"],
  ["/users", "users"],
  ["/newsletter-subscribers", "users"],
  ["/partner", "partners"],
  ["/partners", "partners"],

  ["/email-marketing", "email_marketing"],
  ["/video-reels", "banners"],
  ["/banners", "banners"],
  ["/bundles", "bundles"],
  ["/blog", "blog"],

  ["/product-quiz", "product_quiz"],
  ["/secret-access", "secret_access"],

  ["/contact-management", "contact"],
  ["/corporate-enquiries", "contact"],
  ["/decor-enquiries", "contact"],
  ["/reviews-management", "reviews"],
  ["/faq-management", "faqs"],

  ["/payment-settings", "settings"],
  ["/payment-gateway-settings", "settings"],
  ["/price-visibility-settings", "settings"],
  ["/invoice-settings", "settings"],
  ["/shipping-settings", "settings"],
  ["/shiprocket-settings", "settings"],
  ["/delhivery-settings", "settings"],
  ["/courier-settings", "settings"],
  ["/moq-settings", "settings"],
  ["/tracking-settings", "settings"],
  ["/quickbooks", "settings"],
  ["/notification-settings", "settings"],
  ["/pricing-slabs", "settings"],
  ["/settings", "settings"],
].sort((a, b) => b[0].length - a[0].length) as Array<[string, string]>;

const SUPER_ADMIN_ONLY = ["/admins", "/activity-log"];

const startsWithPath = (pathname: string, prefix: string) =>
  pathname === prefix || pathname.startsWith(prefix + "/");

export const isSuperAdmin = (admin: Admin | null | undefined) => admin?.role === "SUPER_ADMIN";

export function pageForPath(pathname: string): string | null {
  for (const [prefix, key] of ROUTE_RULES) {
    if (startsWithPath(pathname, prefix)) return key;
  }
  return null;
}

/** "/products/new" needs create, "/products/edit/1" needs update, everything else needs read. */
export function actionForPath(pathname: string): PageAction {
  if (/\/new$/.test(pathname)) return "create";
  if (/\/edit(\/|$)/.test(pathname)) return "update";
  return "read";
}

export function can(admin: Admin | null | undefined, page: string, action: PageAction = "read"): boolean {
  if (!admin) return false;
  if (isSuperAdmin(admin)) return true;
  return !!admin.permissions?.includes(`${page}:${action}`);
}

export type RouteAccess = "allowed" | "denied" | "super_only";

export function checkRouteAccess(admin: Admin | null | undefined, pathname: string): RouteAccess {
  if (SUPER_ADMIN_ONLY.some((p) => startsWithPath(pathname, p))) {
    return isSuperAdmin(admin) ? "allowed" : "super_only";
  }
  const page = pageForPath(pathname);
  if (!page) return "allowed"; // help, 404, etc.
  return can(admin, page, actionForPath(pathname)) ? "allowed" : "denied";
}

// First screen an admin can open (used when they have no Dashboard access)
const LANDING_ORDER: Array<[string, string]> = [
  ["dashboard", "/dashboard"],
  ["orders", "/orders"],
  ["products", "/products"],
  ["delivery", "/delivery"],
  ["categories", "/categories"],
  ["brands", "/brands"],
  ["coupons", "/coupons"],
  ["users", "/users"],
  ["partners", "/partner"],
  ["email_marketing", "/email-marketing"],
  ["banners", "/video-reels"],
  ["bundles", "/bundles"],
  ["blog", "/blog/posts"],
  ["product_quiz", "/product-quiz"],
  ["secret_access", "/secret-access"],
  ["contact", "/contact-management"],
  ["reviews", "/reviews-management"],
  ["faqs", "/faq-management"],
  ["analytics", "/dashboard/analytics"],
  ["settings", "/payment-settings"],
];

export function firstAccessiblePath(admin: Admin | null | undefined): string {
  for (const [page, path] of LANDING_ORDER) {
    if (can(admin, page, "read")) return path;
  }
  return "/help";
}

// Settings forms (payment keys, shipping, invoices…) are made read-only for admins who can open
// them but may not change them. (Language, MOQ, price visibility and slabs handle this themselves.)
const READ_ONLY_FORM_PATHS = [
  "/payment-settings",
  "/payment-gateway-settings",
  "/shipping-settings",
  "/invoice-settings",
  "/tracking-settings",
];

export function isReadOnlyFormPath(admin: Admin | null | undefined, pathname: string): boolean {
  if (!READ_ONLY_FORM_PATHS.some((p) => startsWithPath(pathname, p))) return false;
  return !can(admin, "settings", "update");
}
