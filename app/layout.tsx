import type { Metadata } from "next";
import Script from "next/script";
import { Cormorant_Garamond, Montserrat } from "next/font/google";
import "./globals.css";

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  style: ["normal", "italic"],
});

const montserrat = Montserrat({
  variable: "--font-montserrat",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "RII AMOR | Haute Animalier & Curated Resort Collections",
  description:
    "Explore the Rii Amor Collection — statement animalier prints, lace-up two-piece sets, swimwear, and sculpted silhouettes.",
  icons: {
    icon: [
      { url: "/images/logo-transparent.png", sizes: "any" },
      { url: "/images/logo-transparent.png", type: "image/png" },
    ],
    apple: "/images/logo-transparent.png",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${cormorant.variable} ${montserrat.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans bg-[#F4EFEA] text-[#1E1B18] selection:bg-[#C9A87C]/30 selection:text-[#1E1B18]">
        <Script
          src="https://js.paystack.co/v1/inline.js"
          strategy="beforeInteractive"
        />
        {children}
      </body>
    </html>
  );
}
