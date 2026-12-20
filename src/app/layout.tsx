import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, DM_Sans, Noto_Naskh_Arabic, Vazirmatn } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const serif = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-serif",
  display: "swap",
});

const sans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const persian = Vazirmatn({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-persian",
  display: "swap",
});

const calligraphy = Noto_Naskh_Arabic({
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-calligraphy",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Qrypt · فال حافظ با آنتروپی کوانتومی",
  description: "انتخاب یکنواخت شمارهٔ غزلی از دیوان حافظ با خروجی آنتروپی کوانتومی Qrypt.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#07191c",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fa" dir="rtl" className={serif.variable + " " + sans.variable + " " + persian.variable + " " + calligraphy.variable}>
      <body>{children}</body>
    </html>
  );
}
