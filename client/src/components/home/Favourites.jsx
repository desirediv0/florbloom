"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { IconArrowRight } from "@tabler/icons-react";
import { ProductCard } from "@/components/products/ProductCard";
import { Heading, WRAP } from "./Heading";

/** Products marked "featured" in the admin, one tab per category. */
export default function Favourites({ products, categories }) {
  const inCategory = (slug) => products.filter((p) => p.category?.slug === slug);
  const tabs = categories.map((c) => ({ ...c, items: inCategory(c.slug) })).filter((c) => c.items.length);
  const [active, setActive] = useState(tabs[0]?.slug);
  const tabRefs = useRef([]);
  if (!tabs.length) return null;
  const tab = tabs.find((t) => t.slug === active) || tabs[0];

  const onKeyDown = (e, i) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = (i + step + tabs.length) % tabs.length;
    setActive(tabs[next].slug);
    tabRefs.current[next]?.focus();
  };

  return (
    <section className="mt-14 bg-bloom-mist py-12 md:mt-20 md:py-16">
      <div className={WRAP}>
        <Heading title="Florbloom favourites" text="The bouquets, cakes and gifts we would send ourselves." href="/products" linkText="View all" />
        <div role="tablist" aria-label="Favourites by category" className="no-scrollbar -mx-4 mb-6 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          {tabs.map((t, i) => {
            const on = t.slug === tab.slug;
            return (
              <button
                key={t.slug} ref={(el) => { tabRefs.current[i] = el; }} role="tab" id={`fav-tab-${t.slug}`} aria-selected={on} aria-controls="fav-panel" tabIndex={on ? 0 : -1}
                onClick={() => setActive(t.slug)} onKeyDown={(e) => onKeyDown(e, i)}
                className={`h-11 shrink-0 rounded-full px-5 text-[15px] transition-colors ${on ? "bg-bloom-dark text-white" : "bg-white text-bloom-ink hover:bg-bloom-lilac"}`}
              >
                {t.name}
              </button>
            );
          })}
        </div>
        <div role="tabpanel" id="fav-panel" aria-labelledby={`fav-tab-${tab.slug}`}>
          <ul className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 sm:mx-0 sm:gap-5 sm:px-0 lg:grid lg:grid-cols-4">
            {tab.items.slice(0, 8).map((p) => (
              <li key={p.id} className="w-[62vw] max-w-[260px] shrink-0 snap-start scroll-ml-4 lg:w-auto lg:max-w-none">
                <ProductCard product={p} />
              </li>
            ))}
          </ul>
          <Link href={`/category/${tab.slug}`} className="mt-7 inline-flex h-12 items-center gap-2 rounded-full border border-bloom-dark px-6 text-[15px] text-bloom-dark transition-colors hover:bg-bloom-dark hover:text-white">
            All {tab.name.toLowerCase()}
            <IconArrowRight className="h-4 w-4" stroke={1.8} />
          </Link>
        </div>
      </div>
    </section>
  );
}
