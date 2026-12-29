import { notFound } from "next/navigation";
import { SITE_NAME } from "@/lib/seo";
import { blogUrl, firstCover, getBlogCategories, getBlogTags, getPosts } from "@/lib/blog";
import { BlogCard, BlogEmpty, BlogFilters, BlogHeader, BlogPagination } from "@/components/blog/BlogParts";

const PAGE_SIZE = 9;
const pageOf = (sp) => Math.max(1, parseInt(sp?.page, 10) || 1);

export async function generateMetadata({ searchParams }) {
    const page = pageOf(searchParams);
    const title = `Blog – Guides, Tips & Stories | ${SITE_NAME}`;
    const description = `Read the ${SITE_NAME} journal: product guides, care tips and stories from our team.`;
    const url = page > 1 ? blogUrl(`?page=${page}`) : blogUrl();
    const cover = firstCover(await getPosts({ limit: 1 }));
    const images = cover ? [cover] : [];
    return {
        title: page > 1 ? `${title} (Page ${page})` : title,
        description,
        alternates: { canonical: url },
        openGraph: { title, description, url, siteName: SITE_NAME, type: "website", images },
        twitter: { card: images.length ? "summary_large_image" : "summary", title, description, images },
    };
}

export default async function BlogIndexPage({ searchParams }) {
    const page = pageOf(searchParams);
    const [posts, categories, tags] = await Promise.all([getPosts({ page, limit: PAGE_SIZE }), getBlogCategories(), getBlogTags()]);
    if (posts.notFound) notFound();
    const list = posts.data?.posts || [];
    const pagination = posts.data?.pagination || { pages: 1 };
    if (page > 1 && list.length === 0 && !posts.error) notFound();

    const jsonLd = {
        "@context": "https://schema.org",
        "@type": "Blog",
        name: `${SITE_NAME} Journal`,
        url: blogUrl(),
        blogPost: list.map((p) => ({ "@type": "BlogPosting", headline: p.title, url: blogUrl(`/${p.slug}`), datePublished: p.publishedAt })),
    };

    return (
        <div className="bg-white">
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
            <BlogHeader title="Our Journal" description="Guides, tips and stories from our team." />
            <BlogFilters categories={categories.data?.items || []} tags={tags.data?.items || []} />
            <div className="mx-auto max-w-6xl px-4 pb-24">
                {list.length === 0 ? (
                    <BlogEmpty message={posts.error ? "We couldn't load the blog right now. Please try again in a moment." : undefined} />
                ) : (
                    <div className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
                        {list.map((p) => <BlogCard key={p.id} post={p} />)}
                    </div>
                )}
                <BlogPagination basePath="/blog" page={page} pages={pagination.pages} />
            </div>
        </div>
    );
}
