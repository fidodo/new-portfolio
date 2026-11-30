import "./globals.css";
import ChatWidget from "./components/ChatWidget";
import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import HydrationWrapper from "./components/HydrationWrapper";
import { Analytics } from "@vercel/analytics/next";

const inter = Inter({ subsets: ["latin"], variable: "--font-body" });
const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-display",
});

const SITE_URL = "https://ogunfidodoayokunle.vercel.app/";
const SITE_TITLE = "Ayokunle Ogunfidodo - Portfolio";
const SITE_DESCRIPTION =
  "Full-stack developer with 5+ years shipping production React, Next.js, and Node.js platforms, expanding into AI engineering.";

export const metadata: Metadata = {
  title: SITE_TITLE,
  metadataBase: new URL(SITE_URL),
  description: SITE_DESCRIPTION,
  alternates: { canonical: SITE_URL },
  openGraph: {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: SITE_URL,
    siteName: SITE_TITLE,
    images: [{ url: "/opengraph-image" }],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: ["/opengraph-image"],
  },
};

const personJsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: "Ayokunle Ogunfidodo",
  jobTitle: "Full-Stack Developer",
  url: SITE_URL,
  email: "mailto:ayokunleogunfidodo@gmail.com",
  sameAs: [
    "https://github.com/Fidodo",
    "https://www.linkedin.com/in/ayokunle-ogunfidodo/",
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="scroll-smooth" suppressHydrationWarning>
      <head>
        <script
          // Applies the saved/system theme before paint so there's no
          // light-then-dark flash (the --dark class also drives the CSS
          // variable tokens in globals.css, not just `dark:` utilities).
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('theme');var d=t?t==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.classList.toggle('dark',d);}catch(e){}})();`,
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }}
        />
      </head>
      <body
        className={`${inter.variable} ${spaceGrotesk.variable} ${inter.className} antialiased`}
      >
        {" "}
        <HydrationWrapper>{children} </HydrationWrapper>
        <ChatWidget />
        <Analytics />
      </body>
    </html>
  );
}
