import Image from "next/image";
import Link from "next/link";
import { WRAP } from "@/components/home/Heading";

export const metadata = {
  title: "About Us | Florbloom",
  description: "Florbloom delivers fresh flowers, cakes, plants and personalised gifts in Delhi and Gurugram.",
  alternates: { canonical: "/about" },
};

// Only what is true today. The brand's own story, founder and team are added once the client sends them.
const PARTS = [
  { title: "Flowers and gifts", text: "Bouquets, cakes, plants and gifts with a name or photo on them. Add a free greeting card with your own message to any order.", art: "bouquet-blush", href: "/products", link: "See all gifts" },
  { title: "Luxe", text: "Our most special flowers and gifts, for the days that ask for something more.", art: "hatbox-luxe", href: "/category/luxe", link: "See Luxe" },
  { title: "Homes, offices and events", text: "Fresh flowers on the day you choose, gifts for your team, and decor for birthdays and weddings.", art: "decor-wedding", href: "/birthday-wedding-decor", link: "See event decor" },
];

export default function AboutPage() {
  return (
    <div className="bg-white">
      <section className="overflow-hidden bg-bloom-mist">
        <div className={`${WRAP} grid items-center gap-6 py-12 md:grid-cols-[1.15fr_1fr] md:py-16`}>
          <div>
            <h1 className="font-display text-[44px] leading-[1.03] text-bloom-ink sm:text-[60px] lg:text-[74px]">Flowers for the people you love</h1>
            <p className="mt-5 max-w-[46ch] text-[17px] leading-relaxed text-bloom-ink/80 lg:text-[19px]">
              Florbloom delivers fresh flowers, cakes, plants and personalised gifts in Delhi and Gurugram. You choose the day and the time, and we bring them to the door.
            </p>
          </div>
          <Image src="/art/bouquet-lilac.webp" alt="A bouquet of purple and white flowers" width={900} height={900} priority sizes="(max-width: 768px) 80vw, 460px" className="mx-auto w-[78%] max-w-[460px] md:w-full" />
        </div>
      </section>
      <section className={`${WRAP} grid gap-10 py-14 md:grid-cols-3 md:gap-8 md:py-20`}>
        {PARTS.map((p) => (
          <div key={p.title}>
            <div className="relative aspect-[4/3] overflow-hidden rounded-[24px] bg-bloom-mist">
              <Image src={`/art/${p.art}.webp`} alt="" fill sizes="(max-width: 768px) 100vw, 420px" className="object-contain p-5" />
            </div>
            <h2 className="mt-5 font-display text-[26px] leading-tight text-bloom-ink">{p.title}</h2>
            <p className="mt-2 max-w-[46ch] text-[16px] leading-relaxed text-stone">{p.text}</p>
            <Link href={p.href} className="mt-3 inline-block py-1 text-[15px] text-bloom-dark underline underline-offset-4">{p.link}</Link>
          </div>
        ))}
      </section>
      <section className="bg-bloom-ink">
        <div className={`${WRAP} flex flex-col items-start gap-6 py-12 md:flex-row md:items-center md:justify-between md:py-14`}>
          <h2 className="max-w-[24ch] font-display text-[30px] leading-[1.15] text-white sm:text-[38px]">Have a question about a gift or an event?</h2>
          <Link href="/contact" className="inline-flex h-12 shrink-0 items-center rounded-full bg-white px-7 text-[15px] text-bloom-ink hover:bg-bloom-lilac">Contact us</Link>
        </div>
      </section>
    </div>
  );
}
