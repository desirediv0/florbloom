import Link from "next/link";
import { IconArrowRight } from "@tabler/icons-react";

export const WRAP = "mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-10";

export function Heading({ title, text, href, linkText, light = false }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-6 md:mb-8">
      <div>
        <h2 className={`font-display text-[27px] leading-[1.15] sm:text-[34px] lg:text-[40px] ${light ? "text-white" : "text-bloom-ink"}`}>{title}</h2>
        {text && <p className={`mt-2 max-w-[56ch] text-[15px] leading-relaxed ${light ? "text-white/75" : "text-stone"}`}>{text}</p>}
      </div>
      {href && (
        <Link href={href} className={`group hidden shrink-0 items-center gap-1.5 pb-1 text-[15px] sm:inline-flex ${light ? "text-white" : "text-bloom-dark"}`}>
          {linkText}
          <IconArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" stroke={1.8} />
        </Link>
      )}
    </div>
  );
}
