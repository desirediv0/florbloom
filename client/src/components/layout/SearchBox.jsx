"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { IconArrowRight, IconSearch, IconTrendingUp } from "@tabler/icons-react";
import Price from "@/components/products/Price";
import { lookOf } from "@/lib/storefront";
import { cn, fetchApi } from "@/lib/utils";

const resultsUrl = (text) => `/products?search=${encodeURIComponent(text)}`;
const TITLE = "mb-3 text-[14px] font-medium text-bloom-ink";
const CHIP = "inline-flex h-10 items-center gap-1.5 rounded-full border border-line px-4 text-[14px] text-bloom-ink transition-colors hover:border-bloom-dark hover:bg-bloom-mist focus-visible:border-bloom-dark focus-visible:outline-none";

// Not a category, but shown with them
const SUBSCRIPTIONS = { id: "subscriptions", name: "Subscriptions", href: "/flower-subscription", words: ["subscriptions", "weekly", "monthly"] };

// Loaded once, the first time a search box is opened
let popularSearches = null;

function PopularSearches({ searches }) {
  if (!searches.length) return null;
  return (
    <section>
      <h2 className={TITLE}>Popular searches</h2>
      <ul className="flex flex-wrap gap-2">
        {searches.map((text) => (
          <li key={text}><Link href={resultsUrl(text)} className={CHIP}><IconTrendingUp className="h-4 w-4 text-bloom-dark" stroke={1.6} />{text}</Link></li>
        ))}
      </ul>
    </section>
  );
}

function Chips({ title, items, path }) {
  if (!items.length) return null;
  return (
    <section>
      <h2 className={TITLE}>{title}</h2>
      <ul className="flex flex-wrap gap-2">
        {items.map((item) => <li key={item.id}><Link href={`/${path}/${item.slug}`} className={CHIP}>{item.name}</Link></li>)}
      </ul>
    </section>
  );
}

/** Before anything is typed: popular searches, categories, people and occasions */
function Ideas({ shop, occasions, people, searches }) {
  return (
    <div className="space-y-6">
      <PopularSearches searches={searches} />
      {shop.length > 0 && (
        <section>
          <h2 className={TITLE}>Categories</h2>
          <ul className="flex flex-wrap gap-x-5 gap-y-3">
            {shop.map((c) => {
              const { src, tint, isPhoto } = lookOf(c);
              return (
                <li key={c.id}>
                  <Link href={`/category/${c.slug}`} className="group block w-[72px] text-center">
                    <span className={`petal relative block aspect-square overflow-hidden ${tint}`}>
                      <Image src={src} alt="" fill sizes="72px" className={isPhoto ? "object-cover" : "object-contain p-1.5"} />
                    </span>
                    <span className="mt-1.5 block text-[13px] text-bloom-ink group-hover:text-bloom-dark">{c.name}</span>
                  </Link>
                </li>
              );
            })}
            <li>
              <Link href={SUBSCRIPTIONS.href} className="group block w-[72px] text-center">
                <span className="petal relative block aspect-square overflow-hidden bg-bloom-sage">
                  <Image src="/art/vase.webp" alt="" fill sizes="72px" className="object-contain p-1.5" />
                </span>
                <span className="mt-1.5 block text-[13px] text-bloom-ink group-hover:text-bloom-dark">{SUBSCRIPTIONS.name}</span>
              </Link>
            </li>
          </ul>
        </section>
      )}
      <Chips title="Shop by relation" items={people} path="subcategory" />
      <Chips title="Shop by occasion" items={occasions} path="subcategory" />
    </div>
  );
}

