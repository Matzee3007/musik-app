import type { Metadata } from "next";
import { Barlow_Semi_Condensed, Hanken_Grotesk } from "next/font/google";
import "./globals.css";
import "./studio.css";

// Hanken Grotesk für den Text, Barlow Semi Condensed für große Zeilen (docs/adr/0019-gestaltung-spielshow.md).
const hanken = Hanken_Grotesk({
  variable: "--font-hanken",
  subsets: ["latin"],
});
const barlow = Barlow_Semi_Condensed({
  weight: "700",
  variable: "--font-barlow",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Musik-Bingo",
  description: "Musik-Bingo mit Freunden",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="de"
      className={`${hanken.variable} ${barlow.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
