"use client";

import { useEffect } from "react";
import Link from "next/link";

/** Shown inside the normal page frame when something on a page breaks */
export default function ErrorPage({ error, reset }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-[640px] flex-col items-center justify-center px-5 py-20 text-center">
      <h1 className="font-display text-[34px] leading-[1.1] text-bloom-ink sm:text-[46px]">This page did not load properly</h1>
      <p className="mt-4 text-[17px] leading-relaxed text-stone">Please try again. Your bag is safe.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={reset} className="inline-flex h-12 items-center rounded-full bg-bloom-ink px-7 text-[15px] text-white hover:bg-bloom-dark">Try again</button>
        <Link href="/" className="inline-flex h-12 items-center rounded-full border border-bloom-ink/25 px-7 text-[15px] text-bloom-ink hover:border-bloom-ink">Go to the home page</Link>
      </div>
    </div>
  );
}
