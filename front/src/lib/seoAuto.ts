// Automatic meta title / description, used when the admin leaves the SEO fields empty.
// IMPORTANT: keep in sync with client/src/lib/seo.js (the storefront uses the same rules),
// so the admin preview shows exactly what Google will get.
import { BRAND_NAME } from "@/config/brand";

export const TITLE_MAX = 60;
export const DESCRIPTION_MAX = 160;

const stripHtml = (html = "") =>
  String(html || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

const truncate = (text: string, max: number) => {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${cut.slice(0, space > max * 0.5 ? space : cut.length).replace(/[\s,;:–-]+$/, "")}…`;
};

/** "Name – Buy Online | Brand" -> "Name | Brand" -> "Name", whichever fits in 60 characters. */
export function buildAutoTitle(name: string, parentName?: string): string {
  const n = name.trim();
  if (!n) return "";
  const candidates = [
    `${n} – Buy Online | ${BRAND_NAME}`,
    parentName ? `${n} – ${parentName} | ${BRAND_NAME}` : "",
    `${n} | ${BRAND_NAME}`,
    n,
  ].filter(Boolean);
  return candidates.find((c) => c.length <= TITLE_MAX) ?? truncate(n, TITLE_MAX);
}

/** Uses the page description when it is good enough, otherwise builds a natural sentence. */
export function buildAutoDescription(name: string, description?: string, parentName?: string): string {
  const n = name.trim();
  if (!n) return "";
  const base = stripHtml(description || "");
  const where = parentName ? `${n} in ${parentName}` : n;
  const cta = `Shop ${where} online at ${BRAND_NAME}.`;

  if (base.length >= 110) return truncate(base, DESCRIPTION_MAX);
  if (base) {
    const sentence = /[.!?]$/.test(base) ? base : `${base}.`;
    return truncate(`${sentence} ${cta}`, DESCRIPTION_MAX);
  }
  return truncate(`${cta} Explore the full range, compare options and order with ease.`, DESCRIPTION_MAX);
}
