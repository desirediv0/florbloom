import { fetchApi } from "@/lib/utils";
import { SITE_URL, SITE_NAME, absoluteImage, buildAutoTitle, buildAutoDescription } from "@/lib/seo";
import SubCategoryContent from "./SubCategoryContent";

async function getSubCategory(slug) {
    try {
        const response = await fetchApi(`/public/subcategories/${slug}/products?limit=1`);
        return response.data?.subCategory || null;
    } catch (error) {
        console.error("Error fetching sub-category for SEO:", error);
        return null;
    }
}

export async function generateMetadata({ params }) {
    const { slug } = params;
    const sub = await getSubCategory(slug);
    const url = `${SITE_URL}/subcategory/${slug}`;

    if (!sub) {
        return { title: `Sub-category | ${SITE_NAME}`, robots: { index: false, follow: true } };
    }

    const parent = sub.category?.name;
    const title = sub.metaTitle || buildAutoTitle(sub.name, parent);
    const description = sub.metaDescription || buildAutoDescription(sub.name, sub.description, parent);
    const image = absoluteImage(sub.image) || absoluteImage(sub.category?.image);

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

export default async function SubCategoryPage({ params }) {
    const sub = await getSubCategory(params.slug);
    const url = `${SITE_URL}/subcategory/${params.slug}`;

    const jsonLd = sub
        ? [
              {
                  "@context": "https://schema.org",
                  "@type": "BreadcrumbList",
                  itemListElement: [
                      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
                      ...(sub.category
                          ? [{ "@type": "ListItem", position: 2, name: sub.category.name, item: `${SITE_URL}/category/${sub.category.slug}` }]
                          : []),
                      { "@type": "ListItem", position: sub.category ? 3 : 2, name: sub.name, item: url },
                  ],
              },
              {
                  "@context": "https://schema.org",
                  "@type": "CollectionPage",
                  name: sub.metaTitle || sub.name,
                  description: sub.metaDescription || buildAutoDescription(sub.name, sub.description, sub.category?.name),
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
            <SubCategoryContent />
        </>
    );
}
