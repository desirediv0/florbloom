import Link from "next/link";
import { notFound } from "next/navigation";
import { SITE_NAME, SITE_URL } from "@/lib/seo";
import { getSeoPage, getCategoryProducts, metaDescriptionFor, metaTitleFor } from "@/lib/blog";
import { ProductCard } from "@/components/products/ProductCard";

const pageUrl = (slug) => `${SITE_URL}/pages/${slug}`;

export async function generateMetadata({ params }) {
    const res = await getSeoPage(params.slug);
    const p = res.data?.page;
    if (!p) return { title: `${SITE_NAME}`, robots: { index: false, follow: true } };
    const title = metaTitleFor(p.title, p.metaTitle);
    const description = metaDescriptionFor({ custom: p.metaDescription, html: p.description, title: p.title, pad: `Explore ${p.title} at ${SITE_NAME}.` });
    const url = pageUrl(p.slug);
    return {
        title,
        description,
        ...(p.keywords ? { keywords: p.keywords } : {}),
        alternates: { canonical: url },
        openGraph: { title, description, url, siteName: SITE_NAME, type: "website" },
        twitter: { card: "summary", title, description },
    };
}

export default async function SeoLandingPage({ params }) {
    const res = await getSeoPage(params.slug);
    if (res.notFound || !res.data?.page) notFound();
    const p = res.data.page;
    const products = p.category ? (await getCategoryProducts(p.category.slug, 12)).data?.products || [] : [];
    const faqs = (p.faqs || []).filter((f) => f.question && f.answer);

    const jsonLd = [
        {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
                { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
                { "@type": "ListItem", position: 2, name: p.title, item: pageUrl(p.slug) },
            ],
        },
        ...(faqs.length
            ? [{
                "@context": "https://schema.org",
                "@type": "FAQPage",
                mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })),
            }]
            : []),
    ];

    return (
        <article className="bg-white">
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
            <header className="mx-auto max-w-4xl px-4 pb-6 pt-12 text-center sm:pt-16">
                <h1 className="font-display text-3xl leading-tight text-noir sm:text-5xl">{p.title}</h1>
            </header>

            {p.description && (
                <div className="mx-auto max-w-4xl px-4">
                    <div className="blog-content" dangerouslySetInnerHTML={{ __html: p.description }} />
                </div>
            )}

            {products.length > 0 && (
                <section className="mx-auto max-w-6xl px-4 py-10" aria-label={`${p.category.name} products`}>
                    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
                        {products.map((product) => <ProductCard key={product.id} product={product} />)}
                    </div>
                    <div className="mt-8 text-center">
                        <Link href={`/category/${p.category.slug}`} className="text-sm uppercase tracking-[0.15em] underline">View all {p.category.name}</Link>
                    </div>
                </section>
            )}

            {p.additionalContent && (
                <div className="mx-auto max-w-4xl px-4">
                    <div className="blog-content" dangerouslySetInnerHTML={{ __html: p.additionalContent }} />
                </div>
            )}

            {faqs.length > 0 && (
                <section className="mx-auto max-w-3xl px-4 pb-20 pt-10">
                    <h2 className="mb-4 font-display text-2xl text-noir">Frequently asked questions</h2>
                    <div className="divide-y divide-line border-y border-line">
                        {faqs.map((f, i) => (
                            <details key={i} className="group py-4">
                                <summary className="cursor-pointer list-none font-medium text-noir">{f.question}</summary>
                                <p className="mt-2 text-sm leading-relaxed text-stone">{f.answer}</p>
                            </details>
                        ))}
                    </div>
                </section>
            )}
        </article>
    );
}
