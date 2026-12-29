import { fetchApi } from "@/lib/utils";
import { SITE_URL, SITE_NAME, absoluteImage, buildAutoTitle, buildAutoDescription } from "@/lib/seo";
import LuxePage from "@/components/luxe/LuxePage";
import CategoryContent from "./CategoryContent";

async function getCategory(slug) {
    try {
        const response = await fetchApi(`/public/categories/${slug}/products?limit=1`);
        return response.data?.category || null;
    } catch (error) {
        console.error("Error fetching category for SEO:", error);
        return null;
    }
}

export async function generateMetadata({ params }) {
    const { slug } = params;
    const category = await getCategory(slug);
    const url = `${SITE_URL}/category/${slug}`;

    if (!category) {
        return { title: `Category | ${SITE_NAME}`, robots: { index: false, follow: true } };
    }

    // Admin-written SEO fields win; otherwise build something sensible from the name/description.
    const title = category.metaTitle || buildAutoTitle(category.name);
    const description = category.metaDescription || buildAutoDescription(category.name, category.description);
    const image = absoluteImage(category.image);

    return {
        title,
        description,
        alternates: { canonical: url },
        openGraph: {
            title,
            description,
            url,
            siteName: SITE_NAME,
            type: "website",
            images: image ? [image] : [],
        },
        twitter: {
            card: image ? "summary_large_image" : "summary",
            title,
            description,
            images: image ? [image] : [],
        },
    };
}

export default async function CategoryPage({ params }) {
    const category = await getCategory(params.slug);
    const url = `${SITE_URL}/category/${params.slug}`;

    // Structured data helps Google understand the page (breadcrumbs + collection).
    const jsonLd = category
        ? [
              {
                  "@context": "https://schema.org",
                  "@type": "BreadcrumbList",
                  itemListElement: [
                      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
                      { "@type": "ListItem", position: 2, name: "Categories", item: `${SITE_URL}/categories` },
                      { "@type": "ListItem", position: 3, name: category.name, item: url },
                  ],
              },
              {
                  "@context": "https://schema.org",
                  "@type": "CollectionPage",
                  name: category.metaTitle || category.name,
                  description: category.metaDescription || buildAutoDescription(category.name, category.description),
                  url,
              },
          ]
        : null;

    return (
        <>
            {jsonLd && (
                <script
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
                />
            )}
            {params.slug === "luxe" ? <LuxePage category={category} /> : <CategoryContent />}
        </>
    );
}
