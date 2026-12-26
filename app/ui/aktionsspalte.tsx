"use client";

import { createContext, useContext, useId, useState } from "react";
import { createPortal } from "react-dom";

// Bausteine der Aktionsspalte (docs/adr/0015-gestaltung-aktionsspalte.md): Jeder Screen hat links die Spalte
// „Was jetzt?“ mit einem Satz, genau einem gefüllten Hauptknopf und den Nebenaktionen, rechts nur Inhalt. Am Handy
// steht die Spalte oben.

const FOKUS =
  "outline-fokus focus-visible:outline-3 focus-visible:outline-offset-3";

export function Seite({
  kontext,
  spalte,
  children,
}: {
  // Rechts in der Kopfzeile, z. B. „Raum KWQZ · Runde 7“.
  kontext?: React.ReactNode;
  spalte: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Rahmen kontext={kontext}>
      <Spalte>{spalte}</Spalte>
      <Inhalt>{children}</Inhalt>
    </Rahmen>
  );
}

// Kopfzeile und Raster. Die Screens liefern Spalte und Inhalt als Kinder, so kann start.tsx den Rahmen und den
// RaumKopf (hält die Verbindung zum Raum) beim Wechsel der Screens an derselben Stelle lassen.
export function Rahmen({
  kontext,
  children,
}: {
  kontext?: React.ReactNode;
  children: React.ReactNode;
}) {
  // Platz für eine Spalte, die tief im Inhalt entsteht (der Tisch im Spiel, siehe ImSpalte).
  const [ziel, setZiel] = useState<HTMLDivElement | null>(null);
  return (
    <div className="flex w-full flex-1 flex-col text-left">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-linie px-5 py-3.5 md:px-10 md:py-4">
        <h1 className="font-schild text-[22px] leading-none tracking-[0.5px] uppercase">
          Musik-Bingo
        </h1>
        {kontext && <p className="text-[15px] text-gedaempft">{kontext}</p>}
      </header>
      {/* Ab md malt der Rahmen den Grund der Spalte über die volle Höhe: Darunter steht im Raum der RaumKopf. */}
      <div className="grid flex-1 content-start md:grid-cols-[360px_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:content-stretch md:bg-[linear-gradient(to_right,var(--color-flaeche)_359px,var(--color-linie)_359px_360px,transparent_360px)]">
        <div
          ref={setZiel}
          className="empty:hidden md:col-start-1 md:row-start-1"
        />
        <SpalteZiel value={ziel}>{children}</SpalteZiel>
      </div>
    </div>
  );
}

const SpalteZiel = createContext<HTMLDivElement | null>(null);

// Eine Spalte aus einer Komponente, die selbst im Inhalt steht (der Tisch hat Zustand für Rad und Knöpfe). Im Rahmen
// erscheint sie über ein Portal an der Stelle der Spalte, ohne Rahmen (Tests, Handy) gleich an Ort und Stelle.
export function ImSpalte({ children }: { children: React.ReactNode }) {
  const ziel = useContext(SpalteZiel);
  const spalte = <Spalte>{children}</Spalte>;
  return ziel ? createPortal(spalte, ziel) : spalte;
}

// Die Spalte „Was jetzt?“: am Laptop links oben, am Handy oben.
export function Spalte({ children }: { children: React.ReactNode }) {
  return (
    <aside
      aria-label="Was jetzt?"
      className="grid min-w-0 content-start gap-4 border-b border-linie bg-flaeche px-5 py-[22px] md:col-start-1 md:row-start-1 md:border-b-0 md:bg-transparent md:px-7 md:py-8"
    >
      <h2 className="text-2xl leading-tight font-bold">Was jetzt?</h2>
      {children}
    </aside>
  );
}

export function Inhalt({ children }: { children: React.ReactNode }) {
  return (
    <main className="grid min-w-0 content-start gap-6 px-5 py-6 md:col-start-2 md:row-span-2 md:row-start-1 md:px-10 md:py-9">
      {children}
    </main>
  );
}

// Große Frage oben im Inhalt, z. B. „Wähle einen Modus“.
export function Frage({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="font-schild text-[40px] leading-none tracking-[0.5px] uppercase md:text-[60px]">
      {children}
    </h2>
  );
}

