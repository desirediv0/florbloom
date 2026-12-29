"use client";

import Link from "next/link";
import Image from "next/image";
import { useAuth } from "@/lib/auth-context";
import { useCart } from "@/lib/cart-context";
import { useDelivery } from "@/lib/delivery-context";
import { useWishlistCount } from "@/lib/use-wishlist-count";
import { Suspense, useState, useEffect, useRef } from "react";
import { useRouter, usePathname } from "next/navigation";
import { fetchApi, cn } from "@/lib/utils";
import { splitCategories } from "@/lib/storefront";
import { ClientOnly } from "@/components/client-only";
import SearchBox from "@/components/layout/SearchBox";
import PincodeForm from "@/components/PincodeForm";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import {
  IconUser,
  IconShoppingBag,
  IconHeart,
  IconMenu2,
  IconX,
  IconPackage,
  IconLogout,
  IconMapPin,
  IconPhone,
  IconArrowUpRight,
  IconChevronDown,
  IconHome,
  IconBuildingStore,
  IconCompass,
  IconGift,
  IconInfoCircle,
  IconConfetti,
  IconCalendarHeart,
} from "@tabler/icons-react";

const CONTACT = {
  phone: "+91 76783 36268",
};

// Mobile menu. Categories are listed separately, from the admin
const NAV_LINKS = [
  { href: "/", label: "Home", icon: IconHome },
  { href: "/products", label: "Shop all", icon: IconBuildingStore },
  { href: "/bundles", label: "Bundles", icon: IconPackage },
  { href: "/flower-subscription", label: "Flower subscriptions", icon: IconCalendarHeart },
  { href: "/product-finder", label: "Gift finder", icon: IconCompass },
  { href: "/corporate-gifting", label: "Corporate gifting", icon: IconGift },
  { href: "/birthday-wedding-decor", label: "Birthday & wedding decor", icon: IconConfetti },
  { href: "/about", label: "About", icon: IconInfoCircle },
  { href: "/contact", label: "Contact", icon: IconPhone },
];

const WRAP = "mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-10";

function AvatarCircle({ name, size = "sm" }) {
  const dim = size === "lg" ? "w-12 h-12 text-base" : "w-6 h-6 text-xs";
  return (
    <div className={`${dim} rounded-full flex items-center justify-center text-white font-medium flex-shrink-0 bg-bloom-dark`}>
      {name?.charAt(0)?.toUpperCase() || "U"}
    </div>
  );
}

/** "Deliver to 110078" with a small pincode form behind it */
function DeliverTo({ id, className, compact = false }) {
  const { options, pincode, unserviceable } = useDelivery();
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const place = pincode ? [options?.area || options?.city, pincode].filter(Boolean).join(" ") : "Add your pincode";

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => !box.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={box} className={cn("relative", className)}>
      <button onClick={() => setOpen(!open)} aria-expanded={open} aria-controls={id} className="flex items-center gap-2 text-left">
        <IconMapPin className="h-5 w-5 shrink-0 text-bloom-dark" stroke={1.6} />
        <span className={compact ? "flex gap-1.5 text-[14px]" : "block leading-tight"}>
          <span className={compact ? "text-stone" : "block text-[12px] text-stone"}>Deliver to</span>
          <span className={cn("text-bloom-ink", unserviceable && "text-red-700", !compact && "block max-w-[150px] truncate text-[14px]")}>{place}</span>
        </span>
        <IconChevronDown className={cn("h-4 w-4 text-bloom-dark transition-transform", open && "rotate-180")} stroke={1.8} />
      </button>
      {open && (
        <div id={id} className="absolute left-0 top-full z-20 mt-3 w-[min(340px,calc(100vw-32px))] rounded-2xl border border-line bg-white p-5 shadow-[0_20px_50px_-20px_rgba(42,27,64,.4)]">
          <PincodeForm id={`${id}-input`} autoFocus />
        </div>
      )}
    </div>
  );
}

function HeaderIcon({ href, label, count = 0, children }) {
  return (
    <Link href={href} aria-label={count ? `${label}, ${count} items` : label} className="relative flex h-11 min-w-11 flex-col items-center justify-center text-bloom-ink transition-colors hover:text-bloom-dark lg:min-w-[58px]">
      <span className="relative">
        {children}
        {count > 0 && (
          <span className="absolute -right-2.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-bloom-dark px-1 text-[11px] text-white">{count}</span>
        )}
      </span>
      <span className="mt-0.5 hidden text-[12px] lg:block">{label}</span>
    </Link>
  );
}

