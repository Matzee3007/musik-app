"use client";

import { useState } from "react";
import Knopf from "@/app/ui/knopf";
import { KATEGORIEN } from "@/lib/kategorien";
import { raumCodeLesen } from "@/lib/raum/code";
import type { Song } from "@/lib/song";

// Beispiel für die Liste der Kategorien. Die Lösungen kommen aus den Kategorien selbst, damit eine neue Kategorie
// hier ohne Umbau erscheint.
const BEISPIEL: Song = {
  id: "beispiel",
  titel: "Wonderwall",
  interpret: "Oasis",
  jahr: 1995,
};

// Ein nummerierter Abschnitt wie ein Track auf der Plattenseite: große Ziffer, Name, Satz, darunter die Aktion.
function Track({
  nummer,
  name,
  text,
  children,
}: {
  nummer: number;
  name: string;
  text: string;
  children: React.ReactNode;
}) {
  const id = `start-${nummer}`;
  return (
    <li className="border-t border-rand last:border-b last:border-b-linie">
      <section
        aria-labelledby={id}
        className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 pt-4 pb-6"
      >
        <span
          aria-hidden
          className="font-ziffer text-[68.8px] leading-[0.8] font-medium tabular-nums"
        >
          {nummer}
        </span>
        <div className="flex min-w-0 flex-col items-start gap-2">
          <h2
            id={id}
            className="font-schild text-[33.18px] leading-none font-semibold tracking-[-0.015em]"
          >
            {name}
          </h2>
          <p>{text}</p>
          {children}
        </div>
      </section>
    </li>
  );
}

// Startseite (docs/plaene/2026-12-21-redesign-plattenseite.md, Screen „Start“ in mock-final.html): links Titel und
// Kategorien, rechts drei Abschnitte Auflegen, Mitspielen, Ausprobieren. Der Raum entsteht erst nach Modus und Ort
// (ADR 0013), hier meldet sich der DJ an oder startet die Demo.
export default function Buehne({
  supabase,
  anmeldenAus,
  hinweis,
  onAnmelden,
  onDemo,
  onBeitreten,
}: {
  supabase: boolean;
  anmeldenAus: boolean;
  hinweis?: React.ReactNode;
  onAnmelden: () => void;
  onDemo: () => void;
  onBeitreten: (code: string) => void;
}) {
  const [codeEingabe, setCodeEingabe] = useState("");
  const code = supabase ? raumCodeLesen(codeEingabe) : null;

  return (
    <div className="flex w-full flex-col gap-10 p-4 text-left lg:px-16 lg:pt-10 lg:pb-16">
      <header className="flex min-h-10 items-center border-b border-linie pb-3">
        <span className="font-schild text-[23px] leading-none font-semibold tracking-[0.01em]">
          Musik-Bingo
        </span>
      </header>
      <div className="grid gap-10 lg:grid-cols-[7fr_5fr] lg:items-start lg:gap-x-16">
        <div className="flex flex-col gap-3 lg:col-start-1 lg:row-start-1">
          <h1 className="max-w-[13ch] font-schild text-[47.78px] leading-[1.02] font-semibold tracking-[-0.015em] text-balance lg:text-[82.56px]">
            Musik-Bingo aus deinen Playlists
          </h1>
          <p className="max-w-[44ch] text-[19.2px]">
            Das Rad wählt eine Kategorie, ein Song läuft, und wer richtig liegt,
            hakt ein Feld seiner Karte ab.
          </p>
        </div>
        <ol className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <Track
            nummer={1}
            name="Auflegen"
            text="Du bist DJ und meldest dich mit Spotify Premium an."
          >
            <Knopf disabled={anmeldenAus} onClick={onAnmelden}>
              Mit Spotify anmelden
            </Knopf>
            {hinweis}
          </Track>
          <Track
            nummer={2}
            name="Mitspielen"
            text="Ohne Konto, mit dem Code aus vier Buchstaben."
          >
            <label htmlFor="raum-code" className="font-semibold">
              Raum-Code vom DJ
            </label>
            {/* Kein maxLength: raumCodeLesen nimmt auch "EH MF" mit Leerzeichen. */}
            <div className="flex flex-wrap gap-2">
              <input
                id="raum-code"
                placeholder="ABCD"
                autoComplete="off"
                spellCheck={false}
                className="h-12 w-[7.2em] min-w-0 rounded-[4px] border border-rand bg-grund px-4 font-schild text-[23px] font-medium tracking-[0.16em] uppercase outline-akzent placeholder:text-gedaempft focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-40"
                value={codeEingabe}
                onChange={(e) => setCodeEingabe(e.target.value)}
                disabled={!supabase}
              />
              <Knopf
                art="neben"
                disabled={!code}
                onClick={() => onBeitreten(code!)}
              >
                Beitreten
              </Knopf>
            </div>
            {!supabase && (
              <p className="text-[13.33px] text-gedaempft">
                Supabase ist hier nicht eingerichtet, gespielt wird ohne Raum.
              </p>
            )}
          </Track>
          <Track
            nummer={3}
            name="Ausprobieren"
            text="Die Demo spielt Beispielsongs, ohne Spotify."
          >
            <Knopf art="neben" onClick={onDemo}>
              Demo starten
            </Knopf>
          </Track>
        </ol>
        <section className="lg:col-start-1 lg:row-start-2">
          <h2 className="mb-2 font-schild text-[23px] leading-[1.1] font-semibold">
            Fünf Kategorien, am Beispiel Wonderwall
          </h2>
          <ol>
            {KATEGORIEN.map((kategorie, i) => (
              <li
                key={kategorie.id}
                className="grid min-h-11 grid-cols-[2.6em_minmax(0,1fr)_auto] items-baseline gap-3 border-t border-linie py-2"
              >
                <span className="font-ziffer text-[19.2px] leading-[1.2] font-medium text-gedaempft tabular-nums">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span>{kategorie.name}</span>
                <span className="text-right whitespace-nowrap tabular-nums">
                  {kategorie.loesung(BEISPIEL)}
                </span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}
