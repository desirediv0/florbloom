"use client";

import Image from "next/image";
import { IconPlayerPlay, IconChevronRight, IconChevronLeft } from "@tabler/icons-react";
import { useRef, useEffect } from "react";

export default function AboutPage() {
  const scrollRef = useRef(null);

  const scrollLeft = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollBy({ left: -300, behavior: "smooth" });
    }
  };

  const scrollRight = () => {
    if (scrollRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
      if (scrollLeft + clientWidth >= scrollWidth - 10) {
        scrollRef.current.scrollTo({ left: 0, behavior: "smooth" });
      } else {
        scrollRef.current.scrollBy({ left: 300, behavior: "smooth" });
      }
    }
  };

  useEffect(() => {
    const timer = setInterval(() => {
      scrollRight();
    }, 3500);
    return () => clearInterval(timer);
  }, []);

  // Add mediaUrl and mediaType ("video" or "image") to a step to show media
  const processSteps = [
    {
      title: "1. Design & Planning",
      description: "Describe how your products are designed or selected.",
      videoPlaceholder: "Design & Planning",
    },
    {
      title: "2. Sourcing",
      description: "Describe where your materials or products come from.",
      videoPlaceholder: "Sourcing",
    },
    {
      title: "3. Making & Quality Checks",
      description: "Describe how your products are made and checked.",
      videoPlaceholder: "Making & Quality Checks",
    },
    {
      title: "4. Packaging & Dispatch",
      description: "Describe how orders are packed and sent to customers.",
      videoPlaceholder: "Packaging & Dispatch",
    }
  ];

  const teamMembers = [
    { name: "Founder Name", role: "Founder & CEO", image: "/placeholder.jpg", bio: "Add a short introduction here." },
    { name: "Team Member", role: "Marketing", image: "/placeholder.jpg", bio: "Add a short introduction here." },
    { name: "Team Member", role: "Finance", image: "/placeholder.jpg", bio: "Add a short introduction here." },
    { name: "Team Member", role: "Operations", image: "/placeholder.jpg", bio: "Add a short introduction here." }
  ];

  return (
    <main
      className="bg-white text-[#111111] min-h-screen pt-28 pb-20 px-5 sm:px-8 lg:px-16"
      style={{ fontFamily: "'Times New Roman', Times, Georgia, serif" }}
    >
      <div className="max-w-6xl mx-auto space-y-24 md:space-y-32">

        {/* ── SECTION 1: Your Brand's Origin ── */}
        <section className="pt-8">
          <div className="max-w-4xl mx-auto text-center space-y-6">
            <span className="text-xs uppercase tracking-[0.3em] text-[#B8976A] font-semibold block">
              1. Your Brand&apos;s Origin
            </span>

            <h1 className="text-3xl sm:text-4xl md:text-5xl font-normal leading-tight text-[#111111]">
              Crafted With Purpose, Made With <em className="italic text-[#B8976A]">Care</em>
            </h1>

            <div className="w-16 h-px bg-[#B8976A] mx-auto my-6" />

            <p className="text-base sm:text-lg md:text-xl text-[#333333] leading-relaxed font-normal text-justify sm:text-center">
              Tell your brand story here: why you started, what makes your products different, and what your customers can expect from you.
            </p>
          </div>
        </section>

        {/* ── SECTION 2: THE PROCESS ── */}
        <section className="border-t border-[#EAEAEA] pt-20">
          <div className="text-center mb-16 space-y-3">
            <span className="text-xs uppercase tracking-[0.3em] text-[#B8976A] font-semibold block">
              2. THE PROCESS
            </span>
            <h2 className="text-3xl sm:text-4xl font-normal text-[#111111]">
              From Our Studio To Your Doorstep
            </h2>
            <p className="text-sm text-[#666666] italic">
              See how every order is made, packed and shipped
            </p>
          </div>

          <div className="space-y-16 md:space-y-24">
            {processSteps.map((step, idx) => {
              const isEven = idx % 2 === 0;
              return (
                <div
                  key={idx}
                  className={`flex flex-col ${isEven ? "md:flex-row" : "md:flex-row-reverse"} items-center gap-8 md:gap-14 bg-white p-6 md:p-8 rounded-xl border border-[#F0F0F0] shadow-sm`}
                >
                  {/* Media Box */}
                  <div className="w-full md:w-1/2 aspect-video bg-[#FAF9F6] border border-[#E0E0E0] rounded-lg flex flex-col items-center justify-center text-center relative overflow-hidden group">
                    {step.mediaUrl && step.mediaType === "video" ? (
                      <video
                        src={step.mediaUrl}
                        controls
                        playsInline
                        preload="metadata"
                        className="w-full h-full object-cover"
                      />
                    ) : step.mediaUrl && step.mediaType === "image" ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={step.mediaUrl}
                        alt={step.videoPlaceholder}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center p-6">
                        <div className="w-14 h-14 rounded-full bg-[#B8976A]/10 border border-[#B8976A] flex items-center justify-center mb-3 group-hover:scale-110 transition-transform duration-300">
                          <IconPlayerPlay className="w-6 h-6 text-[#B8976A] ml-1" />
                        </div>
                        <span className="text-xs uppercase tracking-widest text-[#B8976A] font-semibold mb-1">
                          Video Showcase {idx + 1}
                        </span>
                        <p className="text-sm font-medium text-[#222222]">
                          {step.videoPlaceholder}
                        </p>
                        <span className="text-[11px] text-[#888888] mt-2 italic">
                          Video footage loading soon
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Text Side */}
                  <div className="w-full md:w-1/2 space-y-4">
                    <span className="text-xs uppercase tracking-[0.2em] text-[#B8976A] font-bold">
                      Stage 0{idx + 1}
                    </span>
                    <h3 className="text-xl sm:text-2xl font-normal text-[#111111]">
                      {step.title}
                    </h3>
                    <p className="text-base text-[#444444] leading-relaxed font-normal">
                      {step.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ── SECTION 3: Behind Your Brand ── */}
        <section className="border-t border-[#EAEAEA] pt-20">
          <div className="mb-12">
            <span className="text-xs uppercase tracking-[0.3em] text-[#B8976A] font-semibold block mb-2">
              3. Behind Your Brand
            </span>
            <h2 className="text-3xl sm:text-4xl font-normal text-[#111111]">
              A Word From Our Founder
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">
            {/* Text on Left */}
            <div className="space-y-6 text-base sm:text-lg text-[#333333] leading-relaxed font-normal">
              <p>
                Hi, I&apos;m <strong className="font-bold text-[#111111]">Founder Name</strong>. Introduce yourself here and share what led you to start this brand.
              </p>
              <p>
                Explain what you believe in and what you want every customer to feel when their order arrives.
              </p>
              <div className="pt-4 border-t border-[#EAEAEA]">
                <p className="text-lg font-bold text-[#111111]">Founder Name</p>
                <p className="text-xs uppercase tracking-widest text-[#B8976A]">Founder & CEO, Your Brand</p>
              </div>
            </div>

            {/* Photograph on Right */}
            <div className="relative aspect-[3/4] w-full rounded-xl overflow-hidden border border-[#E0E0E0] shadow-md bg-white">
              <Image
                src="/placeholder.jpg"
                alt="Founder of Your Brand"
                fill
                className="object-cover object-top"
                sizes="(max-width: 1024px) 100vw, 50vw"
              />
            </div>
          </div>
        </section>

        {/* ── SECTION 4: Meet the team ── */}
        <section className="border-t border-[#EAEAEA] pt-20 pb-12">
          <div className="flex items-end justify-between mb-10 gap-4">
            <div>
              <span className="text-xs uppercase tracking-[0.3em] text-[#B8976A] font-semibold block mb-2">
                4. Meet the Team
              </span>
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-normal text-[#111111]">
                The Minds Behind Your Brand
              </h2>
            </div>

            {/* Nav Arrows */}
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                onClick={scrollLeft}
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-full border border-[#D0D0D0] flex items-center justify-center text-[#111111] hover:border-[#B8976A] hover:text-[#B8976A] active:scale-95 transition-all duration-300 bg-white shadow-sm"
                aria-label="Scroll left"
              >
                <IconChevronLeft className="w-5 h-5" />
              </button>
              <button
                onClick={scrollRight}
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-full border border-[#D0D0D0] flex items-center justify-center text-[#111111] hover:border-[#B8976A] hover:text-[#B8976A] active:scale-95 transition-all duration-300 bg-white shadow-sm"
                aria-label="Scroll right"
              >
                <IconChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Side-by-Side Auto & Touch Scrollable Cards */}
          <div
            ref={scrollRef}
            className="flex gap-4 sm:gap-6 overflow-x-auto pb-6 scrollbar-none snap-x snap-mandatory"
            style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
          >
            {teamMembers.map((member, idx) => (
              <div
                key={idx}
                className="w-[260px] xs:w-[280px] sm:w-[320px] md:w-[340px] bg-white border border-[#E0E0E0] rounded-xl p-5 sm:p-6 snap-start shrink-0 shadow-sm hover:border-[#B8976A] hover:shadow-md transition-all duration-300 flex flex-col"
              >
                <div className="relative aspect-[4/5] w-full rounded-lg overflow-hidden mb-5 bg-[#FAF9F6] border border-[#EAEAEA]">
                  <Image
                    src={member.image}
                    alt={member.name}
                    fill
                    className="object-cover object-top"
                  />
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-[#111111] mb-1">{member.name}</h3>
                <p className="text-[11px] sm:text-xs uppercase tracking-widest text-[#B8976A] font-semibold mb-2.5">{member.role}</p>
                <p className="text-xs sm:text-sm text-[#555555] leading-relaxed font-normal mt-auto">{member.bio}</p>
              </div>
            ))}
          </div>
        </section>

      </div>
    </main>
  );
}
