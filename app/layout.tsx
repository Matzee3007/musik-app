import type { Metadata } from "next";
import { Anton, DM_Sans, Space_Mono } from "next/font/google";
import "./globals.css";

// DM Sans für den Text, Anton für große Anzeigen (Code, Kategorie, Überschriften), Space Mono für Zeitstempel und
// Codes (docs/adr/0015-gestaltung-aktionsspalte.md). DM Sans ist variabel, Anton und Space Mono brauchen Gewichte.
const dmSans = DM_Sans({ variable: "--font-dm-sans", subsets: ["latin"] });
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
      className={`${dmSans.variable} ${anton.variable} ${spaceMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
