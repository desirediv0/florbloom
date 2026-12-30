"use client";

import { useState, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  IconGift,
  IconBuilding,
  IconSparkles,
  IconCheck,
  IconArrowRight,
  IconSend,
  IconPackage,
  IconClock,
  IconTruck,
  IconAward,
  IconHeart,
  IconPhone,
  IconMail,
  IconWorld,
  IconRosette,
  IconCalculator,
  IconChecklist,
  IconCircleCheck,
  IconFileText,
  IconPalette,
  IconFlask,
  IconShieldCheck,
  IconUserCheck,
  IconLeaf,
  IconSearch,
  IconRefresh
} from "@tabler/icons-react";
import { toast } from "sonner";
import { fetchApi } from "@/lib/utils";
import Reveal from "@/components/ui/Reveal";

export default function CorporateGiftingPage() {
  const formRef = useRef(null);
  const [formData, setFormData] = useState({
    name: "",
    company: "",
    email: "",
    phone: "",
    quantity: "50-100",
    budget: "",
    requiredDate: "",
    message: ""
  });
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const scrollToForm = () => {
    formRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSending(true);
    setError("");
    try {
      await fetchApi("/content/contact", { method: "POST", body: JSON.stringify({ ...formData, form: "corporate" }) });
      setSubmitted(true);
      toast.success("Thank you! We have received your request.");
    } catch (err) {
      setError(err.message || "Your request could not be sent. Please try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <main className="bg-[#FAF6FF] min-h-screen text-[#26153B] font-sans selection:bg-[#D6C2F7] selection:text-[#240E42]">

      {/* ── 1. TOP HERO SECTION (Lavender Shades & Metallic Gold Accents) ── */}
      <section className="relative min-h-[90vh] pt-28 pb-20 flex items-center overflow-hidden bg-gradient-to-br from-[#FDFBFF] via-[#F3EAFC] to-[#E9D9F8]">

        {/* Background Floating Lavender Orbs & Accents */}
        <div
          className="absolute -top-32 -left-32 w-[32rem] h-[32rem] rounded-full blur-3xl opacity-60 pointer-events-none"
          style={{ background: "radial-gradient(circle, rgba(206, 177, 245, 0.45) 0%, transparent 70%)" }}
        />
        <div
          className="absolute -bottom-32 -right-32 w-[32rem] h-[32rem] rounded-full blur-3xl opacity-50 pointer-events-none"
          style={{ background: "radial-gradient(circle, rgba(138,99,199, 0.25) 0%, transparent 70%)" }}
        />

        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-16 w-full relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">

            {/* Left Column Content */}
            <div className="lg:col-span-7 space-y-7 text-center lg:text-left">
              <Reveal>
                <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full border border-[#8A63C7]/40 bg-white/80 backdrop-blur-md text-[#5B308C] text-xs font-semibold uppercase tracking-[0.25em] shadow-sm">
                  <IconSparkles className="w-3.5 h-3.5 text-[#8A63C7]" />
                  Corporate Gifting
                </div>
              </Reveal>

              <Reveal delay={0.1}>
                <h1 className="font-display text-4xl sm:text-5xl md:text-6xl lg:text-7xl text-[#240E42] tracking-tight leading-[1.05] font-normal">
                  Corporate <br className="hidden sm:block" />
                  <em className="text-[#6533A3] italic font-serif">Gifting</em>
                </h1>
              </Reveal>

              {/* Thin Gold Divider & Subheading */}
              <Reveal delay={0.15}>
                <div className="flex items-center justify-center lg:justify-start gap-4">
                  <span className="h-px w-12 bg-[#8A63C7]" />
                  <h2 className="text-xs sm:text-sm uppercase tracking-[0.3em] font-bold text-[#7E52BC]">
                    Thoughtful Gifts for Teams and Clients
                  </h2>
                  <span className="h-px w-12 bg-[#8A63C7] hidden sm:block" />
                </div>
              </Reveal>

              <Reveal delay={0.2}>
                <p className="text-base sm:text-lg text-[#4E3966] font-light leading-relaxed max-w-xl mx-auto lg:mx-0">
                  Personalized gifts, co-branded packaging, and memorable gifting experiences for employees, clients, and corporate milestones.
                </p>
              </Reveal>

              {/* Horizontal Trust Badges */}
              <Reveal delay={0.25}>
                <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3 pt-2">
                  {["Custom Branding", "Bulk Orders", "Dedicated Support"].map((badge, idx) => (
                    <span key={idx} className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/90 border border-[#E0D0F5] text-[#7048A0] text-[11px] font-semibold uppercase tracking-wider rounded-full shadow-2xs">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#8A63C7]" />
                      {badge}
                    </span>
                  ))}
                </div>
              </Reveal>

              {/* Feature Chips */}
              <Reveal delay={0.25}>
                <div className="flex flex-wrap gap-2.5 justify-center lg:justify-start pt-2">
                  {[
                    "EMPLOYEE APPRECIATION",
                    "CLIENT GIFTING",
                    "FESTIVAL HAMPERS",
                    "EVENT GIVEAWAYS"
                  ].map((chip) => (
                    <span
                      key={chip}
                      className="px-4 py-2 bg-white/80 backdrop-blur-sm border border-[#D9C8F5] text-[#4A267A] text-[11px] font-semibold tracking-wider rounded-full shadow-sm hover:border-[#8A63C7] hover:bg-white transition-all duration-300"
                    >
                      {chip}
                    </span>
                  ))}
                </div>
              </Reveal>

              {/* CTA Button */}
              <Reveal delay={0.3}>
                <div className="pt-3 flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4">
                  <button
                    onClick={scrollToForm}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-3 px-8 py-4 bg-[#4A2478] hover:bg-[#38195E] text-white text-xs uppercase tracking-[0.2em] font-medium rounded-full shadow-xl shadow-[#4A2478]/25 hover:shadow-2xl transition-all duration-300 group"
                  >
                    Explore Corporate Gifting
                    <IconArrowRight className="w-4 h-4 text-[#D9C7F5] group-hover:translate-x-1 transition-transform" />
                  </button>
                </div>
              </Reveal>
            </div>

            {/* Right Column: Floating Corporate Gifting Visual */}
            <div className="lg:col-span-5 relative flex justify-center w-full">
              <Reveal delay={0.2} className="w-full flex justify-center">
                <div className="relative w-full max-w-[540px] aspect-[16/11] rounded-3xl overflow-hidden p-3 sm:p-4 bg-white/90 border border-white shadow-2xl backdrop-blur-md">
                  <div className="relative w-full h-full rounded-2xl overflow-hidden shadow-inner group">
                    <Image
                      src="/corporate.jpeg"
                      alt="Florbloom corporate gifting"
                      fill
                      sizes="(max-width: 768px) 100vw, 540px"
                      className="object-cover object-center transform group-hover:scale-105 transition-transform duration-700"
                      priority
                      unoptimized
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#3C1A60]/50 via-transparent to-transparent pointer-events-none" />

                    {/* Bottom floating badge */}
                    <div className="absolute bottom-3 left-3 right-3 p-3 rounded-xl bg-white/90 backdrop-blur-md border border-white/80 shadow-lg text-center z-10">
                      <span className="text-[10px] uppercase tracking-[0.25em] text-[#8A63C7] font-bold block mb-0.5">
                        Custom Branding
                      </span>
                      <p className="font-serif text-xs sm:text-sm text-[#240E42] font-semibold">
                        Co-Branded Products & Gift Sets
                      </p>
                    </div>
                  </div>
                </div>
              </Reveal>
            </div>

          </div>
        </div>
      </section>


      {/* ── 2. OUR STORY SECTION ── */}
      <section className="py-20 md:py-28 bg-[#F5EEFE] border-t border-[#E8DAFA] relative">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-16">

          <Reveal>
            <div className="text-center mb-16 space-y-3">
              <span className="text-xs uppercase tracking-[0.35em] text-[#8A63C7] font-bold block">
                About Florbloom
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl md:text-5xl text-[#240E42]">
                OUR STORY
              </h2>
              <div className="w-16 h-px bg-[#8A63C7] mx-auto" />
            </div>
          </Reveal>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">

            {/* Story Card Left */}
            <div className="lg:col-span-7">
              <Reveal>
                <div className="bg-white/90 backdrop-blur-sm p-8 sm:p-12 rounded-3xl border border-[#E4D5F8] shadow-lg space-y-6 h-full flex flex-col justify-between">
                  <div className="space-y-4">
                    <div className="flex items-center gap-3">
                      <Image src="/logo.png" alt="FLORBLOOM" width={110} height={35} className="h-7 w-auto" />
                    </div>

                    <h3 className="font-serif text-2xl sm:text-3xl text-[#3C1D68] font-normal">
                      GIFTING MADE SIMPLE
                    </h3>

                    <p className="text-sm sm:text-base text-[#4E3966] font-light leading-relaxed">
                      Tell your company&apos;s story here: who you are, what you make, and why businesses choose you for their gifts.
                    </p>
                  </div>

                  {/* 3 Core Belief Badges */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6 border-t border-[#EAE2FA]">
                    <div className="space-y-1">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#3C1D68] block">QUALITY PRODUCTS</span>
                      <p className="text-[11px] text-[#634E7D] font-light">Every item is checked before it is packed.</p>
                    </div>
                    <div className="space-y-1">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#3C1D68] block">PERSONAL SERVICE</span>
                      <p className="text-[11px] text-[#634E7D] font-light">One contact person from first idea to delivery.</p>
                    </div>
                    <div className="space-y-1">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#3C1D68] block">JOY OF GIVING</span>
                      <p className="text-[11px] text-[#634E7D] font-light">Celebrating relationships, emotions, and meaningful gifting.</p>
                    </div>
                  </div>
                </div>
              </Reveal>
            </div>

            {/* Belief Card Right */}
            <div className="lg:col-span-5 flex flex-col justify-between space-y-6">
              <Reveal delay={0.15}>
                <div className="bg-gradient-to-br from-[#F2E7FE] to-[#E5D2FA] p-8 sm:p-10 rounded-3xl border border-[#DBC4F7] shadow-lg space-y-5">
                  <span className="text-[10px] uppercase tracking-[0.3em] font-bold text-[#825BB5]">Corporate Philosophy</span>
                  <h4 className="font-serif text-2xl text-[#240E42]">MORE THAN A BRAND, A BELIEF.</h4>

                  <div className="space-y-3 text-xs sm:text-sm text-[#4E3966] font-light leading-relaxed">
                    <p>✨ We believe little things can create big emotions.</p>
                    <p>✨ We believe in quality over quantity, relationships over transactions, and thoughtfulness over trends.</p>
                    <p>✨ We believe a good gift should feel personal, however large the order.</p>
                  </div>
                </div>
              </Reveal>

              <Reveal delay={0.2}>
                <div className="p-6 rounded-2xl bg-white border border-[#8A63C7]/40 shadow-sm text-center space-y-2">
                  <p className="font-serif text-xs sm:text-sm italic text-[#3C1D68] leading-relaxed">
                    &quot;When you choose Florbloom, you don&apos;t just choose a gift. You choose thought, care and quality.&quot;
                  </p>
                  <span className="text-[10px] uppercase tracking-[0.2em] font-bold text-[#8A63C7] block">
                    LET&apos;S MAKE GIFTING MEANINGFUL
                  </span>
                </div>
              </Reveal>
            </div>

          </div>
        </div>
      </section>
      {/* ── 3. OUR USP & OFFERINGS ── */}
      <section className="py-20 md:py-28 bg-[#FAF5FF] relative border-t border-[#ECE0FA]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-16 space-y-16">

          <Reveal>
            <div className="text-center space-y-3">
              <span className="text-xs uppercase tracking-[0.3em] text-[#8A63C7] font-bold block">
                OUR UNIQUE SELLING PROPOSITION
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl md:text-5xl text-[#240E42]">
                Thoughtful Gifts. Lasting Impressions.
              </h2>
              <p className="text-sm sm:text-base text-[#5C457A] max-w-xl mx-auto font-light">
                GIFTS THAT REPRESENT YOUR BRAND, YOUR VALUES & YOUR STORY.
              </p>
              <div className="w-16 h-px bg-[#8A63C7] mx-auto mt-4" />
            </div>
          </Reveal>

          {/* 6 USP Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {[
              {
                icon: IconPackage,
                title: "CO-BRANDED PACKAGING",
                desc: "Premium packaging personalized with your company logo, brand colors and visual identity."
              },
              {
                icon: IconAward,
                title: "CO-BRANDED LABEL",
                desc: "Custom labels with your logo, brand elements and special appreciation message."
              },
              {
                icon: IconSparkles,
                title: "CURATED FOR YOUR COMPANY",
                desc: "A gift selection put together for your team, clients or event."
              },
              {
                icon: IconGift,
                title: "FESTIVAL THEMES",
                desc: "Curated festive editions for Diwali, New Year, Holi and corporate celebrations."
              },
              {
                icon: IconHeart,
                title: "A CARD WITH MESSAGE",
                desc: "Personalized message cards that add warmth, gratitude and a human touch to every gift."
              },
              {
                icon: IconShieldCheck,
                title: "PREMIUM QUALITY, LASTING IMPACT",
                desc: "Quality products that people will use and remember."
              }
            ].map((item, idx) => {
              const Icon = item.icon;
              return (
                <Reveal key={item.title} delay={idx * 0.07}>
                  <div className="bg-white/90 backdrop-blur-sm p-8 rounded-3xl border border-[#E7DAFA] shadow-sm hover:shadow-xl hover:border-[#8A63C7] transition-all duration-500 h-full flex flex-col justify-between group">
                    <div>
                      <div className="w-12 h-12 rounded-2xl bg-[#F3EAFC] text-[#5B308C] flex items-center justify-center mb-6 group-hover:scale-110 group-hover:bg-[#4A2478] group-hover:text-white transition-all duration-300">
                        <Icon className="w-6 h-6" />
                      </div>
                      <h3 className="font-serif text-lg text-[#240E42] mb-3 font-medium tracking-wide">
                        {item.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#5C4D73] leading-relaxed font-light">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                </Reveal>
              );
            })}
          </div>

          {/* Flexible Corporate Solutions Bar */}
          <Reveal delay={0.2}>
            <div className="bg-gradient-to-r from-[#F0E4FF] via-[#F7F0FF] to-[#F0E4FF] p-8 rounded-3xl border border-[#DECBF7] shadow-md">
              <div className="grid grid-cols-2 md:grid-cols-5 gap-6 text-center divide-x divide-[#D6C2F7]/50">
                <div className="px-3">
                  <span className="text-xs font-bold uppercase text-[#3C1D68] block">FLEXIBLE SOLUTIONS</span>
                  <p className="text-[11px] text-[#634E7D] mt-1 font-light">Low MOQ and scalable solutions for all business sizes.</p>
                </div>
                <div className="px-3">
                  <span className="text-xs font-bold uppercase text-[#3C1D68] block">DEDICATED SUPPORT</span>
                  <p className="text-[11px] text-[#634E7D] mt-1 font-light">Single point of contact from concept to delivery.</p>
                </div>
                <div className="px-3">
                  <span className="text-xs font-bold uppercase text-[#3C1D68] block">DELHI & GURUGRAM DELIVERY</span>
                  <p className="text-[11px] text-[#634E7D] mt-1 font-light">Delivered by us in Delhi and Gurugram.</p>
                </div>
                <div className="px-3">
                  <span className="text-xs font-bold uppercase text-[#3C1D68] block">QUALITY ASSURANCE</span>
                  <p className="text-[11px] text-[#634E7D] mt-1 font-light">Every gift is checked before dispatch.</p>
                </div>
                <div className="px-3 col-span-2 md:col-span-1">
                  <span className="text-xs font-bold uppercase text-[#3C1D68] block">SUSTAINABLE CHOICES</span>
                  <p className="text-[11px] text-[#634E7D] mt-1 font-light">Thoughtful packaging and responsible practices.</p>
                </div>
              </div>

              <div className="text-center pt-6 mt-6 border-t border-[#DECBF7]/60">
                <p className="font-serif text-sm italic text-[#4A2478]">
                  &quot;We don&apos;t just deliver gifts, we help you create moments that people remember.&quot;
                </p>
              </div>
            </div>
          </Reveal>

        </div>
      </section>


      {/* ── 4. THE FLORBLOOM PROCESS ── */}
      <section className="py-20 md:py-28 bg-[#F4ECFC] border-t border-[#E4D5F8]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-16 space-y-16">

          <Reveal>
            <div className="text-center space-y-3">
              <span className="text-xs uppercase tracking-[0.35em] text-[#8A63C7] font-bold block">
                From Brief to Delivery
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl md:text-5xl text-[#240E42]">
                THE FLORBLOOM PROCESS
              </h2>
              <p className="text-sm text-[#5C457A] font-light">
                A seamless journey from idea to unforgettable corporate gifting.
              </p>
              <div className="w-16 h-px bg-[#8A63C7] mx-auto mt-4" />
            </div>
          </Reveal>

          {/* Process Timeline Steps */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                day: "STEP 1",
                title: "Brand Discovery & Confirmation",
                points: ["Requirement Discussion", "Product Selection", "Packaging Preferences", "Branding Requirements"]
              },
              {
                day: "STEP 2",
                title: "Creative Development",
                points: ["Product Shortlist", "Label Design", "Packaging Design", "Digitally shared for review & feedback"]
              },
              {
                day: "STEP 3",
                title: "Sampling & Approval",
                points: ["Samples sent for review", "Changes based on your feedback", "Final approval"]
              },
              {
                day: "STEP 4",
                title: "Production & Delivery",
                points: ["Production begins upon approval", "Rigorous quality check", "Delivery in Delhi and Gurugram"]
              }
            ].map((step, idx) => (
              <Reveal key={step.day} delay={idx * 0.1}>
                <div className="bg-white p-7 rounded-3xl border border-[#E2D2FA] shadow-sm space-y-4 h-full flex flex-col justify-between relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl from-[#F2EAFC] to-transparent rounded-bl-full pointer-events-none" />

                  <div className="space-y-3 relative z-10">
                    <span className="px-3 py-1 bg-[#4A2478] text-white text-[10px] font-bold rounded-full uppercase tracking-wider">
                      {step.day}
                    </span>
                    <h3 className="font-serif text-lg text-[#240E42] font-semibold leading-snug">
                      {step.title}
                    </h3>
                    <ul className="space-y-2 pt-2">
                      {step.points.map((pt, pIdx) => (
                        <li key={pIdx} className="flex items-start gap-2 text-xs text-[#5C4D73] font-light">
                          <IconCircleCheck className="w-3.5 h-3.5 text-[#8A63C7] shrink-0 mt-0.5" />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                </div>
              </Reveal>
            ))}
          </div>

        </div>
      </section>


      {/* ── 5. GIFT FORMATS ── */}
      <section className="py-20 md:py-28 bg-[#FAF5FF] border-t border-[#E8DAFA]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-16 space-y-16">

          <Reveal>
            <div className="text-center space-y-3">
              <span className="text-xs uppercase tracking-[0.35em] text-[#8A63C7] font-bold block">
                Choose Your Gift Format
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl md:text-5xl text-[#240E42]">
                Select a Gift Size
              </h2>
              <p className="text-sm text-[#5C457A] font-light">
                Pick the option that suits your occasion. We can adjust the contents to your budget.
              </p>
              <div className="w-16 h-px bg-[#8A63C7] mx-auto mt-4" />
            </div>
          </Reveal>

          {/* Formats Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">


            <Reveal delay={0.1}>
              <div className="bg-white p-8 rounded-3xl border border-[#E0D0FA] shadow-sm hover:shadow-xl transition-all duration-300 space-y-6 h-full flex flex-col justify-between">
                <div className="space-y-4">
                  <span className="px-3 py-1 bg-[#F0E6FF] text-[#5B308C] text-[10px] font-bold uppercase tracking-wider rounded-full">
                    Bulk Orders
                  </span>
                  <h3 className="font-serif text-3xl text-[#240E42]">Essential</h3>
                  <div className="space-y-2">
                    <span className="text-xs font-bold text-[#3C1D68] uppercase tracking-wider block">Perfect For:</span>
                    <ul className="text-xs text-[#5C4D73] space-y-1 font-light">
                      <li>• Event Giveaways & Conference Kits</li>
                      <li>• Employee Onboarding Packs</li>
                      <li>• Large Volume Brand Campaigns</li>
                    </ul>
                  </div>
                </div>
                <button
                  onClick={scrollToForm}
                  className="w-full py-3 bg-[#F0E6FF] hover:bg-[#4A2478] text-[#4A2478] hover:text-white text-xs uppercase tracking-widest font-semibold rounded-xl transition-colors"
                >
                  Request a Quote
                </button>
              </div>
            </Reveal>


            <Reveal delay={0.2}>
              <div className="bg-gradient-to-b from-white to-[#F8F2FF] p-8 rounded-3xl border-2 border-[#8A63C7] shadow-lg relative space-y-6 h-full flex flex-col justify-between">
                <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-[#8A63C7] text-white text-[10px] uppercase tracking-widest px-4 py-1 rounded-full font-bold shadow">
                  Most Preferred Choice
                </span>
                <div className="space-y-4 pt-2">
                  <span className="px-3 py-1 bg-[#4A2478] text-white text-[10px] font-bold uppercase tracking-wider rounded-full">
                    Bulk Orders
                  </span>
                  <h3 className="font-serif text-3xl text-[#240E42]">Signature</h3>
                  <div className="space-y-2">
                    <span className="text-xs font-bold text-[#3C1D68] uppercase tracking-wider block">Perfect For:</span>
                    <ul className="text-xs text-[#5C4D73] space-y-1 font-light">
                      <li>• Employee Appreciation & Recognition</li>
                      <li>• Festival Gifting (Diwali / New Year)</li>
                      <li>• Corporate Celebrations & Milestones</li>
                    </ul>
                  </div>
                </div>
                <button
                  onClick={scrollToForm}
                  className="w-full py-3 bg-[#4A2478] hover:bg-[#38195E] text-white text-xs uppercase tracking-widest font-semibold rounded-xl transition-colors shadow-md"
                >
                  Request a Quote
                </button>
              </div>
            </Reveal>


            <Reveal delay={0.3}>
              <div className="bg-white p-8 rounded-3xl border border-[#E0D0FA] shadow-sm hover:shadow-xl transition-all duration-300 space-y-6 h-full flex flex-col justify-between">
                <div className="space-y-4">
                  <span className="px-3 py-1 bg-[#F0E6FF] text-[#5B308C] text-[10px] font-bold uppercase tracking-wider rounded-full">
                    Bulk Orders
                  </span>
                  <h3 className="font-serif text-3xl text-[#240E42]">Premium</h3>
                  <div className="space-y-2">
                    <span className="text-xs font-bold text-[#3C1D68] uppercase tracking-wider block">Perfect For:</span>
                    <ul className="text-xs text-[#5C4D73] space-y-1 font-light">
                      <li>• CXO & Executive VIP Gifting</li>
                      <li>• Leadership Team Recognition</li>
                      <li>• Premium Brand Collaborations</li>
                    </ul>
                  </div>
                </div>
                <button
                  onClick={scrollToForm}
                  className="w-full py-3 bg-[#F0E6FF] hover:bg-[#4A2478] text-[#4A2478] hover:text-white text-xs uppercase tracking-widest font-semibold rounded-xl transition-colors"
                >
                  Request a Quote
                </button>
              </div>
            </Reveal>

          </div>

          {/* Included in Every Order Box */}
          <div className="bg-white p-8 rounded-3xl border border-[#DECBF7] shadow-sm space-y-4">
            <h4 className="font-serif text-lg text-[#240E42] text-center">EVERY CORPORATE ORDER INCLUDES:</h4>
            <div className="grid grid-cols-2 md:grid-cols-6 gap-4 text-center">
              {[
                "Co-Branded Labels",
                "Personalized Gift Cards",
                "Festival Packaging",
                "Custom Messaging",
                "Delhi & Gurugram Delivery",
                "Dedicated Support"
              ].map((inc, i) => (
                <div key={i} className="p-3 bg-[#FAF6FF] rounded-xl border border-[#EDE0FA] text-xs font-semibold text-[#4A2478]">
                  {inc}
                </div>
              ))}
            </div>
          </div>

        </div>
      </section>


      {/* ── 7. INQUIRY FORM SECTION ── */}
      <section ref={formRef} className="py-20 md:py-28 bg-[#F6EEFD] border-t border-[#E5D5FA]">
        <div className="max-w-4xl mx-auto px-5 sm:px-8">
          <div className="bg-white rounded-3xl p-8 sm:p-14 border border-[#E0D0FA] shadow-2xl">
            <div className="text-center mb-10 space-y-3">
              <span className="text-xs uppercase tracking-[0.3em] text-[#8A63C7] font-bold block">
                Corporate Gifting
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl text-[#240E42]">
                Request Custom Quotation
              </h2>
              <p className="text-sm text-[#5C4D73] font-light">
                Fill out the details below to receive a quotation.
              </p>
            </div>

            {submitted ? (
              <div className="text-center py-12 space-y-4">
                <div className="w-16 h-16 bg-[#F0E6FF] text-[#5B308C] rounded-full flex items-center justify-center mx-auto">
                  <IconCheck className="w-8 h-8" />
                </div>
                <h3 className="font-serif text-2xl text-[#240E42]">Inquiry Received</h3>
                <p className="text-sm text-[#5C4D73] max-w-md mx-auto">
                  Thank you for connecting with Florbloom. We have received your request and will contact you soon.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div>
                    <label htmlFor="corp-name" className="block text-[13px] text-[#3C1D68] font-semibold mb-2">Full Name *</label>
                    <input
                      type="text"
                      required
                      id="corp-name"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full px-4 py-3.5 border border-[#E2D2FA] rounded-xl text-sm text-[#241738] focus:outline-none focus:border-[#5B308C] bg-[#FAF8FC]"
                      placeholder="Jane Doe"
                    />
                  </div>
                  <div>
                    <label htmlFor="corp-company" className="block text-[13px] text-[#3C1D68] font-semibold mb-2">Company Name *</label>
                    <input
                      type="text"
                      required
                      id="corp-company"
                      value={formData.company}
                      onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                      className="w-full px-4 py-3.5 border border-[#E2D2FA] rounded-xl text-sm text-[#241738] focus:outline-none focus:border-[#5B308C] bg-[#FAF8FC]"
                      placeholder="Acme Enterprises"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div>
                    <label htmlFor="corp-email" className="block text-[13px] text-[#3C1D68] font-semibold mb-2">Corporate Email *</label>
                    <input
                      type="email"
                      required
                      id="corp-email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="w-full px-4 py-3.5 border border-[#E2D2FA] rounded-xl text-sm text-[#241738] focus:outline-none focus:border-[#5B308C] bg-[#FAF8FC]"
                      placeholder="jane@company.com"
                    />
                  </div>
                  <div>
                    <label htmlFor="corp-phone" className="block text-[13px] text-[#3C1D68] font-semibold mb-2">Phone Number *</label>
                    <input
                      type="tel"
                      required
                      id="corp-phone"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      className="w-full px-4 py-3.5 border border-[#E2D2FA] rounded-xl text-sm text-[#241738] focus:outline-none focus:border-[#5B308C] bg-[#FAF8FC]"
                      placeholder="+91 98765 43210"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div>
                    <label htmlFor="corp-quantity" className="block text-[13px] text-[#3C1D68] font-semibold mb-2">Estimated Quantity</label>
                    <select
                      id="corp-quantity"
                      value={formData.quantity}
                      onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                      className="w-full px-4 py-3.5 border border-[#E2D2FA] rounded-xl text-sm text-[#241738] focus:outline-none focus:border-[#5B308C] bg-[#FAF8FC]"
                    >
                      <option value="50-100">50 - 100 Units</option>
                      <option value="100-500">100 - 500 Units</option>
                      <option value="500-1000">500 - 1000 Units</option>
                      <option value="1000+">1000+ Enterprise Units</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="corp-budget" className="block text-[13px] text-[#3C1D68] font-semibold mb-2">Budget</label>
                    <input
                      type="text"
                      id="corp-budget"
                      maxLength={150}
                      value={formData.budget}
                      onChange={(e) => setFormData({ ...formData, budget: e.target.value })}
                      className="w-full px-4 py-3.5 border border-[#E2D2FA] rounded-xl text-sm text-[#241738] focus:outline-none focus:border-[#5B308C] bg-[#FAF8FC]"
                      placeholder="For example ₹50,000 in total"
                    />
                  </div>
                  <div>
                    <label htmlFor="corp-requiredDate" className="block text-[13px] text-[#3C1D68] font-semibold mb-2">Required Date</label>
                    <input
                      type="date"
                      id="corp-requiredDate"
                      min={new Date().toLocaleDateString("en-CA")}
                      value={formData.requiredDate}
                      onChange={(e) => setFormData({ ...formData, requiredDate: e.target.value })}
                      className="w-full px-4 py-3.5 border border-[#E2D2FA] rounded-xl text-sm text-[#241738] focus:outline-none focus:border-[#5B308C] bg-[#FAF8FC]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="corp-message" className="block text-[13px] text-[#3C1D68] font-semibold mb-2">Requirement Notes</label>
                  <textarea
                    rows={4}
                    id="corp-message"
                      value={formData.message}
                    onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                    className="w-full px-4 py-3.5 border border-[#E2D2FA] rounded-xl text-sm text-[#241738] focus:outline-none focus:border-[#5B308C] bg-[#FAF8FC]"
                    placeholder="Occasion, branding requirements, target delivery dates..."
                  />
                </div>

                {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
                <button
                  type="submit"
                  disabled={sending}
                  className="disabled:opacity-60 w-full py-4 bg-[#4A2478] hover:bg-[#38195E] text-white text-xs uppercase tracking-[0.2em] font-semibold rounded-xl transition-colors shadow-lg flex items-center justify-center gap-2"
                >
                  {sending ? "Sending..." : "Submit Quotation Request"}
                  <IconSend className="w-4 h-4 text-[#D9C7F5]" />
                </button>
              </form>
            )}
          </div>
        </div>
      </section>


      {/* ── 8. UNTIL WE MEET AGAIN ── */}
      <section className="py-20 bg-[#240E42] text-white relative overflow-hidden">
        <div className="max-w-5xl mx-auto px-5 text-center space-y-6 relative z-10">
          <Image src="/logo.png" alt="FLORBLOOM" width={140} height={45} className="h-10 w-auto brightness-0 invert mx-auto opacity-90" />

          <h2 className="font-serif text-3xl sm:text-4xl text-[#D9C7F5] tracking-wide">
            UNTIL WE MEET AGAIN.
          </h2>

          <p className="text-sm sm:text-base text-white/70 max-w-md mx-auto font-light leading-relaxed">
            Thank you for considering us for your next gift.
          </p>

          <div className="w-16 h-px bg-[#8A63C7] mx-auto my-6" />

          <div className="flex flex-col sm:flex-row items-center justify-center gap-8 text-xs text-[#D9C7F5] tracking-widest font-semibold pt-4">
            <a href="tel:7678336268" className="flex items-center gap-2 hover:text-white transition-colors">
              <IconPhone className="w-4 h-4 text-[#8A63C7]" />
              7678336268
            </a>
            <a href="https://www.yourdomain.com" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 hover:text-white transition-colors">
              <IconWorld className="w-4 h-4 text-[#8A63C7]" />
              www.yourdomain.com
            </a>
            <a href="mailto:admin@yourdomain.com" className="flex items-center gap-2 hover:text-white transition-colors">
              <IconMail className="w-4 h-4 text-[#8A63C7]" />
              admin@yourdomain.com
            </a>
          </div>

          <p className="text-[11px] text-white/40 tracking-[0.2em] uppercase pt-8">
            We look forward to working with you.
          </p>
        </div>
      </section>

    </main>
  );
}
