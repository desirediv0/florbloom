import Link from "next/link";
import { WRAP } from "@/components/home/Heading";
import { BUSINESS, POLICIES_UPDATED } from "@/lib/business";

const POLICIES = [
  { href: "/shipping-policy", label: "Delivery Policy" },
  { href: "/return-policy", label: "Refund & Cancellation Policy" },
  { href: "/privacy-policy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms & Conditions" },
  { href: "/faqs", label: "FAQ" },
];

export const A = ({ href, children }) => <Link href={href} className="text-bloom-dark underline underline-offset-4 hover:text-bloom-ink">{children}</Link>;
export const List = ({ items }) => <ul className="list-disc space-y-2 pl-5 marker:text-bloom">{items.map((item, i) => <li key={i}>{item}</li>)}</ul>;

const Detail = ({ label, value }) => (
  <div className="grid gap-1 py-3 sm:grid-cols-[170px_1fr] sm:gap-4">
    <dt className="text-stone">{label}</dt>
    <dd className="whitespace-pre-line text-bloom-ink">{value || <span className="rounded bg-bloom-butter px-2 py-0.5">To be added</span>}</dd>
  </div>
);

/** Who to write to, on every policy. The details are in lib/business.js. */
export function BusinessDetails() {
  return (
    <>
      <p>Write to us through the <A href="/contact">contact page</A> or with the details below. We confirm that we have received a complaint within 48 hours and resolve it within one month.</p>
      <dl className="divide-y divide-line border-y border-line">
        <Detail label="Business name" value={BUSINESS.legalName} />
        <Detail label="Address" value={BUSINESS.address} />
        <Detail label="Email" value={BUSINESS.email} />
        <Detail label="Phone" value={BUSINESS.phone} />
        <Detail label="Grievance officer" value={BUSINESS.grievanceOfficer} />
      </dl>
    </>
  );
}

/** One policy. sections = [{ title, body }] */
export default function PolicyPage({ href, title, intro, sections }) {
  const id = (heading) => heading.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return (
    <div className="bg-white">
      <header className="bg-bloom-mist">
        <div className={`${WRAP} py-12 md:py-16`}>
          <h1 className="font-display text-[38px] leading-[1.08] text-bloom-ink sm:text-[52px]">{title}</h1>
          <p className="mt-4 max-w-[60ch] text-[17px] leading-relaxed text-stone">{intro}</p>
          <p className="mt-4 text-[14px] text-stone">Last updated {POLICIES_UPDATED}</p>
        </div>
      </header>
      <div className={`${WRAP} grid gap-10 py-12 md:py-16 lg:grid-cols-[260px_1fr] lg:gap-20`}>
        <nav aria-label="On this page" className="hidden lg:block">
          <ul className="sticky top-40 space-y-3 text-[15px]">
            {sections.map(({ title: heading }) => <li key={heading}><a href={`#${id(heading)}`} className="text-stone hover:text-bloom-dark">{heading}</a></li>)}
          </ul>
        </nav>
        <div className="max-w-[720px]">
          {sections.map(({ title: heading, body }) => (
            <section key={heading} id={id(heading)} className="mb-11 scroll-mt-40">
              <h2 className="font-display text-[25px] leading-tight text-bloom-ink sm:text-[29px]">{heading}</h2>
              <div className="mt-4 space-y-4 text-[16px] leading-relaxed text-bloom-ink/85">{body}</div>
            </section>
          ))}
          <nav aria-label="Other policies" className="flex flex-wrap gap-x-7 gap-y-3 border-t border-line pt-7 text-[15px]">
            {POLICIES.filter((p) => p.href !== href).map((p) => <A key={p.href} href={p.href}>{p.label}</A>)}
          </nav>
        </div>
      </div>
    </div>
  );
}
