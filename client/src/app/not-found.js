import Link from "next/link";

export const metadata = { title: "Page not found | Florbloom" };

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-[640px] flex-col items-center justify-center px-5 py-20 text-center">
      <h1 className="font-display text-[34px] leading-[1.1] text-bloom-ink sm:text-[46px]">We can&apos;t find this page</h1>
      <p className="mt-4 text-[17px] leading-relaxed text-stone">The link may be old or mistyped. Our flowers, cakes and gifts are all still here.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/products" className="inline-flex h-12 items-center rounded-full bg-bloom-ink px-7 text-[15px] text-white hover:bg-bloom-dark">See all gifts</Link>
        <Link href="/" className="inline-flex h-12 items-center rounded-full border border-bloom-ink/25 px-7 text-[15px] text-bloom-ink hover:border-bloom-ink">Go to the home page</Link>
      </div>
    </div>
  );
}
