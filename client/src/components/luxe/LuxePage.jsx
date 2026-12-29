import Image from "next/image";
import Link from "next/link";
import Price from "@/components/products/Price";
import { loadPublic } from "@/lib/server-data";
import { cn } from "@/lib/utils";

const INTRO = "A small collection for anniversaries, weddings and the people who have everything. Larger blooms, fuller boxes and very little else.";
const PLATES = 3; // pieces shown large before the rest
const SPACE = "px-5 sm:px-10 lg:px-16";
const LINK = "underline decoration-1 underline-offset-[6px] transition-colors hover:text-bloom-dark";

const plainText = (html) => (html || "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
const soldOut = (p) => p.variants.length > 0 && p.variants.every((v) => (v.stock ?? v.quantity) <= 0);
const picture = (p) => p.image || p.variants.find((v) => v.images?.length)?.images[0].url || "/placeholder.jpg";

const PriceLine = ({ product, className }) =>
  soldOut(product) ? <span className={cn("text-stone", className)}>Sold out</span> : <Price product={product} linked className={className} />;

/** One piece across the page: the photo runs to the edge of the screen, the words stay small beside it */
function Plate({ product, flip }) {
  return (
    <article className="grid items-end md:grid-cols-12">
      <Link href={`/products/${product.slug}`} tabIndex={-1} aria-hidden="true" className={cn("group relative block aspect-[4/5] overflow-hidden bg-bloom-mist md:col-span-7 md:aspect-square", flip && "md:order-2")}>
        <Image src={picture(product)} alt="" fill sizes="(max-width: 768px) 100vw, 58vw" className="object-cover transition-transform duration-1200 ease-luxe group-hover:scale-[1.03] motion-reduce:transform-none" />
      </Link>
      <div className={cn("px-5 pt-7 sm:px-10 md:col-span-5 md:pb-2 md:pt-0 lg:px-16", flip && "md:order-1")}>
        <h2 className="font-display text-[36px] leading-[1.05] text-bloom-ink lg:text-[56px]">
          <Link href={`/products/${product.slug}`}>{product.name}</Link>
        </h2>
        <p className="mt-4 line-clamp-4 max-w-[36ch] text-[16px] leading-relaxed text-stone">{plainText(product.description)}</p>
        <p className="mt-6 text-[17px] text-bloom-ink"><PriceLine product={product} /></p>
        <Link href={`/products/${product.slug}`} aria-label={`View ${product.name}`} className={cn("mt-6 inline-block py-1 text-[16px] text-bloom-ink", LINK)}>View this piece</Link>
      </div>
    </article>
  );
}

/** The Luxe category. Its text and photo come from the category in the admin, its products from the "luxe" category. */
export default async function LuxePage({ category }) {
  const data = await loadPublic("/public/products?category=luxe&limit=60");
  // Sold-out pieces go last, so they never take one of the large places
  const products = [...(data?.products || [])].sort((a, b) => soldOut(a) - soldOut(b));
  const plates = products.slice(0, PLATES);
  const rest = products.slice(PLATES);

  return (
    <div className="overflow-hidden bg-white">
      <section className="relative">
        <h1 className="select-none px-3 pt-8 font-display text-[clamp(140px,34vw,600px)] leading-[0.86] tracking-[-0.03em] text-bloom-ink sm:px-8 md:pt-12 lg:px-12">Luxe</h1>
        <div className={cn("grid gap-8 pb-20 md:grid-cols-12 md:pb-32", SPACE)}>
          <p className="order-2 max-w-[34ch] text-[18px] leading-relaxed text-bloom-ink md:order-1 md:col-span-5 md:self-end lg:text-[21px]">
            {plainText(category?.description) || INTRO}
          </p>
          <div className="relative order-1 -mt-[12vw] md:order-2 md:col-span-7 md:-mt-[19vw]">
            {category?.image ? (
              <Image src={category.image} alt="" width={1200} height={1400} priority sizes="(max-width: 768px) 90vw, 50vw" className="ml-auto aspect-[5/6] w-[86%] object-cover" />
            ) : (
              <Image src="/art/hatbox-luxe.webp" alt="A lilac hatbox filled with lotus, roses and peonies, tied with a gold bow" width={900} height={900} priority sizes="(max-width: 768px) 90vw, 50vw" className="mx-auto w-[86%] max-w-[680px] md:mr-0" />
            )}
          </div>
        </div>
      </section>

      {products.length === 0 && (
        <p className={cn("pb-28 text-[18px] text-stone", SPACE)}>
          New pieces are on their way. Until then, <Link href="/category/flowers" className={cn("text-bloom-ink", LINK)}>see our flowers</Link>.
        </p>
      )}

      <div className="space-y-20 md:space-y-36">
        {plates.map((p, i) => <Plate key={p.id} product={p} flip={i % 2 === 1} />)}
      </div>

      {rest.length > 0 && (
        <section aria-label="More from Luxe" className={cn("pt-20 md:pt-36", SPACE)}>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-12 sm:gap-x-8 lg:grid-cols-3 lg:gap-x-14 lg:gap-y-24">
            {rest.map((p) => (
              <li key={p.id}>
                <Link href={`/products/${p.slug}`} className="group block">
                  <span className="relative block aspect-[4/5] overflow-hidden bg-bloom-mist">
                    <Image src={picture(p)} alt="" fill sizes="(max-width: 1024px) 50vw, 30vw" className="object-cover transition-transform duration-1200 ease-luxe group-hover:scale-[1.03] motion-reduce:transform-none" />
                  </span>
                  <span className="mt-4 block font-display text-[19px] leading-tight text-bloom-ink sm:text-[24px]">{p.name}</span>
                  <PriceLine product={p} className="mt-1.5 block text-[15px] text-stone" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={cn("mt-24 bg-bloom-ink py-20 text-white md:mt-40 md:py-32", SPACE)}>
        <h2 className="max-w-[16ch] font-display text-[38px] leading-[1.08] sm:text-[52px] lg:text-[76px]">Every piece arrives at the hour you choose.</h2>
        <div className="mt-12 grid gap-8 text-[16px] leading-relaxed text-white/80 sm:grid-cols-2 md:mt-20 lg:grid-cols-12">
          <p className="max-w-[36ch] lg:col-span-4">Pick a date and a time slot, midnight included, anywhere we deliver in Delhi and Gurugram.</p>
          <p className="max-w-[36ch] lg:col-span-4">Add a greeting card with your own words. We print it and send it along, free.</p>
          <p className="max-w-[36ch] lg:col-span-4">
            Planning a wedding or something larger? <Link href="/contact" className="text-white underline decoration-1 underline-offset-[6px] hover:text-bloom-lilac">Tell us what you have in mind</Link>.
          </p>
        </div>
      </section>
    </div>
  );
}
