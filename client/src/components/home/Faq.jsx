import Link from "next/link";
import { IconPlus } from "@tabler/icons-react";
import { Heading, WRAP } from "./Heading";

const ITEMS = [
  ["Where do you deliver?", "Selected pincodes in Delhi and Gurugram. Enter your pincode at the top of the page to check your area."],
  ["Can I choose the exact time?", "Yes. Fixed-time delivery lets you pick the hour, midnight delivery arrives between 11 PM and 12 AM, and same-day is open until the daily cut-off."],
  ["Can I send flowers and a cake together?", "Yes. Everything in one order is delivered in the same time slot."],
  ["How do I pay?", "You can pay by Cash on Delivery at checkout."],
  ["Do you take office and bulk orders?", "Yes. Tell us what you need on the corporate gifting page."],
];

export default function Faq() {
  return (
    <section className={`${WRAP} grid gap-4 py-16 md:grid-cols-[1fr_1.7fr] md:gap-16 md:py-24`}>
      <div>
        <Heading title="Before you order" />
        <Link href="/faqs" className="hidden text-[15px] text-bloom-dark underline underline-offset-4 md:inline">All questions</Link>
      </div>
      <div className="border-t border-line">
        {ITEMS.map(([q, a]) => (
          <details key={q} className="group border-b border-line">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-[17px] text-bloom-ink [&::-webkit-details-marker]:hidden">
              {q}
              <IconPlus className="h-5 w-5 shrink-0 text-bloom-dark transition-transform duration-300 group-open:rotate-45" stroke={1.6} />
            </summary>
            <p className="max-w-[62ch] pb-6 text-[15px] leading-relaxed text-stone">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
