"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import useEmblaCarousel from "embla-carousel-react";
import Autoplay from "embla-carousel-autoplay";
import { IconArrowRight, IconChevronLeft, IconChevronRight, IconPlayerPause, IconPlayerPlay } from "@tabler/icons-react";

// Shown until banners are added in the admin (Marketing > Banners)
const DEFAULT_SLIDES = [
  {
    id: "time", title: "Flowers that arrive at the hour you choose", subtitle: "Same-day, midnight and fixed-time delivery in Delhi and Gurugram.",
    link: "/category/flowers", action: "Shop flowers", art: "garland", box: "bg-bloom-lilac", text: "text-bloom-ink", button: "bg-bloom-dark text-white",
    artClass: "right-0 top-0 h-full w-[88%] object-cover object-right sm:w-[72%]",
  },
  {
    id: "cake", title: "The cake and the bouquet, together", subtitle: "Add both to one order and they reach the door in the same time slot.",
    link: "/category/cakes", action: "Shop cakes", art: "cake-truffle", box: "bg-bloom-blush", text: "text-bloom-ink", button: "bg-bloom-dark text-white",
    artClass: "bottom-[-4%] right-[-8%] h-[62%] w-[62%] object-contain object-bottom sm:right-[5%] sm:h-[100%] sm:w-[44%]",
  },
  {
    id: "luxe", title: "Luxe, for the days that matter most", subtitle: "Full hatboxes of roses, lotus and peonies, finished with a gold bow.",
    link: "/category/luxe", action: "See Luxe", art: "hatbox-luxe", box: "bg-bloom-ink", text: "text-white", button: "bg-white text-bloom-ink",
    artClass: "bottom-[-4%] right-[-8%] h-[64%] w-[66%] object-contain object-bottom sm:right-[5%] sm:h-[104%] sm:w-[46%]",
  },
];

const ROUND = "absolute top-1/2 z-20 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white text-bloom-ink shadow-[0_6px_24px_-8px_rgba(42,27,64,.45)] transition-colors hover:bg-bloom-mist md:flex";

function Slide({ slide, first }) {
  const isBanner = !slide.art;
  return (
    <Link
      href={slide.link || "/products"}
      className={`relative block h-[440px] overflow-hidden rounded-[22px] sm:h-[380px] lg:h-[420px] lg:rounded-[28px] ${slide.box || "bg-bloom-lilac"}`}
    >
      {isBanner ? (
        <>
          <Image src={slide.mobileImage || slide.desktopImage} alt={slide.title || ""} fill priority={first} sizes="100vw" className="object-cover sm:hidden" />
          <Image src={slide.desktopImage || slide.mobileImage} alt={slide.title || ""} fill priority={first} sizes="86vw" className="hidden object-cover sm:block" />
          {slide.title && <span className="absolute inset-0 bg-gradient-to-t from-bloom-ink/75 via-bloom-ink/20 to-transparent sm:bg-gradient-to-r" />}
        </>
      ) : (
        <Image src={`/art/${slide.art}.webp`} alt="" width={1200} height={900} priority={first} className={`absolute ${slide.artClass}`} />
      )}
      {slide.title && (
        <span className={`absolute inset-x-0 flex flex-col items-start px-6 sm:inset-y-0 sm:max-w-[58%] sm:justify-center sm:px-12 lg:max-w-[52%] lg:px-16 ${isBanner ? "bottom-10 text-white" : `top-7 sm:top-0 ${slide.text}`}`}>
          <span className="text-balance font-display text-[31px] leading-[1.1] sm:text-[40px] lg:text-[50px]">{slide.title}</span>
          {slide.subtitle && <span className="mt-3 max-w-[38ch] text-[15px] leading-relaxed opacity-85 lg:mt-4 lg:text-[17px]">{slide.subtitle}</span>}
          <span className={`mt-5 inline-flex h-12 items-center gap-2 rounded-full px-6 text-[15px] lg:mt-7 ${slide.button || "bg-white text-bloom-ink"}`}>
            {slide.action || "Shop now"}
            <IconArrowRight className="h-4 w-4" stroke={1.8} />
          </span>
        </span>
      )}
    </Link>
  );
}

export default function HeroCarousel({ banners }) {
  const slides = banners.length ? banners : DEFAULT_SLIDES;
  const [ref, embla] = useEmblaCarousel({ loop: slides.length > 1, align: "center", containScroll: false }, [
    Autoplay({ delay: 6000, stopOnMouseEnter: true, stopOnInteraction: false, playOnInit: false }),
  ]);
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!embla) return;
    const onSelect = () => setCurrent(embla.selectedScrollSnap());
    embla.on("select", onSelect);
    if (slides.length > 1 && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      embla.plugins().autoplay?.play();
      setPlaying(true);
    }
    return () => embla.off("select", onSelect);
  }, [embla, slides.length]);

  const toggle = useCallback(() => {
    const autoplay = embla?.plugins().autoplay;
    if (!autoplay) return;
    if (playing) autoplay.stop();
    else autoplay.play();
    setPlaying(!playing);
  }, [embla, playing]);

  return (
    <section aria-roledescription="carousel" aria-label="Highlights" className="relative pt-5">
      <div className="relative">
        <div ref={ref} className="overflow-hidden">
          <div className="flex">
            {slides.map((slide, i) => (
              <div key={slide.id} inert={i === current ? undefined : ""} aria-roledescription="slide" aria-label={`${i + 1} of ${slides.length}`} className="min-w-0 shrink-0 grow-0 basis-[92%] px-1.5 md:basis-[84%] md:px-3 2xl:basis-[1360px]">
                <Slide slide={slide} first={i === 0} />
              </div>
            ))}
          </div>
        </div>
        {slides.length > 1 && (
          <>
            <button onClick={() => embla?.scrollPrev()} aria-label="Previous slide" className={`${ROUND} left-5`}><IconChevronLeft className="h-5 w-5" /></button>
            <button onClick={() => embla?.scrollNext()} aria-label="Next slide" className={`${ROUND} right-5`}><IconChevronRight className="h-5 w-5" /></button>
          </>
        )}
      </div>
      {slides.length > 1 && (
        <div className="mt-3 flex items-center justify-center gap-1">
          {slides.map((s, i) => (
            <button key={s.id} onClick={() => embla?.scrollTo(i)} aria-label={`Show slide ${i + 1}`} aria-current={i === current} className="flex h-8 items-center px-1">
              <span className={`block h-1.5 rounded-full transition-all duration-300 ${i === current ? "w-7 bg-bloom-dark" : "w-1.5 bg-bloom/40"}`} />
            </button>
          ))}
          <button onClick={toggle} aria-label={playing ? "Pause slides" : "Play slides"} className="ml-1 flex h-8 w-8 items-center justify-center text-bloom-dark">
            {playing ? <IconPlayerPause className="h-4 w-4" /> : <IconPlayerPlay className="h-4 w-4" />}
          </button>
        </div>
      )}
    </section>
  );
}
