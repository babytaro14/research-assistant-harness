import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

// Same families as trystudio.ai (Geist Sans + Geist Mono). CSS variable names are kept for existing components.
const space = Geist({ variable: "--font-space", subsets: ["latin"], weight: ["400", "500", "600"] });
const jb = Geist_Mono({ variable: "--font-jetbrains", subsets: ["latin"], weight: ["400", "500"] });

export const metadata: Metadata = {
  title: "Refero",
  description: "Research questions answered with claims you can check against their source quotes.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${space.variable} ${jb.variable} h-full`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
