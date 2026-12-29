import Link from "next/link";
import { IconPlus } from "@tabler/icons-react";
import { WRAP } from "@/components/home/Heading";
import { loadPublic } from "@/lib/server-data";

export const metadata = {
  title: "Frequently Asked Questions | Florbloom",
  description: "Answers about delivery in Delhi and Gurugram, gifts, personalisation, payment, cancellations and refunds.",
  alternates: { canonical: "/faqs" },
};

/** The questions come from the admin: Content > FAQ */
export default async function FAQsPage() {
  const faqs = (await loadPublic("/faqs"))?.faqs || [];
  const groups = new Map();
  for (const faq of faqs) {
    const name = faq.category?.trim() || "Other questions";
    groups.set(name, [...(groups.get(name) || []), faq]);
  }

  return (
    <div className="bg-white">
      <header className="bg-bloom-mist">
        <div className={`${WRAP} py-12 md:py-16`}>
          <h1 className="font-display text-[38px] leading-[1.08] text-bloom-ink sm:text-[52px]">Frequently asked questions</h1>
          <p className="mt-4 max-w-[60ch] text-[17px] leading-relaxed text-stone">
            If your answer is not here, <Link href="/contact" className="text-bloom-dark underline underline-offset-4">ask us</Link>.
          </p>
        </div>
      </header>
      <div className={`${WRAP} space-y-12 py-12 md:space-y-16 md:py-16`}>
        {[...groups].map(([name, items]) => (
          <section key={name} className="grid gap-3 md:grid-cols-[1fr_2.4fr] md:gap-14">
            <h2 className="font-display text-[27px] leading-tight text-bloom-ink sm:text-[32px]">{name}</h2>
            <div className="border-t border-line">
              {items.map((faq) => (
                <details key={faq.id} className="group border-b border-line">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-[17px] text-bloom-ink [&::-webkit-details-marker]:hidden">
                    {faq.question}
                    <IconPlus className="h-5 w-5 shrink-0 text-bloom-dark transition-transform duration-300 group-open:rotate-45" stroke={1.6} />
                  </summary>
                  <div className="max-w-[65ch] whitespace-pre-line pb-6 text-[16px] leading-relaxed text-stone [&_a]:text-bloom-dark [&_a]:underline [&_a]:underline-offset-4" dangerouslySetInnerHTML={{ __html: faq.answer }} />
                </details>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
