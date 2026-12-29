// Per-feature on/off switches, read from front/.env (VITE_FEATURE_*).
// "true" = feature works. Anything else (false / missing) = the page stays in the
// sidebar but opens the "paid feature" screen instead.
// NOTE: VITE_ vars are baked in at build time — rebuild after changing them.
const on = (v: string | undefined) => String(v).trim().toLowerCase() === "true";
const env = import.meta.env;

export const FEATURES = {
  SECRET_COLLECTION: on(env.VITE_FEATURE_SECRET_COLLECTION),
  PRODUCT_FINDER: on(env.VITE_FEATURE_PRODUCT_FINDER),
  EMAIL_MARKETING: on(env.VITE_FEATURE_EMAIL_MARKETING),
  CHECKOUT_RECOMMENDATIONS: on(env.VITE_FEATURE_CHECKOUT_RECOMMENDATIONS),
  VIDEO_REELS: on(env.VITE_FEATURE_VIDEO_REELS),
  BUNDLES: on(env.VITE_FEATURE_BUNDLES),
  NEWSLETTER_SUBSCRIBERS: on(env.VITE_FEATURE_NEWSLETTER_SUBSCRIBERS),
  USER_CART_TRACKING: on(env.VITE_FEATURE_USER_CART_TRACKING),
  PARTNER_COUPONS: on(env.VITE_FEATURE_PARTNER_COUPONS),
  PARTNERS: on(env.VITE_FEATURE_PARTNERS),
} as const;

export type FeatureKey = keyof typeof FEATURES;

// Route prefix -> feature. Matched per path segment, so "/partner"
// does not capture "/partners".
const ROUTE_FEATURES: Array<[string, FeatureKey, string]> = [
  ["/secret-access", "SECRET_COLLECTION", "Secret Collection"],
  ["/product-quiz", "PRODUCT_FINDER", "Product Finder"],
  ["/email-marketing", "EMAIL_MARKETING", "Email Marketing"],
  ["/checkout-recommendations", "CHECKOUT_RECOMMENDATIONS", "Checkout Recommendations"],
  ["/video-reels", "VIDEO_REELS", "Video Reels"],
  ["/bundles", "BUNDLES", "Bundles"],
  ["/newsletter-subscribers", "NEWSLETTER_SUBSCRIBERS", "Newsletter Subscribers"],
  ["/partner", "PARTNERS", "Partners"],
  ["/partners", "PARTNERS", "Partners"],
];

/** Returns the feature name if `pathname` belongs to a disabled feature, else null. */
export function getLockedFeature(pathname: string): string | null {
  for (const [prefix, key, label] of ROUTE_FEATURES) {
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) {
      return FEATURES[key] ? null : label;
    }
  }
  return null;
}

export const SUPPORT_EMAIL = env.VITE_SUPPORT_EMAIL as string | undefined;
export const SUPPORT_PHONE = env.VITE_SUPPORT_PHONE as string | undefined;
