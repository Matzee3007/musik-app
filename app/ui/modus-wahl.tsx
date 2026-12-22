"use client";

import { useState } from "react";
import { LINK } from "@/app/ui/knopf";
import {
  Auswahl,
  Auswahlen,
  Frage,
  HauptKnopf,
  Inhalt,
  Satz,
  Spalte,
  TextKnopf,
} from "@/app/ui/aktionsspalte";
import type { SpielModus } from "@/lib/spiel";

// Ein Modus gilt für alle Spiele, bis der DJ ihn auf der Playlist-Seite ändert (ADR 0012).
const MODI: { modus: SpielModus; name: string; text: string }[] = [
  {
    modus: "normal",
    name: "Klassisch",
    text: "Alle raten gleichzeitig. Wer richtig liegt, hakt auf dem Handy selbst ab.",
  },
  {
    modus: "buzzer",
    name: "Buzzer",
    text: "Wer zuerst buzzert, sagt die Antwort ins Mikrofon. 30 Sekunden je Song.",
  },
];

export const MODUS_NAME: Record<SpielModus, string> = {
  normal: "Klassisch",
  buzzer: "Buzzer",
};

export const SEITE: Record<SpielModus, string> = {
  normal: "Seite A, Klassisch",
  buzzer: "Seite B, Buzzer",
};

// Zeile „Modus · Seite B, Buzzer · ändern“ auf den Seiten nach der Modus-Wahl.
export function ModusZeile({
  modus,
  onAendern,
}: {
  modus: SpielModus;
  onAendern?: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
      <span className="text-[13.33px] text-gedaempft">Modus</span>
      <b className="font-semibold">{SEITE[modus]}</b>
      {onAendern && (
        <button
          type="button"
          aria-label="Modus ändern"
          className={LINK}
          onClick={onAendern}
        >
          ändern
        </button>
      )}
    </div>
  );
}

// Spalte und Inhalt für den Rahmen aus start.tsx (Plan 2026-12-22-redesign-aktionsspalte, Screen „Modus“): Eine
// Karte wählt, erst „Weiter“ übernimmt den Modus.
export default function ModusWahl({
  zurueck,
  onWaehlen,
  onZurueck,
}: {
  // Text des Links unter „Weiter“, z. B. „Abmelden“ oder „Demo beenden“.
  zurueck: string;
  onWaehlen: (modus: SpielModus) => void;
  onZurueck: () => void;
}) {
  const [gewaehlt, setGewaehlt] = useState<SpielModus | null>(null);
  return (
    <>
      <Spalte>
        <Satz>Wähle rechts einen Modus. Dann geht es weiter.</Satz>
        <HauptKnopf
          disabled={!gewaehlt}
          onClick={() => gewaehlt && onWaehlen(gewaehlt)}
        >
          Weiter
        </HauptKnopf>
        <TextKnopf onClick={onZurueck}>← {zurueck}</TextKnopf>
      </Spalte>
      <Inhalt>
        <Frage>Wähle einen Modus</Frage>
        <Auswahlen>
          {MODI.map((m) => (
            <Auswahl
              key={m.modus}
              titel={m.name}
              text={m.text}
              gewaehlt={gewaehlt === m.modus}
              onClick={() => setGewaehlt(m.modus)}
            />
          ))}
        </Auswahlen>
      </Inhalt>
    </>
  );
}
