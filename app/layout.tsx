import type { Metadata } from "next";
import {
  Anton,
  Barlow_Semi_Condensed,
  Hanken_Grotesk,
  Space_Mono,
} from "next/font/google";
import "./globals.css";
import "./studio.css";

// Hanken Grotesk für den Text, Barlow Semi Condensed für große Zeilen (docs/adr/0019-gestaltung-spielshow.md). Anton und
// Space Mono gehören zur alten Gestaltung und entfallen mit den letzten alten Ansichten.
const hanken = Hanken_Grotesk({
  variable: "--font-hanken",
  subsets: ["latin"],
});
const barlow = Barlow_Semi_Condensed({
  weight: "700",
  variable: "--font-barlow",
  subsets: ["latin"],
});
const anton = Anton({
  weight: "400",
  variable: "--font-anton",
  subsets: ["latin"],
});
const spaceMono = Space_Mono({
  weight: ["400", "700"],
  variable: "--font-space-mono",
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
      className={`${hanken.variable} ${barlow.variable} ${anton.variable} ${spaceMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
