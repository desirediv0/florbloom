/**
 * Admin access catalog: the list of pages a Super Admin can give to other admins,
 * and how every /api/admin/* URL maps to one of those pages.
 *
 * Permissions are stored as  "<page key>:<action>"  e.g. "products:update".
 *   read   = can open / view the page
 *   create = can add new records
 *   update = can edit
 *   delete = can delete
 * (A request is checked by HTTP method: GET=read, POST=create, PUT/PATCH=update, DELETE=delete.)
 */

export const ACTIONS = ["read", "create", "update", "delete"];

const ALL = ["read", "create", "update", "delete"];
const VIEW_ONLY = ["read"];

// Order here = order shown in the "Add admin" permission screen
export const ADMIN_PAGES = [
  { key: "dashboard", label: "Dashboard", group: "Overview", description: "Sales overview and stock alerts", actions: VIEW_ONLY },
  { key: "analytics", label: "Analytics", group: "Overview", description: "Popular products and customer carts", actions: VIEW_ONLY },

  { key: "orders", label: "Orders & Returns", group: "Store", description: "Orders, flower subscriptions, shipping and return requests", actions: ALL },
  { key: "products", label: "Products", group: "Store", description: "Products, attributes, flash sales, sections, checkout recommendations", actions: ALL },
  { key: "delivery", label: "Delivery", group: "Store", description: "Pincodes, delivery types, time slots and daily limits", actions: ALL },
  { key: "categories", label: "Categories", group: "Store", description: "Categories and sub-categories (with SEO)", actions: ALL },
  { key: "brands", label: "Brands", group: "Store", description: "Product brands", actions: ALL },
  { key: "coupons", label: "Coupons", group: "Store", description: "Discount coupons", actions: ALL },
  { key: "users", label: "Customers", group: "Store", description: "Customer accounts and newsletter subscribers", actions: ALL },
  { key: "partners", label: "Partners", group: "Store", description: "Partner accounts and commissions", actions: ALL },

  { key: "email_marketing", label: "Email Marketing", group: "Marketing", description: "Campaigns, templates, SMTP", actions: ALL },
  { key: "banners", label: "Banners & Video Reels", group: "Marketing", description: "Homepage banners and video reels", actions: ALL },
  { key: "blog", label: "Blog", group: "Marketing", description: "Blog posts, categories, tags and SEO pages", actions: ALL },
  { key: "bundles", label: "Bundles", group: "Marketing", description: "Bundle campaigns", actions: ALL },

  { key: "product_quiz", label: "Product Finder", group: "Premium Features", description: "Quiz questions, rules and responses", actions: ALL },
  { key: "secret_access", label: "Secret Collection", group: "Premium Features", description: "Secret collection access codes", actions: ALL },

  { key: "contact", label: "Contact Enquiries", group: "Customer Care", description: "Contact messages, corporate and decor enquiries", actions: ["read", "update", "delete"] },
  { key: "reviews", label: "Reviews", group: "Customer Care", description: "Customer reviews", actions: ALL },
  { key: "faqs", label: "FAQs", group: "Customer Care", description: "Frequently asked questions", actions: ALL },

  { key: "settings", label: "Settings", group: "Settings", description: "Payment, shipping, invoices, MOQ and pricing slabs", actions: ["read", "update"] },
];

// Names for report rows that are not catalog pages
export const EXTRA_LABELS = { team: "Admins & Access", profile: "My profile", login: "Login" };

export const PAGE_BY_KEY = Object.fromEntries(ADMIN_PAGES.map((p) => [p.key, p]));

// URL prefix (after /api/admin) -> page key. The longest matching prefix wins.
const RULES = [
  ["/analytics/dashboard", "dashboard"],
  ["/inventory-alerts", "dashboard"],
  ["/analytics", "analytics"],

  ["/orders", "orders"],
  ["/returns/settings", "settings"],
  ["/returns", "orders"],
  ["/shiprocket/settings", "settings"],
  ["/shiprocket/test-connection", "settings"],
  ["/shiprocket", "orders"],
  ["/couriers/settings", "settings"],
  ["/couriers/default", "settings"],
  ["/couriers", "orders"],
  ["/delhivery/settings", "settings"],
  ["/delhivery/test-connection", "settings"],
  ["/delhivery", "orders"],

  ["/products", "products"],
  ["/variants", "products"],
  ["/flavors", "products"],
  ["/weights", "products"],
  ["/attributes", "products"],
  ["/attribute-values", "products"],
  ["/product-sections", "products"],
  ["/flash-sales", "products"],
  ["/checkout-recommendations", "products"],
  ["/add-ons", "products"],
  ["/badges", "products"],
  ["/personalisation", "products"],
  ["/popular-searches", "products"],

  ["/subscriptions", "orders"],
  ["/delivery", "delivery"],
  ["/categories", "categories"],
  ["/sub-categories", "categories"],
  ["/brands", "brands"],
  ["/coupons", "coupons"],

  ["/users", "users"],
  ["/newsletter", "users"],
  ["/referrals", "users"],
  ["/partners", "partners"],

  ["/email-marketing", "email_marketing"],
  ["/banners", "banners"],
  ["/video-reels", "banners"],
  ["/bundles", "bundles"],
  ["/blog-cms", "blog"],
  ["/seo-pages", "blog"],

  ["/product-quiz", "product_quiz"],
  ["/secret-access", "secret_access"],

  ["/contact", "contact"],
  ["/reviews", "reviews"],
  ["/review-stats", "reviews"],
  ["/review-email", "reviews"],
  ["/faqs", "faqs"],

  ["/payment-settings", "settings"],
  ["/quickbooks", "settings"],
  ["/notifications", "settings"],
  ["/payment-gateway-settings", "settings"],
  ["/price-visibility-settings", "settings"],
  ["/invoice-settings", "settings"],
  ["/shipping-settings", "settings"],
  ["/moq", "settings"],
  ["/pricing-slabs", "settings"],
  ["/tracking-settings", "settings"],
  ["/settings", "settings"],
].sort((a, b) => b[0].length - a[0].length);

/** subPath is the URL after /api/admin, e.g. "/products/123". Returns a page key or null. */
export function resolveAdminResource(subPath = "") {
  const path = String(subPath).split("?")[0].replace(/\/+$/, "") || "/";
  for (const [prefix, key] of RULES) {
    if (path === prefix || path.startsWith(prefix + "/")) return key;
  }
  return null;
}

export const actionFromMethod = (method, allowCreateOrUpdate = false) => {
  switch (String(method).toUpperCase()) {
    case "GET":
    case "HEAD":
      return "read";
    case "POST":
      return allowCreateOrUpdate ? "create|update" : "create";
    case "PUT":
    case "PATCH":
      return "update";
    case "DELETE":
      return "delete";
    default:
      return "read";
  }
};

/** Keep only well-formed permissions for known pages/actions. */
export function sanitizePermissions(input) {
  const out = [];
  const seen = new Set();
  for (const item of Array.isArray(input) ? input : []) {
    const [resource, action] =
      typeof item === "string" ? item.split(":") : [item?.resource, item?.action];
    const page = PAGE_BY_KEY[resource];
    if (!page || !page.actions.includes(action)) continue;
    const id = `${resource}:${action}`;
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({ resource, action });
  }
  // create / update / delete always imply the right to open the page
  for (const { resource } of [...out]) {
    if (!seen.has(`${resource}:read`)) {
      seen.add(`${resource}:read`);
      out.push({ resource, action: "read" });
    }
  }
  return out;
}