/** One item of the category bar. Opens on hover, and with its arrow button for keyboard and touch. */
function NavItem({ item, pathname }) {
  const [open, setOpen] = useState(false);
  const active = item.href === pathname;
  const linkClass = cn("flex h-12 items-center text-[15px] transition-colors hover:text-bloom-dark", active ? "text-bloom-dark" : "text-bloom-ink");

  useEffect(() => setOpen(false), [pathname]);

  return (
    <li
      className="relative flex shrink-0 items-center"
      onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setOpen(false)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}
      onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
    >
      {item.href ? <Link href={item.href} aria-current={active ? "page" : undefined} className={linkClass}>{item.label}</Link> : null}
      {item.children?.length > 0 && (
        <button onClick={() => setOpen(item.href ? !open : true)} aria-expanded={open} aria-label={item.href ? `More in ${item.label}` : undefined} className={cn(linkClass, "gap-1", item.href && "pl-1")}>
          {!item.href && item.label}
          <IconChevronDown className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")} stroke={2} />
        </button>
      )}
      {open && item.children?.length > 0 && (
        <ul className="absolute left-1/2 top-full z-20 min-w-[210px] -translate-x-1/2 rounded-b-2xl border border-t-0 border-line bg-white py-3 shadow-[0_24px_40px_-24px_rgba(42,27,64,.45)]">
          {item.children.map((c) => (
            <li key={c.id}>
              <Link href={`/subcategory/${c.slug}`} className="block px-6 py-2 text-[15px] text-bloom-ink transition-colors hover:bg-bloom-mist hover:text-bloom-dark">{c.name}</Link>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

export function Navbar({ hasFinder }) {
  const { user, isAuthenticated, logout } = useAuth();
  const { getCartItemCount } = useCart();
  const wishlistCount = useWishlistCount();
  const router = useRouter();
  const pathname = usePathname();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [categories, setCategories] = useState([]);

  useEffect(() => setIsMenuOpen(false), [pathname]);

  useEffect(() => {
    fetchApi("/public/categories-with-subcategories")
      .then((res) => setCategories(res.data?.categories || []))
      .catch(console.error);
  }, []);

  const handleLogout = async () => {
    await logout();
    toast.success("Logged out successfully");
    router.push("/");
  };

  const lists = splitCategories(categories);
  const { shop, occasions, people } = lists;
  const nav = [
    ...(occasions.length ? [{ label: "Occasions", children: occasions }] : []),
    ...(people.length ? [{ label: "Gifts for", children: people }] : []),
    ...shop.slice(0, 7).map((c) => ({ label: c.name, href: `/category/${c.slug}`, children: c.subCategories })),
    { label: "Subscriptions", href: "/flower-subscription" },
    { label: "Event decor", href: "/birthday-wedding-decor" },
    { label: "Corporate gifting", href: "/corporate-gifting" },
  ];
  const cartCount = getCartItemCount();

  return (
    <>
      <div className="bg-bloom-ink text-white">
        <div className={`${WRAP} flex h-9 items-center justify-center text-[13px] md:justify-between`}>
          <p>Same-day and midnight delivery in Delhi and Gurugram</p>
          <Link href="/account/orders" className="hidden underline-offset-4 hover:underline md:block">Track order</Link>
        </div>
      </div>

      <header className="sticky top-0 z-50 border-b border-line bg-white">
        <div className={`${WRAP} flex h-16 items-center gap-3 lg:h-[84px] lg:gap-8`}>
          <button onClick={() => setIsMenuOpen(true)} aria-label="Menu" className="-ml-2 flex h-11 w-11 items-center justify-center text-bloom-ink lg:hidden">
            <IconMenu2 className="h-6 w-6" stroke={1.5} />
          </button>
          <Link href="/" className="shrink-0" aria-label="Florbloom home">
            <Image src="/logo.png" alt="Florbloom" width={240} height={39} className="h-[22px] w-auto lg:h-[30px]" priority />
          </Link>
          <DeliverTo id="deliver-desktop" className="hidden shrink-0 border-l border-line pl-7 lg:block" />
          <Suspense fallback={<div className="hidden flex-1 lg:block" />}><SearchBox id="search-desktop" className="hidden flex-1 lg:block" {...lists} /></Suspense>
          <div className="ml-auto flex items-center lg:ml-0">
            {hasFinder && <span className="hidden lg:block"><HeaderIcon href="/product-finder" label="Gift finder"><IconGift className="h-6 w-6" stroke={1.5} /></HeaderIcon></span>}
            <ClientOnly>
              <span className="hidden sm:block">
                <HeaderIcon href={isAuthenticated ? "/account" : "/auth"} label={isAuthenticated ? "Account" : "Sign in"}>
                  {isAuthenticated ? <AvatarCircle name={user?.name} /> : <IconUser className="h-6 w-6" stroke={1.5} />}
                </HeaderIcon>
              </span>
              <HeaderIcon href="/wishlist" label="Wishlist" count={wishlistCount}><IconHeart className="h-6 w-6" stroke={1.5} /></HeaderIcon>
              <HeaderIcon href="/cart" label="Bag" count={cartCount}><IconShoppingBag className="h-6 w-6" stroke={1.5} /></HeaderIcon>
            </ClientOnly>
          </div>
        </div>

        <div className={`${WRAP} pb-3 lg:hidden`}>
          <Suspense fallback={<div className="h-12" />}><SearchBox id="search-mobile" {...lists} /></Suspense>
        </div>

        <nav aria-label="Main" className="hidden border-t border-line lg:block">
          <ul className={`${WRAP} flex justify-between gap-4 xl:gap-5`}>
            {nav.map((item) => <NavItem key={item.label} item={item} pathname={pathname} />)}
          </ul>
        </nav>
      </header>
      {/* Outside the sticky header, so it scrolls away on phones */}
      <div className={`${WRAP} border-b border-line bg-white py-2.5 lg:hidden`}>
        <DeliverTo id="deliver-mobile" compact />
      </div>

      <MobileMenu
        isOpen={isMenuOpen}
        onClose={() => setIsMenuOpen(false)}
        user={user}
        isAuthenticated={isAuthenticated}
        shop={shop}
        occasions={occasions}
        people={people}
        handleLogout={handleLogout}
        pathname={pathname}
        hasFinder={hasFinder}
      />
    </>
  );
}

function MobileMenu({ isOpen, onClose, user, isAuthenticated, shop, occasions, people, handleLogout, pathname, hasFinder }) {
  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <motion.div
            className="absolute inset-0 bg-noir/60 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            onClick={onClose}
          />

          <motion.div
            className="absolute left-0 top-0 bottom-0 w-full max-w-[400px] bg-white shadow-2xl flex flex-col"
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          >
            {/* Mobile Header */}
            <div className="flex items-center justify-between px-6 py-5 border-b border-line/60 flex-shrink-0">
              <Image
                src="/logo.png"
                alt="FLORBLOOM"
                width={120}
                height={48}
                className="h-6 w-auto object-contain"
              />
              <button onClick={onClose} className="p-2.5 text-noir/40 hover:text-noir transition-colors" aria-label="Close menu">
                <IconX className="h-6 w-6" stroke={1.5} />
              </button>
            </div>

            {/* User Section */}
            <ClientOnly>
              <div className="px-6 py-6 border-b border-line/60 flex-shrink-0">
                {isAuthenticated ? (
                  <div className="flex items-center gap-4">
                    <AvatarCircle name={user?.name} size="lg" />
                    <div className="min-w-0">
                      <p className="font-medium text-[16px] text-noir truncate">{user?.name || "User"}</p>
                      <p className="text-[13px] text-stone truncate">{user?.email && !user.email.endsWith("@phone.invalid") ? user.email : user?.phone}</p>
                    </div>
                  </div>
                ) : (
                  <div className="flex gap-4">
                    <Link href="/auth" className="flex-1" onClick={onClose}>
                      <button className="w-full h-14 text-[12px] uppercase tracking-[0.15em] font-medium text-white bg-noir hover:bg-gold transition-colors rounded-[6px]">
                        Sign In
                      </button>
                    </Link>
                    <Link href="/auth?tab=register" className="flex-1" onClick={onClose}>
                      <button className="w-full h-14 text-[12px] uppercase tracking-[0.15em] font-medium text-noir border border-line hover:border-noir transition-colors rounded-[6px]">
                        Register
                      </button>
                    </Link>
                  </div>
                )}
              </div>
            </ClientOnly>

            {/* Navigation */}
            <div className="flex-1 overflow-y-auto" data-lenis-prevent>
              <div className="px-6 py-6">
                <p className="text-[14px] text-stone font-medium mb-4">
                  Navigation
                </p>
                {NAV_LINKS.filter((l) => hasFinder || l.href !== "/product-finder").map(({ href, label, icon: Icon }, i) => (
                  <motion.div
                    key={href}
                    initial={{ opacity: 0, x: -16 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.1 + i * 0.05, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <Link
                      href={href}
                      onClick={onClose}
                      className={cn(
                        "flex items-center justify-between py-3.5 group border-b border-line/30",
                        pathname === href ? "text-gold font-medium" : "text-noir/80 hover:text-noir"
                      )}
                    >
                      <div className="flex items-center gap-3">
                        {Icon && <Icon className="h-4 w-4 sm:h-5 sm:w-5 text-gold shrink-0" stroke={1.5} />}
                        <span className="text-[15px] sm:text-[16px] tracking-wide font-medium">
                          {label}
                        </span>
                      </div>
                      <IconArrowUpRight className="h-4 w-4 opacity-40 group-hover:opacity-100 transition-opacity" stroke={1.5} />
                    </Link>
                  </motion.div>
                ))}
              </div>

              {/* Categories */}
              {[
                ["Shop", shop, "category"],
                ["Occasions", occasions, "subcategory"],
                ["Gifts for", people, "subcategory"],
              ].map(([title, items, path]) => items.length > 0 && (
                <details key={title} open={title === "Shop"} className="group border-t border-line/60 px-6">
                  <summary className="flex cursor-pointer list-none items-center justify-between py-4 text-[16px] font-medium text-noir [&::-webkit-details-marker]:hidden">
                    {title}
                    <IconChevronDown className="h-5 w-5 text-bloom-dark transition-transform group-open:rotate-180" stroke={1.6} />
                  </summary>
                  <div className="pb-4">
                    {items.map((c) => (
                      <Link key={c.id} href={`/${path}/${c.slug}`} onClick={onClose} className="block py-2.5 text-[15px] text-stone hover:text-noir">{c.name}</Link>
                    ))}
                  </div>
                </details>
              ))}

              {/* Account Links */}
              <ClientOnly>
                {isAuthenticated && (
                  <div className="px-6 py-6 border-t border-line/60">
                    <p className="text-[14px] text-stone font-medium mb-4">
                      Account
                    </p>
                    {[
                      { href: "/account", icon: IconUser, label: "Profile" },
                      { href: "/account/orders", icon: IconPackage, label: "My Orders" },
                      { href: "/account/addresses", icon: IconMapPin, label: "Addresses" },
                    ].map(({ href, icon: Icon, label }) => (
                      <Link
                        key={href}
                        href={href}
                        onClick={onClose}
                        className="flex items-center gap-4 py-3 text-[15px] text-stone hover:text-noir transition-colors"
                      >
                        <Icon className="h-5 w-5 text-stone/50" stroke={1.5} />
                        {label}
                      </Link>
                    ))}
                    <button
                      onClick={() => {
                        handleLogout();
                        onClose();
                      }}
                      className="flex items-center gap-4 w-full py-3 text-[15px] text-red-400 hover:text-red-500 transition-colors"
                    >
                      <IconLogout className="h-5 w-5" stroke={1.5} />
                      Sign Out
                    </button>
                  </div>
                )}
              </ClientOnly>

              {/* Help */}
              <div className="px-6 py-6 border-t border-line/60">
                <p className="text-[14px] text-stone font-medium mb-4">
                  Help
                </p>
                {[
                  { href: "/about", label: "About Us" },
                  { href: "/contact", label: "Contact" },
                  { href: "/shipping-policy", label: "Delivery Policy" },
                  { href: "/return-policy", label: "Refund & Cancellation" },
                  { href: "/faqs", label: "FAQs" },
                ].map(({ href, label }) => (
                  <Link
                    key={href}
                    href={href}
                    onClick={onClose}
                    className="block py-3 text-[15px] text-stone hover:text-noir transition-colors"
                  >
                    {label}
                  </Link>
                ))}
              </div>

              {/* Contact */}
              <div className="mx-6 mt-4 mb-8 p-5 bg-ivory rounded-[6px]">
                <p className="text-[14px] text-stone mb-3 font-medium">Call us</p>
                <a
                  href={`tel:${CONTACT.phone}`}
                  className="flex items-center gap-3 text-[15px] text-noir/70 hover:text-gold transition-colors"
                >
                  <IconPhone className="h-5 w-5 flex-shrink-0 text-gold" stroke={1.5} />
                  {CONTACT.phone}
                </a>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export default Navbar;
