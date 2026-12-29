import CategoryStrip from "@/components/home/CategoryStrip";
import DeliveryTimes from "@/components/home/DeliveryTimes";
import Faq from "@/components/home/Faq";
import Favourites from "@/components/home/Favourites";
import GiftsFor from "@/components/home/GiftsFor";
import HeroCarousel from "@/components/home/HeroCarousel";
import LuxeBand from "@/components/home/LuxeBand";
import MoreWays from "@/components/home/MoreWays";
import Occasions from "@/components/home/Occasions";
import VideoStories from "@/components/home/VideoStories";
import { splitCategories } from "@/lib/storefront";
import { hasGiftFinder, loadPublic } from "@/lib/server-data";

export const metadata = {
  title: "FLORBLOOM — Flowers, Cakes & Gifts in Delhi and Gurugram",
  description: "Flowers, cakes, plants and personalised gifts with same-day, midnight and fixed-time delivery in Delhi and Gurugram.",
};

export default async function Home() {
  const [categoryData, bannerData, productData, reelData, finder] = await Promise.all([
    loadPublic("/public/categories-with-subcategories"),
    loadPublic("/public/banners"),
    loadPublic("/public/products?featured=true&limit=40"),
    loadPublic("/public/video-reels"),
    hasGiftFinder(),
  ]);
  const { shop, occasions, people } = splitCategories(categoryData?.categories);

  return (
    <div className="bg-white">
      <h1 className="sr-only">Florbloom: flowers, cakes and gifts delivered in Delhi and Gurugram</h1>
      <CategoryStrip categories={shop} />
      <HeroCarousel banners={(bannerData?.banners || []).filter((b) => b.desktopImage || b.mobileImage)} />
      <Occasions occasions={occasions} />
      <Favourites products={productData?.products || []} categories={shop} />
      <DeliveryTimes />
      <GiftsFor people={people} />
      <LuxeBand />
      <VideoStories stories={reelData?.reels || []} />
      <MoreWays hasFinder={finder} />
      <Faq />
    </div>
  );
}
