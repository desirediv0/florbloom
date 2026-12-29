import { SITE_URL } from "@/lib/seo";

export default function robots() {
    return {
        rules: [
            {
                userAgent: "*",
                allow: "/",
                // private / transactional pages should not be indexed
                disallow: ["/cart", "/checkout", "/account", "/profile", "/auth", "/wishlist", "/api/"],
            },
        ],
        sitemap: `${SITE_URL}/sitemap.xml`,
        host: SITE_URL,
    };
}
