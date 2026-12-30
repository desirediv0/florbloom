import "./globals.css";
import Script from "next/script";
import { Rosarivo } from "next/font/google";
import { Navbar } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { CartProvider } from "@/lib/cart-context";
import { AddedToBagProvider } from "@/components/addons/AddedToBagPopup";
import { DeliveryProvider } from "@/lib/delivery-context";
import { AuthProvider } from "@/lib/auth-context";
import { FloatingWhatsApp } from "@/components/ui/FloatingWhatsApp";
import { AuthModal } from "@/components/ui/AuthModal";
import { Toaster } from "sonner";
import { getTracking } from "@/lib/tracking";
import { hasGiftFinder } from "@/lib/server-data";
import TrackingRouteEvents from "@/components/TrackingRouteEvents";

const rosarivo = Rosarivo({
  subsets: ["latin"],
  style: ["normal", "italic"],
  weight: "400",
  variable: "--font-display",
  display: "swap",
});

const baseMetadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: "Florbloom | Flowers, Cakes & Gifts in Delhi and Gurugram",
  description: "Order fresh flowers, cakes, plants and personalised gifts online, with same-day and midnight delivery in Delhi and Gurugram.",
  keywords: "flowers, bouquets, cakes, plants, personalised gifts, flower delivery Delhi, flower delivery Gurugram",
  authors: [{ name: "FLORBLOOM" }],
  openGraph: {
    title: "Florbloom | Flowers, Cakes & Gifts in Delhi and Gurugram",
    description: "Order fresh flowers, cakes, plants and personalised gifts online, with same-day and midnight delivery in Delhi and Gurugram.",
    type: "website",
    locale: "en_IN",
    siteName: "FLORBLOOM",
  },
  twitter: {
    card: "summary_large_image",
    title: "Florbloom | Flowers, Cakes & Gifts in Delhi and Gurugram",
    description: "Order fresh flowers, cakes, plants and personalised gifts online, with same-day and midnight delivery in Delhi and Gurugram.",
  },
};

// Site verification meta tags come from the admin panel (Settings -> Tracking & Verification)
export async function generateMetadata() {
  const t = await getTracking();
  const verification = {};
  if (t.googleSiteVerification) verification.google = t.googleSiteVerification;
  const other = {};
  if (t.metaDomainVerification) other["facebook-domain-verification"] = t.metaDomainVerification;
  if (t.bingSiteVerification) other["msvalidate.01"] = t.bingSiteVerification;
  return {
    ...baseMetadata,
    ...(Object.keys(verification).length ? { verification } : {}),
    ...(Object.keys(other).length ? { other } : {}),
  };
}

export default async function RootLayout({ children }) {
  const [t, finder] = await Promise.all([getTracking(), hasGiftFinder()]);
  const gaMain = t.googleAnalyticsIds[0];
  return (
    <html lang="en" className={rosarivo.variable}>
      <body className="antialiased">
        {/* Google Tag Manager (noscript part) */}
        {t.googleTagManagerId && (
          <noscript>
            <iframe
              src={`https://www.googletagmanager.com/ns.html?id=${t.googleTagManagerId}`}
              height="0"
              width="0"
              style={{ display: "none", visibility: "hidden" }}
            />
          </noscript>
        )}

        {/* Google Tag Manager */}
        {t.googleTagManagerId && (
          <Script id="gtm" strategy="afterInteractive">
            {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer',${JSON.stringify(t.googleTagManagerId)});`}
          </Script>
        )}

        {/* Google Analytics (one or more IDs) */}
        {gaMain && (
          <>
            <Script src={`https://www.googletagmanager.com/gtag/js?id=${gaMain}`} strategy="afterInteractive" />
            <Script id="ga-init" strategy="afterInteractive">
              {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());${t.googleAnalyticsIds.map((id) => `gtag('config',${JSON.stringify(id)});`).join("")}`}
            </Script>
          </>
        )}

        {/* Meta Pixel (one or more IDs) */}
        {t.metaPixelIds.length > 0 && (
          <>
            <Script id="meta-pixel" strategy="afterInteractive">
              {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');${t.metaPixelIds.map((id) => `fbq('init',${JSON.stringify(id)});`).join("")}fbq('track','PageView');`}
            </Script>
            <noscript>
              {t.metaPixelIds.map((id) => (
                <img
                  key={id}
                  height="1"
                  width="1"
                  style={{ display: "none" }}
                  src={`https://www.facebook.com/tr?id=${id}&ev=PageView&noscript=1`}
                  alt=""
                />
              ))}
            </noscript>
          </>
        )}

        {/* Microsoft Clarity: loads last, only when the browser is idle */}
        {t.clarityId && (
          <Script id="clarity" strategy="lazyOnload">
            {`(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script",${JSON.stringify(t.clarityId)});`}
          </Script>
        )}

        <TrackingRouteEvents />
        <AuthProvider>
          <CartProvider>
          <DeliveryProvider>
          <AddedToBagProvider>
            <Toaster
              position="top-center"
              style={{ zIndex: 999999 }}
              toastOptions={{
                style: {
                  background: "#2A1B40",
                  color: "#FFFFFF",
                  border: "1px solid rgba(138,99,199,0.2)",
                  borderRadius: "6px",
                  fontSize: "12px",
                  letterSpacing: "0.02em",
                  zIndex: 999999,
                },
              }}
            />
            {/* <SiteFX /> */}
            <Navbar hasFinder={finder} />
            <main className="min-h-screen">
              {children}
            </main>
            <Footer />
            <FloatingWhatsApp />
            <AuthModal />
          </AddedToBagProvider>
          </DeliveryProvider>
          </CartProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
