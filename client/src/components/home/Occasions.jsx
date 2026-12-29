import Image from "next/image";
import Link from "next/link";
import { lookOf } from "@/lib/storefront";
import { Heading, WRAP } from "./Heading";

export default function Occasions({ occasions }) {
  if (!occasions.length) return null;
  return (
    <section className={`${WRAP} pt-12 md:pt-16`}>
      <Heading title="What are you celebrating?" />
      <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 lg:gap-5">
        {occasions.slice(0, 8).map((o) => {
          const { src, tint, isPhoto } = lookOf(o);
          return (
            <li key={o.id}>
              <Link href={`/subcategory/${o.slug}`} className={`group relative block h-[150px] overflow-hidden rounded-[18px] sm:h-[190px] ${tint}`}>
                <Image
                  src={src} alt="" width={400} height={400} sizes="(max-width: 1024px) 40vw, 240px"
                  className={isPhoto
                    ? "absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                    : "absolute -bottom-7 -right-5 h-[82%] w-auto transition-transform duration-500 group-hover:-translate-y-2 sm:-bottom-10 sm:-right-4 sm:h-[104%]"}
                />
                {isPhoto && <span className="absolute inset-0 bg-gradient-to-b from-bloom-ink/60 to-transparent" />}
                <span className={`absolute left-4 top-3.5 max-w-[62%] font-display text-[18px] leading-tight sm:left-5 sm:top-5 sm:text-[23px] ${isPhoto ? "text-white" : "text-bloom-ink"}`}>{o.name}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
