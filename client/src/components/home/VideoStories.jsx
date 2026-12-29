"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { IconBrandFacebook, IconBrandInstagram, IconBrandVimeo, IconBrandYoutube, IconChevronLeft, IconChevronRight, IconPlayerPlayFilled } from "@tabler/icons-react";
import Price from "@/components/products/Price";
import StoryPlayer, { fileOf } from "@/components/home/StoryPlayer";
import { Heading, WRAP } from "./Heading";

const PROVIDERS = {
  instagram: IconBrandInstagram,
  youtube: IconBrandYoutube,
  facebook: IconBrandFacebook,
  vimeo: IconBrandVimeo,
};
const ARROW = "absolute top-[190px] z-10 hidden h-12 w-12 items-center justify-center rounded-full bg-white text-bloom-ink shadow-[0_8px_24px_-8px_rgba(42,27,64,.5)] transition-colors hover:bg-bloom-mist disabled:hidden lg:flex";

/** Plays without sound while it is on screen. Loads nothing before that, or for people who want less motion or data. */
function SilentVideo({ src }) {
  const video = useRef(null);
  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches || navigator.connection?.saveData;
    const observer = new IntersectionObserver(([entry]) => {
      const el = video.current;
      if (!el) return;
      if (!entry.isIntersecting) return el.pause();
      if (!el.src) el.src = still ? `${src}#t=0.1` : src;
      if (!still) el.play().catch(() => {}); // a phone in low-power mode may refuse
    }, { threshold: 0.4 });
    observer.observe(video.current);
    return () => observer.disconnect();
  }, [src]);
  return <video ref={video} muted loop playsInline preload="metadata" aria-hidden="true" tabIndex={-1} className="absolute inset-0 h-full w-full object-cover" />;
}

function StoryCard({ story, onOpen }) {
  const [product] = story.products;
  const file = fileOf(story);
  const Provider = PROVIDERS[story.embed?.provider];
  return (
    <li className="w-[200px] shrink-0 snap-start sm:w-[230px]">
      <button type="button" onClick={onOpen} aria-label={`Play video: ${story.title}`} className="group block w-full rounded-[22px] text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-bloom-dark">
        <span className="relative block aspect-[9/16] overflow-hidden rounded-[22px] bg-bloom-lilac">
          {file ? <SilentVideo src={file} /> : product?.image && <Image src={product.image} alt="" fill sizes="230px" className="object-cover" />}
          <span className="absolute inset-0 bg-gradient-to-t from-bloom-ink/80 via-bloom-ink/10 via-45% to-transparent" />
          {Provider && !file && <Provider aria-hidden="true" className="absolute right-3 top-3 h-6 w-6 text-white drop-shadow" stroke={1.6} />}
          <span className="absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-bloom-dark transition-transform group-hover:scale-110">
            <IconPlayerPlayFilled className="ml-0.5 h-5 w-5" />
          </span>
          <span className="absolute inset-x-0 bottom-0 line-clamp-2 p-4 text-[15px] leading-snug text-white">{story.title}</span>
        </span>
        {product && (
          <span className="mt-3 flex items-center gap-3">
            <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-bloom-mist"><Image src={product.image || "/placeholder.jpg"} alt="" fill sizes="44px" className="object-cover" /></span>
            <span className="min-w-0 text-[14px]">
              <span className="block truncate text-bloom-ink">{product.name}</span>
              <Price product={product} linked className="text-stone" />
            </span>
          </span>
        )}
      </button>
    </li>
  );
}

/** Upright videos with products to buy. Added in the admin under Marketing > Video Reels; hidden until there is one. */
export default function VideoStories({ stories }) {
  const row = useRef(null);
  const [openIndex, setOpenIndex] = useState(null);
  const [ends, setEnds] = useState({ left: true, right: true }); // which end the row is at

  useEffect(() => {
    const el = row.current;
    if (!el) return;
    const measure = () => setEnds({ left: el.scrollLeft < 8, right: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 });
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      el.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, []);

  if (!stories.length) return null;
  const move = (direction) => row.current.scrollBy({ left: direction * row.current.clientWidth * 0.8, behavior: "smooth" });

  return (
    <section className={`${WRAP} pt-16 md:pt-24`}>
      <Heading title="See it, then send it" text="Watch how it looks in real life, and add it to your bag from the video." />
      <div className="relative">
        <button type="button" aria-label="Earlier videos" disabled={ends.left} onClick={() => move(-1)} className={`${ARROW} -left-5`}><IconChevronLeft className="h-5 w-5" /></button>
        <ul ref={row} className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 py-1 sm:-mx-6 sm:scroll-px-6 sm:gap-5 sm:px-6 lg:mx-0 lg:scroll-px-0 lg:px-0">
          {stories.map((story, i) => <StoryCard key={story.id} story={story} onOpen={() => setOpenIndex(i)} />)}
        </ul>
        <button type="button" aria-label="More videos" disabled={ends.right} onClick={() => move(1)} className={`${ARROW} -right-5`}><IconChevronRight className="h-5 w-5" /></button>
      </div>
      {openIndex !== null && <StoryPlayer stories={stories} index={openIndex} onMove={setOpenIndex} onClose={() => setOpenIndex(null)} />}
    </section>
  );
}