// Zwei Auswahlkarten nebeneinander, am Handy untereinander.
export function Auswahlen({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-3.5 lg:grid-cols-2">{children}</div>;
}

// Der eine gefüllte Knopf je Screen. Die Klasse haupt-knopf ist das Prüfmerkmal der Tests.
export function HauptKnopf({
  onClick,
  disabled,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`haupt-knopf flex min-h-16 w-full items-center justify-between gap-4 rounded-xl bg-akzent px-6 text-left text-xl font-bold text-grund transition-colors hover:enabled:bg-akzent/85 disabled:opacity-40 ${FOKUS}`}
    >
      {children}
      <span aria-hidden className="text-[26px] leading-none">
        →
      </span>
    </button>
  );
}

// Nebenaktion als Rahmenknopf, in der Spalte über die volle Breite.
export function NebenKnopf({
  onClick,
  disabled,
  ausgeklappt,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  // Für Knöpfe, die etwas auf- und zuklappen.
  ausgeklappt?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-expanded={ausgeklappt}
      onClick={onClick}
      className={`inline-flex min-h-[52px] w-full items-center justify-start gap-2 rounded-xl border-2 border-rand px-5 text-[17px] font-semibold text-licht transition-colors hover:enabled:border-licht hover:enabled:bg-ebene disabled:opacity-40 ${FOKUS}`}
    >
      {children}
    </button>
  );
}

// Nebenweg als unterstrichener Text, z. B. „Demo starten“ oder „← Zurück“.
export function TextKnopf({
  onClick,
  children,
}: {
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex min-h-11 items-center self-start justify-self-start text-base font-medium underline decoration-1 underline-offset-4 hover:decoration-[3px] ${FOKUS}`}
    >
      {children}
    </button>
  );
}

// Ein Satz Anleitung in der Spalte.
export function Satz({ children }: { children: React.ReactNode }) {
  return <p className="text-lg leading-snug text-licht/90">{children}</p>;
}

// Textfeld in der Spalte. Enter wirkt wie der Knopf darunter.
export function Eingabe({
  label,
  wert,
  platzhalter,
  onAendern,
  onEnter,
}: {
  label: string;
  wert: string;
  platzhalter?: string;
  onAendern: (wert: string) => void;
  onEnter: () => void;
}) {
  const id = useId();
  return (
    <div className="grid gap-2">
      <label htmlFor={id} className="font-bold">
        {label}
      </label>
      <input
        id={id}
        value={wert}
        placeholder={platzhalter}
        maxLength={80}
        autoComplete="off"
        className="h-[60px] w-full rounded-[10px] border-2 border-licht/80 bg-grund px-4 text-lg outline-fokus placeholder:text-gedaempft focus-visible:border-licht focus-visible:outline-3 focus-visible:outline-offset-3"
        onChange={(e) => onAendern(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && onEnter()}
      />
    </div>
  );
}

// Auswahlkarte: Die ganze Karte ist ein Knopf mit sichtbarem „Auswählen“, gewählt mit dickem weißem Rand.
export function Auswahl({
  titel,
  text,
  gewaehlt,
  onClick,
}: {
  titel: string;
  text: string;
  gewaehlt: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={gewaehlt}
      onClick={onClick}
      className={`grid min-h-[150px] content-start gap-2 rounded-2xl text-left transition-colors ${
        gewaehlt
          ? "border-[3px] border-akzent bg-ebene p-[21px]"
          : "border-2 border-rand/70 bg-flaeche p-[22px] hover:border-licht/80 hover:bg-ebene"
      } ${FOKUS}`}
    >
      <span className="text-[26px] leading-tight font-bold">{titel}</span>
      <span className="max-w-[42ch] text-licht/80">{text}</span>
      <span
        className={`mt-2 inline-flex min-h-11 items-center justify-self-start rounded-[10px] border-2 px-[18px] font-bold ${
          gewaehlt ? "border-akzent bg-akzent text-grund" : "border-rand"
        }`}
      >
        {gewaehlt ? "✓ Ausgewählt" : "Auswählen"}
      </span>
    </button>
  );
}
