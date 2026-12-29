import Link from "next/link";
import { notFound } from "next/navigation";
import { SITE_NAME, SITE_URL } from "@/lib/seo";
import { blogUrl, formatDate, getPost, metaDescriptionFor, metaTitleFor } from "@/lib/blog";
import { BlogCard } from "@/components/blog/BlogParts";

export async function generateMetadata({ params }) {
    const res = await getPost(params.slug);
    const post = res.data?.post;
    if (!post) return { title: `Blog | ${SITE_NAME}`, robots: { index: false, follow: true } };

    const title = metaTitleFor(post.title, post.metaTitle);
    const description = metaDescriptionFor({ custom: post.metaDescription, summary: post.summary, html: post.content, title: post.title });
    const url = blogUrl(`/${post.slug}`);
    const image = post.coverImage ? [post.coverImage] : [];

    return {
        title,
        description,
        ...(post.keywords ? { keywords: post.keywords } : {}),
        alternates: { canonical: url },
        openGraph: {
            title,
            description,
            url,
            siteName: SITE_NAME,
            type: "article",
            publishedTime: post.publishedAt,
            modifiedTime: post.updatedAt,
            authors: post.author ? [post.author] : undefined,
            tags: post.tags?.map((t) => t.name),
            images: image,
        },
        twitter: { card: image.length ? "summary_large_image" : "summary", title, description, images: image },
    };
}

export default async function BlogPostPage({ params }) {
    const res = await getPost(params.slug);
    if (res.notFound || !res.data?.post) notFound();
    const { post, related } = res.data;
    const category = post.categories?.[0];
    const description = metaDescriptionFor({ custom: post.metaDescription, summary: post.summary, html: post.content, title: post.title });

    const jsonLd = [
        {
            "@context": "https://schema.org",
            "@type": "BlogPosting",
            headline: post.title,
            description,
            image: post.coverImage ? [post.coverImage] : undefined,
            datePublished: post.publishedAt,
            dateModified: post.updatedAt,
            author: { "@type": "Person", name: post.author || SITE_NAME },
            publisher: { "@type": "Organization", name: SITE_NAME, url: SITE_URL },
            mainEntityOfPage: { "@type": "WebPage", "@id": blogUrl(`/${post.slug}`) },
            keywords: post.keywords || post.tags?.map((t) => t.name).join(", ") || undefined,
        },
        {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
                { "@type": "ListItem", position: 1, name: "Blog", item: blogUrl() },
                ...(category ? [{ "@type": "ListItem", position: 2, name: category.name, item: blogUrl(`/category/${category.slug}`) }] : []),
                { "@type": "ListItem", position: category ? 3 : 2, name: post.title, item: blogUrl(`/${post.slug}`) },
            ],
        },
    ];

    return (
        <article className="bg-white">
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

            <header className="mx-auto max-w-3xl px-4 pb-8 pt-12 text-center sm:pt-16">
                <nav aria-label="Breadcrumb" className="mb-5 text-[10px] uppercase tracking-[0.2em] text-stone">
                    <Link href="/blog" className="hover:text-noir">Blog</Link>
                    {category && (
                        <>
                            <span className="mx-2">/</span>
                            <Link href={`/blog/category/${category.slug}`} className="hover:text-noir" style={{ color: "#8A63C7" }}>{category.name}</Link>
                        </>
                    )}
                </nav>
                <h1 className="font-display text-3xl leading-tight text-noir sm:text-5xl">{post.title}</h1>
                {post.summary && <p className="mx-auto mt-5 max-w-2xl text-base font-light leading-relaxed text-stone">{post.summary}</p>}
                <p className="mt-5 text-[11px] uppercase tracking-[0.2em] text-stone">
                    {post.author ? `${post.author} · ` : ""}
                    <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time> · {post.readingTime} min read
                </p>
            </header>

            {post.coverImage && (
                <div className="mx-auto mb-10 max-w-5xl px-4">
                    <div className="overflow-hidden bg-ivory" style={{ borderRadius: "8px", aspectRatio: "16 / 9" }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={post.coverImage} alt={post.coverImageAlt || post.title} fetchPriority="high" className="h-full w-full object-cover" />
                    </div>
                </div>
            )}

            <div className="mx-auto max-w-3xl px-4">
                <div className="blog-content" dangerouslySetInnerHTML={{ __html: post.content }} />

                {post.tags?.length > 0 && (
                    <div className="mt-12 flex flex-wrap gap-2 border-t border-line pt-6">
                        {post.tags.map((t) => (
                            <Link key={t.id} href={`/blog/tag/${t.slug}`} className="rounded-full border border-line px-3 py-1 text-[11px] uppercase tracking-[0.15em] text-stone transition-colors hover:border-noir hover:text-noir">
                                #{t.name}
                            </Link>
                        ))}
                    </div>
                )}
            </div>

            {related?.length > 0 && (
                <section className="mx-auto mt-20 max-w-6xl px-4 pb-24">
                    <h2 className="mb-8 text-center font-display text-2xl text-noir">Keep reading</h2>
                    <div className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
                        {related.map((p) => <BlogCard key={p.id} post={p} />)}
                    </div>
                </section>
            )}
        </article>
    );
}
