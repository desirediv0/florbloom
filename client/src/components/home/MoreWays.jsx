import Image from "next/image";
import Link from "next/link";
import { IconArrowRight } from "@tabler/icons-react";
import { WRAP } from "./Heading";

const OFFICE = { href: "/corporate-gifting", title: "Gifts for your office", text: "Flowers, plants and hampers for teams and clients, in any quantity.", action: "Corporate gifting", art: "plant", tint: "bg-bloom-sage" };
// The gift finder needs a quiz, made in the admin (Product Finder)
const FINDER = { href: "/product-finder", title: "Not sure what to send?", text: "Answer a few questions and we will suggest something that fits.", action: "Open the gift finder", art: "mug", tint: "bg-bloom-butter" };
const HELP = { href: "/contact", title: "Not sure what to send?", text: "Tell us the occasion and your budget and we will help you choose.", action: "Ask us", art: "mug", tint: "bg-bloom-butter" };

export default function MoreWays({ hasFinder }) {
  return (
    <section className={`${WRAP} grid gap-4 pt-14 md:grid-cols-2 md:gap-5 md:pt-20`}>
      {[OFFICE, hasFinder ? FINDER : HELP].map((c) => (
        <Link key={c.href} href={c.href} className={`group relative block min-h-[250px] overflow-hidden rounded-[24px] p-6 sm:p-9 ${c.tint}`}>
          <h2 className="max-w-[11ch] font-display text-[27px] leading-[1.12] text-bloom-ink sm:max-w-none sm:text-[32px]">{c.title}</h2>
          <p className="mt-2.5 max-w-[24ch] text-[15px] leading-relaxed text-bloom-ink/80 sm:max-w-[30ch]">{c.text}</p>
          <span className="mt-6 inline-flex items-center gap-1.5 text-[15px] text-bloom-dark">
            {c.action}
            <IconArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" stroke={1.8} />
          </span>
          <Image src={`/art/${c.art}.webp`} alt="" width={420} height={420} className="absolute -bottom-6 -right-8 w-[46%] max-w-[250px] transition-transform duration-500 group-hover:-translate-y-2 sm:-right-2" />
        </Link>
      ))}
    </section>
  );
}
