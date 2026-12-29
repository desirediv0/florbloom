import Image from "next/image";
import Link from "next/link";
import { IconArrowRight } from "@tabler/icons-react";
import { WRAP } from "./Heading";

export default function LuxeBand() {
  return (
    <section className="relative mt-16 overflow-hidden bg-bloom-ink md:mt-24">
      <div className={`${WRAP} grid items-center gap-2 pt-14 md:grid-cols-2 md:gap-10 md:pt-0`}>
        <div className="md:py-20">
          <h2 className="font-display text-[52px] leading-none text-white sm:text-[72px] lg:text-[96px]">Luxe</h2>
          <p className="mt-5 max-w-[42ch] text-[16px] leading-relaxed text-white/80 lg:text-[18px]">
            Larger stems, fuller boxes and a quieter palette. A small collection for anniversaries, weddings and the people who have everything.
          </p>
          <Link href="/category/luxe" className="mt-8 inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-[15px] text-bloom-ink transition-colors hover:bg-bloom-lilac">
            Enter Luxe
            <IconArrowRight className="h-4 w-4" stroke={1.8} />
          </Link>
        </div>
        <Image src="/art/hatbox-luxe.webp" alt="A lilac hatbox filled with lotus, roses and peonies, tied with a gold bow" width={900} height={900} sizes="(max-width: 768px) 90vw, 560px" className="mx-auto w-full max-w-[380px] md:max-w-[540px] md:self-end" />
      </div>
    </section>
  );
}
