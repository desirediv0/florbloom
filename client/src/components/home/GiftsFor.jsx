import Image from "next/image";
import Link from "next/link";
import { lookOf } from "@/lib/storefront";
import { Heading, WRAP } from "./Heading";

export default function GiftsFor({ people }) {
  if (!people.length) return null;
  return (
    <section className={`${WRAP} pt-14 md:pt-20`}>
      <Heading title="Every person has their flower" text="Start with who it is for and we will show you what suits them." />
      <ul className="no-scrollbar -mx-4 flex gap-4 overflow-x-auto px-4 sm:mx-0 sm:gap-6 sm:px-0 lg:grid lg:grid-cols-7">
        {people.slice(0, 7).map((p) => {
          const { src, tint, isPhoto } = lookOf(p);
          return (
            <li key={p.id} className="w-[128px] shrink-0 sm:w-[150px] lg:w-auto">
              <Link href={`/subcategory/${p.slug}`} className="group block text-center">
                <span className={`petal relative block aspect-square overflow-hidden ${tint}`}>
                  <Image src={src} alt="" fill sizes="180px" className={`transition-transform duration-700 ease-luxe ${isPhoto ? "object-cover group-hover:scale-105" : "object-contain p-2 group-hover:rotate-[24deg]"}`} />
                </span>
                <span className="mt-3 block text-[16px] text-bloom-ink group-hover:text-bloom-dark">{p.name}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
