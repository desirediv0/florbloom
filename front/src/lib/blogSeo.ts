// Automatic SEO text for blog posts / categories / tags. The storefront uses the same fallbacks
// when the admin leaves the fields empty, so what the admin sees here is what Google gets.
import { BRAND_NAME } from "@/config/brand";

export const META_TITLE_MAX = 65;
export const META_DESCRIPTION_MAX = 160;

export const htmlToText = (html: string) =>
  String(html || "")
    .replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

const cut = (text: string, max: number) => {
  if (text.length <= max) return text;
  const part = text.slice(0, max - 1);
  const space = part.lastIndexOf(" ");
  return `${part.slice(0, space > max * 0.5 ? space : part.length).replace(/[\s,;:–-]+$/, "")}…`;
};

export const slugify = (text: string) =>
  text
    .toLowerCase()
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/[^a-z0-9-]+/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

export function autoMetaTitle(title: string): string {
  const t = title.trim();
  if (!t) return "";
  const withBrand = `${t} | ${BRAND_NAME}`;
  return withBrand.length <= META_TITLE_MAX ? withBrand : cut(t, META_TITLE_MAX);
}

export function autoMetaDescription(opts: { summary?: string; content?: string; title?: string }): string {
  const base = (opts.summary || "").trim() || htmlToText(opts.content || "") || (opts.title || "").trim();
  return cut(base, META_DESCRIPTION_MAX);
}

export function autoKeywords(opts: { title?: string; tags?: string[]; categories?: string[] }): string {
  const words = new Set<string>();
  [...(opts.tags || []), ...(opts.categories || [])].forEach((w) => w && words.add(w.toLowerCase()));
  const stop = new Set(["the", "a", "an", "and", "or", "of", "in", "on", "for", "to", "with", "is", "are", "best", "how", "your"]);
  (opts.title || "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 3 && !stop.has(w))
    .forEach((w) => words.add(w));
  return [...words].slice(0, 10).join(", ");
}
