import { notFound } from "next/navigation";
import { SITE_NAME } from "@/lib/seo";
import { blogUrl, firstCover, getBlogCategories, getBlogTags, getPosts, metaDescriptionFor, metaTitleFor } from "@/lib/blog";
import { BlogCard, BlogEmpty, BlogFilters, BlogHeader, BlogPagination } from "@/components/blog/BlogParts";

const PAGE_SIZE = 9;
const pageOf = (sp) => Math.max(1, parseInt(sp?.page, 10) || 1);

export async function generateMetadata({ params, searchParams }) {
    const res = await getPosts({ category: params.slug, limit: 1 });
    const c = res.data?.category;
    if (!c) return { title: `Blog | ${SITE_NAME}`, robots: { index: false, follow: true } };
    const page = pageOf(searchParams);
    const title = metaTitleFor(`${c.name} – Blog`, c.metaTitle);
    const description = metaDescriptionFor({ custom: c.metaDescription, summary: c.description, title: `Read our latest ${c.name} guides and articles.`, pad: `Browse every ${c.name} guide on the ${SITE_NAME} journal.` });
    const images = firstCover(res) ? [firstCover(res)] : [];
    const empty = (res.data?.pagination?.total || 0) === 0;
    const url = page > 1 ? blogUrl(`/category/${params.slug}?page=${page}`) : blogUrl(`/category/${params.slug}`);
    return {
        title: page > 1 ? `${title} (Page ${page})` : title,
        description,
        alternates: { canonical: url },
        ...(empty ? { robots: { index: false, follow: true } } : {}),
        openGraph: { title, description, url, siteName: SITE_NAME, type: "website", images },
        twitter: { card: images.length ? "summary_large_image" : "summary", title, description, images },
    };
}

export default async function BlogCategoryPage({ params, searchParams }) {
    const page = pageOf(searchParams);
    const [posts, categories, tags] = await Promise.all([getPosts({ category: params.slug, page, limit: PAGE_SIZE }), getBlogCategories(), getBlogTags()]);
    if (posts.notFound || !posts.data?.category) notFound();
    const c = posts.data.category;
    const list = posts.data.posts || [];
    if (page > 1 && list.length === 0) notFound();

    const jsonLd = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
            { "@type": "ListItem", position: 1, name: "Blog", item: blogUrl() },
            { "@type": "ListItem", position: 2, name: c.name, item: blogUrl(`/category/${params.slug}`) },
        ],
    };

    return (
        <div className="bg-white">
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
            <BlogHeader eyebrow="Category" title={c.name} description={c.description} />
            <BlogFilters categories={categories.data?.items || []} tags={tags.data?.items || []} active={`category:${params.slug}`} />
            <div className="mx-auto max-w-6xl px-4 pb-24">
                {list.length === 0 ? (
                    <BlogEmpty />
                ) : (
                    <div className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
                        {list.map((p) => <BlogCard key={p.id} post={p} />)}
                    </div>
                )}
                <BlogPagination basePath={`/blog/category/${params.slug}`} page={page} pages={posts.data.pagination?.pages || 1} />
            </div>
        </div>
    );
}
