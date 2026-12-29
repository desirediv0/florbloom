import Image from "next/image";
import Link from "next/link";
import { WRAP } from "@/components/home/Heading";
import SubscriptionBuilder from "@/components/subscription/SubscriptionBuilder";
import { loadPublic } from "@/lib/server-data";

export const metadata = {
  title: "Flower Subscription in Delhi & Gurugram | Florbloom",
  description: "Fresh flowers every week, every 2 weeks or every 4 weeks for your home, office or café in Delhi and Gurugram. Choose the size and day.",
  alternates: { canonical: "/flower-subscription" },
};

const QUESTIONS = [
  ["Which flowers will I get?", "Our florists choose what is fresh and in season, so each delivery looks a little different. Tell us in the notes about colours you like or flowers to leave out."],
  ["Can I move a delivery?", <>Yes. <Link href="/contact" className="text-bloom-dark underline underline-offset-4">Contact us</Link> at least 2 days before it and we will find another day.</>],
  ["Can I stop early?", <>Yes. We refund the deliveries still to come, as explained in our <Link href="/return-policy#flower-subscriptions" className="text-bloom-dark underline underline-offset-4">refund policy</Link>.</>],
  ["Does it renew by itself?", "No. You pay once for the time you choose, and it ends with the last delivery."],
];

export default async function FlowerSubscriptionPage() {
  const offer = await loadPublic("/subscriptions/offer");

  return (
    <div className="bg-white">
      <section className="overflow-hidden bg-bloom-sage">
        <div className={`${WRAP} grid items-end gap-4 pt-12 md:grid-cols-[1.15fr_1fr] md:pt-0`}>
          <div className="md:self-center md:py-20">
            <h1 className="font-display text-[44px] leading-[1.03] text-bloom-ink sm:text-[60px] lg:text-[78px]">Fresh flowers, all year round</h1>
            <p className="mt-5 max-w-[42ch] text-[17px] leading-relaxed text-bloom-ink/80 lg:text-[19px]">
              A new bouquet for your home, office or café, on the day you choose. Delivery in Delhi and Gurugram is included.
            </p>
            <a href="#plan" className="mt-8 inline-flex h-12 items-center rounded-full bg-bloom-ink px-7 text-[15px] text-white transition-colors hover:bg-bloom-dark">Choose your flowers</a>
          </div>
          <Image src="/art/vase.webp" alt="A vase with peonies, roses, lilies and daisies" width={900} height={900} priority sizes="(max-width: 768px) 80vw, 520px" className="mx-auto w-[78%] max-w-[520px] md:w-full" />
        </div>
      </section>

      <section id="plan" className={`${WRAP} scroll-mt-28 py-14 md:py-20 lg:scroll-mt-32`}>
        {offer?.plans?.length ? (
          <SubscriptionBuilder offer={offer} />
        ) : (
          <p className="max-w-[50ch] text-[17px] leading-relaxed text-stone">
            Our subscriptions are being prepared. <Link href="/contact" className="text-bloom-dark underline underline-offset-4">Tell us</Link> if you would like to know when they start.
          </p>
        )}
      </section>

      <section className="bg-bloom-mist">
        <div className={`${WRAP} grid gap-5 py-14 md:grid-cols-[1fr_1.7fr] md:gap-16 md:py-20`}>
          <h2 className="font-display text-[30px] leading-[1.12] text-bloom-ink sm:text-[40px]">Good to know</h2>
          <dl className="space-y-7">
            {QUESTIONS.map(([q, a]) => (
              <div key={q}>
                <dt className="text-[17px] text-bloom-ink">{q}</dt>
                <dd className="mt-1.5 max-w-[62ch] text-[16px] leading-relaxed text-stone">{a}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </div>
  );
}
