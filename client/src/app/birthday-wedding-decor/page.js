import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { IconArrowRight } from "@tabler/icons-react";
import { WRAP } from "@/components/home/Heading";
import DecorForm from "@/components/decor/DecorForm";
import { SITE_NAME, SITE_URL } from "@/lib/seo";

const URL = `${SITE_URL}/birthday-wedding-decor`;
const title = `Birthday & Wedding Decor | ${SITE_NAME}`;
const description = "Flowers, balloons and backdrops for birthdays, weddings and anniversaries. Tell us the date, the venue and your theme to get a quote.";

export const metadata = {
  title,
  description,
  alternates: { canonical: URL },
  openGraph: { title, description, url: URL, siteName: SITE_NAME, type: "website" },
};

const EVENTS = [
  {
    event: "birthday",
    title: "Birthdays",
    text: "Balloons, a backdrop for the photos and flowers around the cake table, in the colours or theme you choose.",
    action: "Plan a birthday",
    art: "decor-birthday",
    alt: "A ring of balloons and flowers behind a birthday cake",
    tint: "bg-bloom-butter",
  },
  {
    event: "wedding",
    title: "Weddings",
    text: "Flower arches, stage and table flowers, for the wedding day or the smaller functions around it.",
    action: "Plan a wedding",
    art: "decor-wedding",
    alt: "A wedding arch covered in white, lilac and blush flowers",
    tint: "bg-bloom-lilac",
  },
];

export default function DecorPage() {
  return (
    <div className="bg-white">
      <section className={`${WRAP} grid gap-5 pb-9 pt-10 md:grid-cols-12 md:items-end md:pb-12 md:pt-16`}>
        <h1 className="font-display text-[42px] leading-[1.04] text-bloom-ink sm:text-[60px] md:col-span-7 lg:text-[76px]">Birthday and wedding decor</h1>
        <p className="max-w-[44ch] text-[16px] leading-relaxed text-stone md:col-span-5 lg:text-[18px]">
          Flowers, balloons and backdrops for your event. Tell us the date and the place, and we will plan the decor with you.
        </p>
      </section>

      <div className={`${WRAP} grid gap-4 md:grid-cols-2 md:gap-5`}>
        {EVENTS.map((e) => (
          <section key={e.event} className={`flex flex-col overflow-hidden rounded-[24px] px-6 pt-8 sm:px-10 sm:pt-10 ${e.tint}`}>
            <h2 className="font-display text-[32px] leading-[1.1] text-bloom-ink sm:text-[42px]">{e.title}</h2>
            <p className="mt-3 max-w-[42ch] text-[15px] leading-relaxed text-bloom-ink/80 sm:text-[16px]">{e.text}</p>
            <Link href={`?event=${e.event}#enquiry`} className="group mt-6 inline-flex h-12 items-center gap-2 self-start rounded-full bg-bloom-ink px-6 text-[15px] text-white transition-colors hover:bg-bloom-dark">
              {e.action}
              <IconArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" stroke={1.8} />
            </Link>
            <Image src={`/art/${e.art}.webp`} alt={e.alt} width={1100} height={1100} priority sizes="(max-width: 768px) 90vw, 560px" className="mx-auto mt-auto w-full max-w-[540px] pb-4 pt-8" />
          </section>
        ))}
      </div>

      <section id="enquiry" className="mt-16 scroll-mt-28 bg-bloom-mist py-14 md:mt-24 md:py-20 lg:scroll-mt-32">
        <div className={`${WRAP} grid gap-9 lg:grid-cols-12 lg:gap-14`}>
          <div className="lg:col-span-4">
            <h2 className="font-display text-[32px] leading-[1.12] text-bloom-ink sm:text-[42px]">Tell us about your event</h2>
            <p className="mt-4 max-w-[44ch] text-[16px] leading-relaxed text-stone">
              Share what you know so far. We will get in touch by phone or email to talk through ideas and give you a quote.
            </p>
            <p className="mt-4 max-w-[44ch] text-[16px] leading-relaxed text-stone">Sending this form is free and does not book anything.</p>
          </div>
          <div className="lg:col-span-8">
            <Suspense fallback={<div className="min-h-[640px] rounded-[24px] bg-white" />}><DecorForm /></Suspense>
          </div>
        </div>
      </section>
    </div>
  );
}
