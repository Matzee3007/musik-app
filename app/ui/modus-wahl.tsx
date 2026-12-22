"use client";

import { useState } from "react";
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
