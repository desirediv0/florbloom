import Image from "next/image";
import Link from "next/link";
import { lookOf } from "@/lib/storefront";
import { WRAP } from "./Heading";

export default function CategoryStrip({ categories }) {
  if (!categories.length) return null;
  return (
    <nav aria-label="Shop by category" className={`${WRAP} pt-4 md:pt-5`}>
      <ul className="no-scrollbar -mx-4 flex gap-4 overflow-x-auto px-4 sm:mx-0 sm:justify-center sm:gap-8 sm:px-0 lg:gap-14">
        {categories.map((c) => {
          const { src, tint, isPhoto } = lookOf(c);
          return (
            <li key={c.id} className="shrink-0">
              <Link href={`/category/${c.slug}`} className="group block w-[72px] text-center sm:w-[84px]">
                <span className={`petal relative block aspect-square overflow-hidden ${tint}`}>
                  <Image src={src} alt="" fill sizes="104px" className={`transition-transform duration-500 group-hover:scale-110 ${isPhoto ? "object-cover" : "object-contain p-1.5"}`} />
                </span>
                <span className="mt-2 block text-[13px] text-bloom-ink group-hover:text-bloom-dark sm:text-[15px]">{c.name}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
