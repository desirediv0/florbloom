// Blog data for the storefront (server-side, cached 5 minutes).
import { SITE_URL, SITE_NAME, stripHtml, cutAtWord } from "@/lib/seo";

const API = process.env.NEXT_PUBLIC_API_URL || "";

async function get(path) {
    try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 4000);
        const res = await fetch(`${API}${path}`, { next: { revalidate: 300 }, signal: controller.signal });
        clearTimeout(timer);
        if (res.status === 404) return { notFound: true };
        if (!res.ok) return { error: true };
        const json = await res.json();
        return { data: json?.data };
    } catch {
        return { error: true };
    }
}

export const getPosts = (params = {}) => {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => v && q.set(k, String(v)));
    return get(`/public/blog/posts?${q.toString()}`);
};
export const getPost = (slug) => get(`/public/blog/posts/${encodeURIComponent(slug)}`);
export const getBlogCategories = () => get("/public/blog/categories");
export const getBlogTags = () => get("/public/blog/tags");
export const getBlogSitemap = () => get("/public/blog/sitemap");

export const blogUrl = (path = "") => `${SITE_URL}/blog${path}`;

export const formatDate = (iso) =>
    iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }) : "";

// ---- automatic SEO (same rules the admin preview uses) ----
export const metaTitleFor = (title, custom) => {
    if (custom && custom.trim()) return custom.trim();
    const withBrand = `${title} | ${SITE_NAME}`;
    return withBrand.length <= 65 ? withBrand : cutAtWord(title, 65);
};

export const metaDescriptionFor = ({ custom, summary, html, title, pad }) => {
    if (custom && custom.trim()) return custom.trim();
    let base = (summary || "").trim() || stripHtml(html || "") || title || "";
    // a very short description is weak for Google: add a natural sentence about the page
    if (pad && base.length < 90) {
        base = `${base}${base && !/[.!?]$/.test(base) ? "." : ""} ${pad}`.trim();
    }
    return cutAtWord(base, 160);
};

// Open Graph image fallback for list pages: the newest post that has a cover
export const firstCover = (res) => res?.data?.posts?.find((p) => p.coverImage)?.coverImage || null;

// ---- SEO landing pages (/pages/<slug>) ----
export const getSeoPage = (slug) => get(`/public/seo-pages/${encodeURIComponent(slug)}`);
export const getSeoPagesSitemap = () => get("/public/seo-pages/sitemap");
export const getCategoryProducts = (slug, limit = 12) => get(`/public/categories/${encodeURIComponent(slug)}/products?limit=${limit}`);
