"use client";

import { useState } from "react";
import { HauptKnopf, Seite, TextKnopf } from "@/app/ui/aktionsspalte";
import { KATEGORIEN } from "@/lib/kategorien";
import { raumCodeLesen } from "@/lib/raum/code";

// Startseite (docs/plaene/2026-12-22-redesign-aktionsspalte.md, Screen „Start“): In der Spalte stehen beide Wege,
// oben der DJ, darunter die Mitspieler. Der Raum entsteht erst nach Modus und Ort (ADR 0013).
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
    <Seite
      spalte={
        <>
          <p className="text-lg font-bold">Du leitest das Spiel</p>
          <HauptKnopf disabled={anmeldenAus} onClick={onAnmelden}>
            Mit Spotify anmelden
          </HauptKnopf>
          <p className="-mt-2 flex flex-wrap items-center gap-x-1.5">
            Ohne Spotify: <TextKnopf onClick={onDemo}>Demo starten</TextKnopf>
          </p>
          {hinweis}
          <hr className="border-linie" />
          <p className="text-lg font-bold">Du spielst mit</p>
          <div>
            <label htmlFor="raum-code" className="mb-2 block font-bold">
              Raum-Code
            </label>
            {/* Kein maxLength: raumCodeLesen nimmt auch "EH MF" mit Leerzeichen. */}
            <input
              id="raum-code"
              placeholder="ABCD"
              autoComplete="off"
              spellCheck={false}
              className="h-[60px] w-full rounded-[10px] border-2 border-licht/80 bg-grund px-4 font-mono text-[26px] tracking-[10px] uppercase outline-fokus placeholder:text-gedaempft focus-visible:border-licht focus-visible:outline-3 focus-visible:outline-offset-3 disabled:opacity-40"
              value={codeEingabe}
              onChange={(e) => setCodeEingabe(e.target.value)}
              disabled={!supabase}
            />
            <p className="mt-2 text-[15px] text-gedaempft">
              {supabase
                ? "4 Buchstaben, stehen groß auf dem Laptop."
                : "Supabase ist hier nicht eingerichtet, gespielt wird ohne Raum."}
            </p>
          </div>
          <HauptKnopf disabled={!code} onClick={() => onBeitreten(code!)}>
            Beitreten
          </HauptKnopf>
        </>
      }
    >
      <div>
        <h2 className="font-schild text-[40px] leading-none tracking-[0.5px] uppercase md:text-[60px]">
          Hör hin. Rate. Hak ab.
        </h2>
        <p className="mt-2.5 max-w-[52ch] text-lg text-licht/80">
          Ein Rad wählt die Kategorie, ein Song läuft. Wer richtig liegt, hakt
          auf dem Handy ein Feld ab. Fünf in einer Reihe: Bingo.
        </p>
      </div>
      <ul
        aria-label="Kategorien"
        className="flex flex-wrap gap-x-[18px] gap-y-1.5 text-[15px] text-licht/85"
      >
        {KATEGORIEN.map((k) => (
          <li key={k.id} className="flex items-center gap-[7px]">
            <i
              aria-hidden
              className="inline-block size-3 rounded-[2px]"
              style={{ backgroundColor: k.farbe }}
            />
            {k.name}
          </li>
        ))}
      </ul>
    </Seite>
  );
}
