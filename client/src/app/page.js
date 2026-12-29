import HeroSectionStore from "@/components/sections/HeroSectionStore";
import CategoryGrid from "@/components/sections/CategoryGrid";
import WatchAndBuySection from "@/components/sections/WatchAndBuySection";
import NewArrivals from "@/components/sections/NewArrivals";
import ProductFinderSection from "@/components/sections/ProductFinderSection";
import FeaturedProducts from "@/components/sections/FeaturedProducts";
import TrustBadgesSection from "@/components/sections/TrustBadgesSection";
import HomeFAQSection from "@/components/sections/HomeFAQSection";
import JoinTheCultSection from "@/components/sections/JoinTheCultSection";

export const metadata = {
  title: "YOUR BRAND — Online Store",
  description: "Shop YOUR BRAND online. Explore our collections, with secure payments and fast delivery.",
};

export default function Home() {
  return (
    <main>
      {/* 1. Banner */}
      <HeroSectionStore />

      {/* 2. Product Finder */}
      <ProductFinderSection />

      {/* 3. Shop By Collection */}
      <CategoryGrid />

      {/* 4. Watch & Buy */}
      <WatchAndBuySection />

      {/* 5. New Arrivals */}
      <NewArrivals />

      {/* 6. Featured Products */}
      <FeaturedProducts />

      {/* 7. The Your Brand Promise */}
      <TrustBadgesSection />

      {/* 8. FAQ */}
      <HomeFAQSection />

      {/* 9. Join The Cult / Footer precedes */}
      <JoinTheCultSection />
    </main>
  );
}
