import type { Metadata } from "next";
import { Jost, Newsreader, Onest } from "next/font/google";
import "./globals.css";

// Onest für den Text, Jost für Schilder (Code, Überschriften), Newsreader für Seitenbuchstaben und Tracknummern
// (docs/adr/0014-gestaltung-plattenseite.md). Alle drei sind variable Fonts, deshalb ohne einzelne Gewichte.
const onest = Onest({ variable: "--font-onest", subsets: ["latin"] });
const jost = Jost({ variable: "--font-jost", subsets: ["latin"] });
const newsreader = Newsreader({
  variable: "--font-newsreader",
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
      className={`${onest.variable} ${jost.variable} ${newsreader.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