/** While typing: matching lists first, then products */
function Results({ query, results, shop, occasions, people, searches }) {
  const words = query.toLowerCase().split(/\s+/).filter((w) => w.length > 1);
  const matches = [...shop.map((c) => ({ ...c, path: "category" })), ...[...people, ...occasions].map((c) => ({ ...c, path: "subcategory" })), SUBSCRIPTIONS]
    .filter((c) => words.some((w) => (c.words || c.name.toLowerCase().split(/\s+/)).some((part) => part.startsWith(w))))
    .slice(0, 4);
  const { products, total } = results;

  return (
    <div className="space-y-6">
      {matches.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {matches.map((c) => <li key={c.id}><Link href={c.href || `/${c.path}/${c.slug}`} className={CHIP}>{c.name}</Link></li>)}
        </ul>
      )}
      {products.length > 0 ? (
        <section>
          <h2 className="sr-only">Products</h2>
          <ul className="-mx-2">
            {products.map((p) => (
              <li key={p.id}>
                <Link href={`/products/${p.slug}`} className="flex items-center gap-4 rounded-xl p-2 transition-colors hover:bg-bloom-mist focus-visible:bg-bloom-mist focus-visible:outline-none">
                  <span className="relative h-16 w-[52px] shrink-0 overflow-hidden rounded-lg bg-bloom-mist">
                    <Image src={p.image || "/placeholder.jpg"} alt="" fill sizes="52px" className="object-cover" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[15px] text-bloom-ink">{p.name}</span>
                    <Price product={p} linked className="text-[14px] text-stone" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <Link href={resultsUrl(query)} className="mt-3 inline-flex items-center gap-1.5 text-[15px] text-bloom-dark underline-offset-4 hover:underline">
            See {total === 1 ? "the result" : `all ${total} results`}
            <IconArrowRight className="h-4 w-4" stroke={1.8} />
          </Link>
        </section>
      ) : (
        <>
          {matches.length === 0 && <p className="text-[15px] text-stone">Nothing found for “{query}”. Try a flower, an occasion or a person.</p>}
          <PopularSearches searches={searches} />
        </>
      )}
    </div>
  );
}

export default function SearchBox({ id, className, shop, occasions, people }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const box = useRef(null);
  const input = useRef(null);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [searches, setSearches] = useState(popularSearches || []);
  const [results, setResults] = useState(null); // { query, products, total }
  const query = text.trim();
  const typing = query.length > 1;

  // Any navigation closes the panel
  useEffect(() => {
    setOpen(false);
    setText("");
  }, [pathname, params]);

  useEffect(() => {
    if (!open) return;
    if (!popularSearches) {
      fetchApi("/public/popular-searches")
        .then((res) => setSearches((popularSearches = res.data.searches)))
        .catch(() => {}); // the rest of the panel works without them
    }
    const onDown = (e) => !box.current?.contains(e.target) && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  useEffect(() => {
    if (!typing) return setResults(null);
    let active = true;
    const timer = setTimeout(() => {
      fetchApi(`/public/search-suggestions?q=${encodeURIComponent(query)}`)
        .then((res) => active && setResults({ query, ...res.data }))
        .catch(() => active && setResults(null));
    }, 200);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, typing]);

  const submit = (e) => {
    e.preventDefault();
    if (!query) return input.current.focus();
    input.current.blur();
    setOpen(false);
    router.push(resultsUrl(query));
  };

  const onKeyDown = (e) => {
    if (e.key === "Escape" && open) {
      e.preventDefault(); // keeps what was typed
      input.current.focus();
      setOpen(false);
    } else if (["ArrowDown", "ArrowUp"].includes(e.key) && open) {
      e.preventDefault();
      const stops = [input.current, ...box.current.querySelectorAll("[data-panel] a")];
      const next = stops.indexOf(document.activeElement) + (e.key === "ArrowDown" ? 1 : -1);
      stops[(next + stops.length) % stops.length].focus();
    }
  };

  const lists = { shop, occasions, people, searches };
  return (
    <div
      ref={box}
      className={cn("lg:relative", open && "lg:z-30", className)}
      onKeyDown={onKeyDown}
      onBlur={(e) => e.relatedTarget && !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}
    >
      {open && <div aria-hidden="true" onClick={() => setOpen(false)} className="fixed inset-0 -z-10 bg-bloom-ink/30" />}
      <form role="search" onSubmit={submit} className="relative">
        <label htmlFor={id} className="sr-only">Search the store</label>
        <span id={`${id}-hint`} className="sr-only">Suggestions appear below. Use the down arrow to reach them.</span>
        <input
          ref={input} id={id} type="search" value={text} autoComplete="off" enterKeyHint="search"
          onChange={(e) => { setText(e.target.value); setOpen(true); }}
          onFocus={(e) => !box.current.querySelector("[data-panel]")?.contains(e.relatedTarget) && setOpen(true)}
          onClick={() => setOpen(true)}
          aria-describedby={`${id}-hint`}
          placeholder="Search flowers, cakes and gifts"
          className="h-12 w-full rounded-full border border-transparent bg-bloom-mist pl-5 pr-14 text-[16px] text-bloom-ink placeholder:text-stone focus:border-bloom focus:bg-white focus:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        <button aria-label="Search" className="absolute right-1.5 top-1.5 flex h-9 w-9 items-center justify-center rounded-full bg-bloom-dark text-white transition-colors hover:bg-bloom-ink">
          <IconSearch className="h-[18px] w-[18px]" stroke={2} />
        </button>
      </form>
      {open && (
        <div
          id={`${id}-panel`} data-panel data-lenis-prevent
          className="absolute inset-x-0 top-full max-h-[calc(100dvh-190px)] overflow-y-auto overscroll-contain border-t border-line bg-white p-5 shadow-[0_30px_60px_-30px_rgba(42,27,64,.5)] lg:mt-3 lg:max-h-[min(640px,calc(100dvh-110px))] lg:left-1/2 lg:right-auto lg:w-full lg:min-w-[600px] lg:-translate-x-1/2 lg:rounded-2xl lg:border lg:p-7"
        >
          {typing && results ? <Results {...lists} {...{ results }} query={results.query} /> : <Ideas {...lists} />}
          <p role="status" className="sr-only">{typing && results ? `${results.total} products found` : ""}</p>
        </div>
      )}
    </div>
  );
}
