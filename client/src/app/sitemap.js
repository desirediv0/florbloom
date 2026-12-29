import { fetchApi } from "@/lib/utils";
import { SITE_URL } from "@/lib/seo";
import { getSeoPagesSitemap, getBlogSitemap } from "@/lib/blog";

// Lists every important page so Google can discover and rank them.
export const revalidate = 3600;

const safe = async (fn, fallback) => {
    try {
        return await fn();
    } catch (error) {
        console.error("sitemap:", error?.message || error);
        return fallback;
    }
};

export default async function sitemap() {
    const now = new Date();
    const entries = [
        { url: SITE_URL, lastModified: now, changeFrequency: "daily", priority: 1 },
        { url: `${SITE_URL}/categories`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
        { url: `${SITE_URL}/flower-subscription`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
        { url: `${SITE_URL}/birthday-wedding-decor`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
        { url: `${SITE_URL}/corporate-gifting`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
        { url: `${SITE_URL}/about`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
        { url: `${SITE_URL}/contact`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
        { url: `${SITE_URL}/faqs`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
        ...["shipping-policy", "return-policy", "privacy-policy", "terms"].map((p) => ({ url: `${SITE_URL}/${p}`, lastModified: now, changeFrequency: "yearly", priority: 0.3 })),
        { url: `${SITE_URL}/blog`, lastModified: now, changeFrequency: "daily", priority: 0.7 },
    ];

    const categories = await safe(
        async () => (await fetchApi("/public/categories-with-subcategories")).data?.categories || [],
        []
    );
    for (const category of categories) {
        entries.push({
            url: `${SITE_URL}/category/${category.slug}`,
            lastModified: category.updatedAt ? new Date(category.updatedAt) : now,
            changeFrequency: "weekly",
            priority: 0.9,
        });
        for (const sub of category.subCategories || []) {
            if (sub.isActive === false) continue;
            entries.push({
                url: `${SITE_URL}/subcategory/${sub.slug}`,
                lastModified: sub.updatedAt ? new Date(sub.updatedAt) : now,
                changeFrequency: "weekly",
                priority: 0.8,
            });
        }
    }

    const products = await safe(
        async () => (await fetchApi("/public/products?limit=1000")).data?.products || [],
        []
    );
    for (const product of products) {
        entries.push({
            url: `${SITE_URL}/products/${product.slug}`,
            lastModified: product.updatedAt ? new Date(product.updatedAt) : now,
            changeFrequency: "weekly",
            priority: 0.7,
        });
    }

    const blog = await safe(async () => (await getBlogSitemap()).data || null, null);
    const seoPages = await safe(async () => (await getSeoPagesSitemap()).data || null, null);
    for (const sp of seoPages?.items || []) {
        entries.push({ url: `${SITE_URL}/pages/${sp.slug}`, lastModified: new Date(sp.updatedAt), changeFrequency: "monthly", priority: 0.7 });
    }
    for (const post of blog?.posts || []) {
        entries.push({ url: `${SITE_URL}/blog/${post.slug}`, lastModified: new Date(post.updatedAt), changeFrequency: "monthly", priority: 0.6 });
    }
    for (const c of blog?.categories || []) {
        entries.push({ url: `${SITE_URL}/blog/category/${c.slug}`, lastModified: now, changeFrequency: "weekly", priority: 0.5 });
    }
    for (const t of blog?.tags || []) {
        entries.push({ url: `${SITE_URL}/blog/tag/${t.slug}`, lastModified: now, changeFrequency: "weekly", priority: 0.4 });
    }

    return entries;
}
