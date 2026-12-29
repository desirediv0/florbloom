import {
  Sparkles,
  Clock,
  Crown,
  Leaf,
  Gift,
  ArrowRight,
  ShieldCheck
} from "lucide-react";
import Link from "next/link";

export const metadata = {
  title: "Why Choose Us | Your Brand",
  description: "Discover what makes Your Brand different: quality products, careful packaging, fast delivery and helpful support.",
};

const REASONS = [
  { icon: Sparkles, title: "Quality Craftsmanship", description: "Every product is chosen and checked with care before it reaches you." },
  { icon: Leaf, title: "Responsible Choices", description: "We look for responsible materials and suppliers wherever we can." },
  { icon: Clock, title: "Made to Last", description: "Our products are made for everyday use, not just for a season." },
  { icon: Crown, title: "Exclusive Collections", description: "Limited editions and new arrivals you won't find everywhere else." },
  { icon: ShieldCheck, title: "Secure Shopping", description: "Safe payments, clear policies and support when you need it." },
  { icon: Gift, title: "Ready to Gift", description: "Every order is packed neatly, for you or for someone special." },
];

const STATS = [
  { value: "100%", label: "Quality Checked" },
  { value: "Secure", label: "Payments" },
  { value: "Fast", label: "Delivery" },
  { value: "Friendly", label: "Support" },
];

export default function WhyUsPage() {
  return (
    <div className="min-h-screen bg-[#070707] text-[#F3F4F6]">
      {/* ── Hero Section ── */}
      <section className="relative py-24 md:py-32 overflow-hidden border-b border-[#1A1A1A]">
        {/* Gradients */}
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-0 right-1/4 w-[500px] h-[500px] rounded-full bg-[#B8976A]/5 blur-[120px]" />
          <div className="absolute bottom-0 left-1/4 w-[400px] h-[400px] rounded-full bg-[#B8976A]/3 blur-[120px]" />
        </div>

        <div className="relative z-10 max-w-5xl mx-auto px-6 text-center">
          <span className="text-[11px] uppercase tracking-[0.3em] text-[#B8976A] font-semibold mb-4 block">
            The Your Brand Difference
          </span>
          <h1 className="font-display text-4xl md:text-6xl text-white mb-6 leading-tight font-medium">
            The Art of <br />
            <span className="italic font-light text-[#B8976A]">Quiet Luxury</span>
          </h1>
          <p className="text-[#9CA3AF] text-base md:text-lg max-w-2xl mx-auto font-light leading-relaxed">
            Your Brand stands for quality products, honest service and packaging made with care.
          </p>
        </div>
      </section>

      {/* ── Stats Bar ── */}
      <section className="bg-[#0C0C0C] border-b border-[#1A1A1A]">
        <div className="max-w-6xl mx-auto px-6 py-12">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
            {STATS.map((stat, i) => (
              <div key={i} className="space-y-1">
                <p className="font-display text-3xl md:text-4xl font-light text-[#B8976A]">
                  {stat.value}
                </p>
                <p className="text-[11px] uppercase tracking-wider text-[#6B7280]">
                  {stat.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Reasons Grid ── */}
      <section className="py-24 md:py-32">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="font-display text-3xl md:text-4xl text-white mb-4 font-medium">
              Why Customers Choose Us
            </h2>
            <p className="text-[#9CA3AF] max-w-xl mx-auto font-light text-sm">
              A few things we do differently.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {REASONS.map((reason, i) => (
              <div
                key={i}
                className="group bg-[#0C0C0C] rounded-xl p-8 border border-[#1A1A1A] transition-all duration-300 hover:border-[#B8976A]/40 hover:bg-[#121212] hover:-translate-y-1"
              >
                <div className="w-12 h-12 rounded-lg flex items-center justify-center mb-6 bg-[#1A1A1A] transition-all duration-300 group-hover:bg-[#B8976A]/10">
                  <reason.icon className="h-5 w-5 text-[#B8976A] transition-transform duration-300 group-hover:scale-110" />
                </div>
                <h3 className="font-display text-lg text-white mb-3 font-medium">
                  {reason.title}
                </h3>
                <p className="text-[#9CA3AF] text-sm leading-relaxed font-light">
                  {reason.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Comparison Table Section ── */}
      <section className="py-20 bg-[#0C0C0C] border-y border-[#1A1A1A]">
        <div className="max-w-4xl mx-auto px-6">
          <div className="text-center mb-12">
            <h2 className="font-display text-2xl md:text-3xl text-white font-medium mb-3">
              Your Brand vs. Others
            </h2>
            <p className="text-xs text-[#6B7280]">How we deliver true value and quality</p>
          </div>

          <div className="overflow-x-auto border border-[#1A1A1A] rounded-xl">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#1A1A1A] bg-[#121212]">
                  <th className="p-4 font-semibold text-white">What You Get</th>
                  <th className="p-4 font-semibold text-[#B8976A]">Your Brand</th>
                  <th className="p-4 font-semibold text-stone-500">Other Stores</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A1A1A]">
                <tr>
                  <td className="p-4 font-medium text-white">Quality</td>
                  <td className="p-4 text-[#E5E7EB] font-light">Checked before dispatch</td>
                  <td className="p-4 text-[#8A8A8A] font-light">Varies by seller</td>
                </tr>
                <tr>
                  <td className="p-4 font-medium text-white">Support</td>
                  <td className="p-4 text-[#E5E7EB] font-light">Direct help from our team</td>
                  <td className="p-4 text-[#8A8A8A] font-light">Often automated</td>
                </tr>
                <tr>
                  <td className="p-4 font-medium text-white">Packaging</td>
                  <td className="p-4 text-[#E5E7EB] font-light">Packed with care</td>
                  <td className="p-4 text-[#8A8A8A] font-light">Basic packaging</td>
                </tr>
                <tr>
                  <td className="p-4 font-medium text-white">Policies</td>
                  <td className="p-4 text-[#E5E7EB] font-light">Clear and easy to find</td>
                  <td className="p-4 text-[#8A8A8A] font-light">Often unclear</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ── Premium CTA ── */}
      <section className="py-24 bg-[#090909] border-t border-[#1A1A1A]">
        <div className="max-w-4xl mx-auto px-6 text-center relative overflow-hidden">
          <div className="relative z-10 space-y-6">
            <h2 className="font-display text-3xl md:text-4xl text-white font-medium">
              Find Something You Love
            </h2>
            <p className="text-[#9CA3AF] text-base font-light max-w-xl mx-auto leading-relaxed">
              Explore our collection, or answer a few questions and let us suggest something.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center pt-4">
              <Link
                href="/products"
                className="inline-flex items-center justify-center gap-2 px-8 py-3.5 text-xs font-semibold uppercase tracking-wider text-noir bg-[#B8976A] hover:bg-[#c9a77a] transition-all duration-300 rounded-md"
              >
                Explore Collection <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/product-finder"
                className="inline-flex items-center justify-center gap-2 px-8 py-3.5 text-xs font-semibold uppercase tracking-wider text-[#B8976A] border border-[#B8976A]/40 hover:border-[#B8976A] hover:bg-[#B8976A]/5 transition-all duration-300 rounded-md"
              >
                Try the Product Finder
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
