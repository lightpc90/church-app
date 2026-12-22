import type { Metadata, Viewport } from "next";
import { Fraunces, Inter } from "next/font/google";
import "./globals.css";
import ConditionalLayout from "@/components/Layout";
import ServiceWorker from "@/components/pwa/ServiceWorker";
import { site } from "@/lib/site";
import { getChurchDetails } from "@/lib/church-details";
import { ChurchDetailsProvider } from "@/components/church-details/ChurchDetailsProvider";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
  // Optical sizing only: the SOFT axis isn't used and made the font file much larger.
  axes: ["opsz"],
});

const DESCRIPTION =
  "RCCG Beautiful Gate Parish, Lakowe: Lagos Province 114 Headquarters. A vibrant community devoted to the Word, worship and prayer. All are welcome.";

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  applicationName: site.fullName,
  title: { default: `${site.fullName} · Lakowe, Lagos`, template: `%s · ${site.name}` },
  description: DESCRIPTION,
  openGraph: {
    title: { default: site.fullName, template: `%s · ${site.name}` },
    description: DESCRIPTION,
    url: site.url,
    siteName: site.fullName,
    images: ["/images/church-front.jpg"],
    type: "website",
    locale: "en_NG",
  },
  twitter: {
    card: "summary_large_image",
    title: site.fullName,
    description: DESCRIPTION,
    images: ["/images/church-front.jpg"],
  },
  // Browser tab: the round RCCG emblem (still readable at 16 px). iPhones round the square apple icon themselves.
  icons: {
    icon: [
      { url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/favicon-48.png", sizes: "48x48", type: "image/png" },
      { url: "/icons/favicon-96.png", sizes: "96x96", type: "image/png" },
      { url: "/icons/favicon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: { url: "/icons/apple-touch-icon.png", sizes: "180x180" },
  },
  // Proves to Google Search Console that we own the site. Removing it un-verifies us.
  verification: { google: "dhKPl5IfG_8WG7IvY5PzUBa9RxeQCVFu0Y54cU3NX0c" },
  category: "church",
  appleWebApp: { capable: true, title: "Beautiful Gate", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#0f1633",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const details = await getChurchDetails();
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${inter.variable} ${fraunces.variable}`}>
      <body className="min-h-dvh">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:text-ink focus:shadow-lift"
        >
          Skip to content
        </a>
        <ChurchDetailsProvider value={details}>
          <ConditionalLayout>{children}</ConditionalLayout>
        </ChurchDetailsProvider>
        <ServiceWorker />
      </body>
    </html>
  );
}
