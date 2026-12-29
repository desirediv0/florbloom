// Shared SEO helpers (server-side safe).

// Public URL of the storefront — set NEXT_PUBLIC_SITE_URL in client/.env.*
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
export const SITE_NAME = process.env.NEXT_PUBLIC_STORE_NAME || "FLORBLOOM";

export const stripHtml = (html = "") =>
    String(html || "")
        .replace(/<[^>]*>/g, " ")
        .replace(/&nbsp;/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/&quot;/g, '"')
        .replace(/&#39;|&apos;/g, "'")
        .replace(/\s+/g, " ")
        .trim();

/** Cut at a word boundary so descriptions never end mid-word (Google shows ~160 chars). */
export const truncate = (text = "", max = 160) => {
    const clean = stripHtml(text);
    if (clean.length <= max) return clean;
    const cut = clean.slice(0, max - 1);
    return `${cut.slice(0, cut.lastIndexOf(" ") > 80 ? cut.lastIndexOf(" ") : cut.length)}…`;
};

export const absoluteImage = (image) => {
    if (!image) return null;
    if (/^(https?:)?\//.test(image)) return image;
    return `https://desirediv-storage.blr1.digitaloceanspaces.com/${image}`;
};

// ---- Automatic meta title / description (when the admin leaves the SEO fields empty) ----
// Keep in sync with front/src/lib/seoAuto.ts: the admin preview uses these exact rules.
export const TITLE_MAX = 60;
export const DESCRIPTION_MAX = 160;

export const cutAtWord = (text, max) => {
    if (text.length <= max) return text;
    const cut = text.slice(0, max - 1);
    const space = cut.lastIndexOf(" ");
    return `${cut.slice(0, space > max * 0.5 ? space : cut.length).replace(/[\s,;:–-]+$/, "")}…`;
};

/** "Name – Buy Online | Brand" -> "Name – Parent | Brand" -> "Name | Brand" -> "Name" (first that fits 60 chars). */
export const buildAutoTitle = (name, parentName) => {
    const n = String(name || "").trim();
    if (!n) return "";
    const candidates = [
        `${n} – Buy Online | ${SITE_NAME}`,
        parentName ? `${n} – ${parentName} | ${SITE_NAME}` : "",
        `${n} | ${SITE_NAME}`,
        n,
    ].filter(Boolean);
    return candidates.find((c) => c.length <= TITLE_MAX) ?? cutAtWord(n, TITLE_MAX);
};

/** Uses the page description when it is long enough, otherwise builds a natural sentence. */
export const buildAutoDescription = (name, description, parentName) => {
    const n = String(name || "").trim();
    if (!n) return "";
    const base = stripHtml(description);
    const where = parentName ? `${n} in ${parentName}` : n;
    const cta = `Shop ${where} online at ${SITE_NAME}.`;

    if (base.length >= 110) return cutAtWord(base, DESCRIPTION_MAX);
    if (base) {
        const sentence = /[.!?]$/.test(base) ? base : `${base}.`;
        return cutAtWord(`${sentence} ${cta}`, DESCRIPTION_MAX);
    }
    return cutAtWord(`${cta} Explore the full range, compare options and order with ease.`, DESCRIPTION_MAX);
};
