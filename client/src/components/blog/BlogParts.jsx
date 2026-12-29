import Link from "next/link";
import { formatDate } from "@/lib/blog";

export function BlogCard({ post }) {
    const category = post.categories?.[0];
    return (
        <article className="group flex flex-col">
            <Link href={`/blog/${post.slug}`} className="block overflow-hidden bg-ivory" style={{ borderRadius: "6px", aspectRatio: "16 / 9" }}>
                {post.coverImage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                        src={post.coverImage}
                        alt={post.coverImageAlt || post.title}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                ) : (
                    <div className="flex h-full items-center justify-center text-[10px] uppercase tracking-[0.3em] text-stone/50">Journal</div>
                )}
            </Link>
            <div className="mt-4 flex items-center gap-3 text-[10px] uppercase tracking-[0.2em] text-stone">
                {category && (
                    <Link href={`/blog/category/${category.slug}`} className="font-medium hover:text-noir" style={{ color: "#B8976A" }}>
                        {category.name}
                    </Link>
                )}
                <span>{formatDate(post.publishedAt)}</span>
            </div>
            <h2 className="mt-2 font-display text-xl leading-snug text-noir">
                <Link href={`/blog/${post.slug}`} className="hover:text-gold-dark transition-colors">{post.title}</Link>
            </h2>
            {post.summary && <p className="mt-2 line-clamp-3 text-sm font-light leading-relaxed text-stone">{post.summary}</p>}
            <Link href={`/blog/${post.slug}`} className="mt-3 text-[11px] uppercase tracking-[0.2em] text-noir underline-offset-4 hover:underline">
                Read more · {post.readingTime} min
            </Link>
        </article>
    );
}

export function BlogHeader({ eyebrow = "The Journal", title, description }) {
    return (
        <header className="mx-auto max-w-3xl px-4 pb-10 pt-14 text-center sm:pt-20">
            <p className="text-[10px] uppercase tracking-[0.35em]" style={{ color: "#B8976A" }}>{eyebrow}</p>
            <h1 className="mt-3 font-display text-3xl text-noir sm:text-5xl">{title}</h1>
            {description && <p className="mx-auto mt-4 max-w-2xl text-[15px] font-light leading-relaxed text-stone">{description}</p>}
        </header>
    );
}

/** Category / tag chips under the page header. */
export function BlogFilters({ categories = [], tags = [], active }) {
    const chip = (href, label, on) => (
        <Link
            key={href}
            href={href}
            className={`rounded-full border px-4 py-1.5 text-[11px] uppercase tracking-[0.15em] transition-colors ${on ? "border-noir bg-noir text-white" : "border-line text-stone hover:border-noir hover:text-noir"}`}
        >
            {label}
        </Link>
    );
    if (categories.length === 0 && tags.length === 0) return null;
    return (
        <nav aria-label="Blog topics" className="mx-auto mb-10 max-w-6xl px-4">
            <div className="flex flex-wrap justify-center gap-2">
                {chip("/blog", "All", !active)}
                {categories.map((c) => chip(`/blog/category/${c.slug}`, c.name, active === `category:${c.slug}`))}
                {tags.slice(0, 8).map((t) => chip(`/blog/tag/${t.slug}`, `#${t.name}`, active === `tag:${t.slug}`))}
            </div>
        </nav>
    );
}

export function BlogPagination({ basePath, page, pages }) {
    if (pages <= 1) return null;
    const href = (p) => (p === 1 ? basePath : `${basePath}?page=${p}`);
    const nums = [];
    for (let p = 1; p <= pages; p++) {
        if (p === 1 || p === pages || Math.abs(p - page) <= 1) nums.push(p);
        else if (nums[nums.length - 1] !== "…") nums.push("…");
    }
    const base = "flex h-9 min-w-9 items-center justify-center rounded-md border px-3 text-xs";
    return (
        <nav aria-label="Pagination" className="mt-14 flex flex-wrap items-center justify-center gap-2">
            {page > 1 && <Link rel="prev" href={href(page - 1)} className={`${base} border-line text-stone hover:border-noir hover:text-noir`}>← Prev</Link>}
            {nums.map((n, i) =>
                n === "…" ? (
                    <span key={`g${i}`} className="px-1 text-stone">…</span>
                ) : (
                    <Link key={n} href={href(n)} aria-current={n === page ? "page" : undefined} className={`${base} ${n === page ? "border-noir bg-noir text-white" : "border-line text-stone hover:border-noir hover:text-noir"}`}>
                        {n}
                    </Link>
                )
            )}
            {page < pages && <Link rel="next" href={href(page + 1)} className={`${base} border-line text-stone hover:border-noir hover:text-noir`}>Next →</Link>}
        </nav>
    );
}

export function BlogEmpty({ message = "No articles yet. Please check back soon." }) {
    return <p className="py-20 text-center text-sm font-light text-stone">{message}</p>;
}
