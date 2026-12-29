/**
 * Clean the SEO fields coming from the admin form.
 * - undefined  -> field not sent, leave it alone
 * - "" / blank -> clear it (storefront falls back to an auto-generated title/description)
 * Titles/descriptions are trimmed and capped so one bad paste can't blow up a <title> tag.
 */
const MAX_TITLE = 120;
const MAX_DESCRIPTION = 320;

const clean = (value, max) => {
  if (value === undefined) return undefined;
  const text = String(value ?? "").replace(/\s+/g, " ").trim();
  return text ? text.slice(0, max) : null;
};

export const parseSeoFields = (body = {}) => {
  const out = {};
  const title = clean(body.metaTitle, MAX_TITLE);
  const description = clean(body.metaDescription, MAX_DESCRIPTION);
  if (title !== undefined) out.metaTitle = title;
  if (description !== undefined) out.metaDescription = description;
  return out;
};
