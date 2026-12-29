"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { fetchApi } from "@/lib/utils";
import { splitCategories } from "@/lib/storefront";
import {
  IconMail,
  IconPhone,
  IconMapPin,
  IconArrowUpRight,
  IconBrandInstagram,
  IconBrandFacebook,
  IconBrandWhatsapp,
} from "@tabler/icons-react";

const WHATSAPP_NUMBER = "917678336268";

export const Footer = () => {
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    fetchApi("/public/categories-with-subcategories")
      .then((res) => setCategories(splitCategories(res.data?.categories).shop.slice(0, 6)))
      .catch(console.error);
  }, []);

  const shopLinks = categories.length > 0
    ? [
      ...categories.map((c) => ({ label: c.name, href: `/category/${c.slug}` })),
      { label: "Secret Collection", href: "/secret-collection" },
    ]
    : [
      { label: "All Products", href: "/products" },
      { label: "Collections", href: "/categories" },
      { label: "New Arrivals", href: "/products" },
      { label: "Gift Sets", href: "/products" },
      { label: "Secret Collection", href: "/secret-collection" },
    ];



  return (
    <footer className="relative overflow-hidden" style={{ backgroundColor: "#2A1B40" }}>


      {/* Main Footer */}
      <div className="relative z-10 max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10 pt-16 md:pt-20 pb-14">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-10 lg:gap-12">

          {/* Brand Column */}
          <div className="col-span-2 md:col-span-3 lg:col-span-1 mb-4 lg:mb-0">
            <Link href="/" className="inline-block mb-6">
              <Image
                src="/logo.png"
                alt="FLORBLOOM"
                width={110}
                height={40}
                className="h-7 w-auto brightness-0 invert "
              />
            </Link>
            <p className="text-[14px] leading-relaxed mb-8 max-w-[240px]" style={{ color: "rgba(255,255,255,0.75)" }}>
              Flowers, cakes and gifts, delivered in Delhi and Gurugram at the time you choose.
            </p>
            <div className="flex gap-3">
              <a
                href="https://www.instagram.com/yourbrand"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram"
                className="w-10 h-10 flex items-center justify-center transition-all duration-300"
                style={{
                  borderRadius: "8px",
                  border: "1px solid rgba(255,255,255,0.1)",
                  color: "rgba(255,255,255,0.78)",
                }}
                onMouseEnter={(e) => { e.currentTarget.style.borderColor = "#C6AEEC"; e.currentTarget.style.color = "#C6AEEC"; }}
                onMouseLeave={(e) => { e.currentTarget.style.borderColor = "rgba(255,255,255,0.1)"; e.currentTarget.style.color = "rgba(255,255,255,0.78)"; }}
              >
                <IconBrandInstagram className="h-4 w-4" stroke={1.5} />
              </a>
              <a
                href="https://www.facebook.com/yourbrand"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook"
                className="w-10 h-10 flex items-center justify-center transition-all duration-300"
                style={{
                  borderRadius: "8px",
                  border: "1px solid rgba(255,255,255,0.1)",
                  color: "rgba(255,255,255,0.78)",
                }}
                onMouseEnter={(e) => { e.currentTarget.style.borderColor = "#C6AEEC"; e.currentTarget.style.color = "#C6AEEC"; }}
                onMouseLeave={(e) => { e.currentTarget.style.borderColor = "rgba(255,255,255,0.1)"; e.currentTarget.style.color = "rgba(255,255,255,0.78)"; }}
              >
                <IconBrandFacebook className="h-4 w-4" stroke={1.5} />
              </a>
              <a
                href={`https://wa.me/${WHATSAPP_NUMBER}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="WhatsApp"
                className="w-10 h-10 flex items-center justify-center transition-all duration-300"
                style={{
                  borderRadius: "8px",
                  border: "1px solid rgba(255,255,255,0.1)",
                  color: "rgba(255,255,255,0.78)",
                }}
                onMouseEnter={(e) => { e.currentTarget.style.borderColor = "#C6AEEC"; e.currentTarget.style.color = "#C6AEEC"; }}
                onMouseLeave={(e) => { e.currentTarget.style.borderColor = "rgba(255,255,255,0.1)"; e.currentTarget.style.color = "rgba(255,255,255,0.78)"; }}
              >
                <IconBrandWhatsapp className="h-4 w-4" stroke={1.5} />
              </a>
            </div>
          </div>

          {/* Collections (Dynamic) */}
          <div>
            <h4 className="font-display text-[19px] mb-5" style={{ color: "#C6AEEC" }}>
              Shop
            </h4>
            <ul className="space-y-3">
              {shopLinks.map((item) => (
                <li key={item.label}>
                  <Link
                    href={item.href}
                    className="text-[14px] transition-colors duration-300 hover:text-white flex items-center gap-2 group capitalize"
                    style={{ color: "rgba(255,255,255,0.78)" }}
                  >
                    <span
                      className="block h-px w-0 group-hover:w-3 transition-all duration-300"
                      style={{ backgroundColor: "#C6AEEC" }}
                    />
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Company */}
          <div>
            <h4 className="font-display text-[19px] mb-5" style={{ color: "#C6AEEC" }}>
              Company
            </h4>
            <ul className="space-y-3">
              {[
                { label: "About / Our Story", href: "/about" },
                { label: "Journal", href: "/blog" },
                { label: "Flower Subscriptions", href: "/flower-subscription" },
                { label: "Corporate Gifting", href: "/corporate-gifting" },
                { label: "Birthday & Wedding Decor", href: "/birthday-wedding-decor" },
                { label: "Contact", href: "/contact" },
              ].map(({ label, href }) => (
                <li key={label}>
                  <Link
                    href={href}
                    className="text-[14px] transition-colors duration-300 hover:text-white flex items-center gap-2 group"
                    style={{ color: "rgba(255,255,255,0.78)" }}
                  >
                    <span
                        className="block h-px w-0 group-hover:w-3 transition-all duration-300"
                        style={{ backgroundColor: "#C6AEEC" }}
                      />
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Customer Care */}
          <div>
            <h4 className="font-display text-[19px] mb-5" style={{ color: "#C6AEEC" }}>
              Customer Care
            </h4>
            <ul className="space-y-3">
              {[
                { label: "Delivery Policy", href: "/shipping-policy" },
                { label: "Refund & Cancellation", href: "/return-policy" },
                { label: "Privacy Policy", href: "/privacy-policy" },
                { label: "Terms & Conditions", href: "/terms" },
                { label: "FAQ", href: "/faqs" },
                { label: "Blog", href: "/blog" },
              ].map(({ label, href }) => (
                <li key={label}>
                  <Link
                    href={href}
                    className="text-[14px] transition-colors duration-300 hover:text-white flex items-center gap-2 group"
                    style={{ color: "rgba(255,255,255,0.78)" }}
                  >
                    <span
                      className="block h-px w-0 group-hover:w-3 transition-all duration-300"
                      style={{ backgroundColor: "#C6AEEC" }}
                    />
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="font-display text-[19px] mb-5" style={{ color: "#C6AEEC" }}>
              Contact
            </h4>
            <div className="space-y-4">
              <a
                href="tel:+917678336268"
                className="flex items-center gap-3 text-[14px] transition-colors duration-300 hover:text-white group"
                style={{ color: "rgba(255,255,255,0.78)" }}
              >
                <IconPhone className="h-4 w-4 flex-shrink-0" style={{ color: "#C6AEEC" }} stroke={1.5} />
                <span>+91 76783 36268</span>
              </a>
              <a
                href="mailto:admin@yourdomain.com"
                className="flex items-center gap-3 text-[14px] transition-colors duration-300 hover:text-white group"
                style={{ color: "rgba(255,255,255,0.78)" }}
              >
                <IconMail className="h-4 w-4 flex-shrink-0" style={{ color: "#C6AEEC" }} stroke={1.5} />
                <span className="break-all text-[12px]">admin@yourdomain.com</span>
              </a>
              <div
                className="flex items-start gap-3 text-[12px] font-light"
                style={{ color: "rgba(255,255,255,0.78)" }}
              >
                <IconMapPin className="h-4 w-4 flex-shrink-0 mt-0.5" style={{ color: "#C6AEEC" }} stroke={1.5} />
                <span>Your Store Address, City, State</span>
              </div>
            </div>
          </div>
        </div>
      </div>



      {/* Bottom Bar */}
      <div className="relative z-10 border-t" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10 py-5">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-4">
            <div className="text-[13px]" style={{ color: "rgba(255,255,255,0.6)" }}>
              &copy; {new Date().getFullYear()} FLORBLOOM — All rights reserved
            </div>

            {/* Credit — same type as the copyright line, name picked out in gold */}
            <div className="text-[13px]" style={{ color: "rgba(255,255,255,0.6)" }}>
              Design by{" "}
              <a
                href="https://desirediv.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="transition-colors duration-300 hover:underline underline-offset-4"
                style={{ color: "#C6AEEC" }}
              >
                Desire Div
              </a>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="text-[13px] mr-1" style={{ color: "rgba(255,255,255,0.6)" }}>
                We Accept
              </span>
              {[
                { name: "Visa", src: "/visa.png" },
                { name: "Mastercard", src: "/mc.png" },
                { name: "UPI", src: "/upi.png" },
              ].map((item) => (
                <div
                  key={item.name}
                  className="px-2 py-1 bg-white/95 rounded-[4px] border border-white/10 flex items-center justify-center h-6 min-w-[36px] shadow-sm hover:bg-white hover:scale-105 transition-all duration-300"
                  title={item.name}
                >
                  <img
                    src={item.src}
                    alt={item.name}
                    className="h-3.5 w-auto object-contain max-w-[30px]"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
