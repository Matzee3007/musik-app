"use client";

import { useEffect, useState } from "react";
import Fortschritt from "@/app/ui/fortschritt";

function zeit(sekunden: number): string {
  return `${Math.floor(sekunden / 60)}:${String(sekunden % 60).padStart(2, "0")}`;
}

// Was der Song gerade macht, mit Ausschnitt auch wie weit er ist („0:14 von 0:30“). Jeder Start braucht einen neuen
// key, dann zählt die Zeit von vorn.
export default function Musikspur({
  laeuft,
  dauerMs,
  vergangenMs,
}: {
  laeuft: boolean;
  // null: Der Song läuft ohne festes Ende, dann gibt es nichts zu zählen.
  dauerMs: number | null;
  // Im Buzzer-Modus zählt das Spiel selbst.
  vergangenMs?: number;
}) {
  const [gezaehlt, setGezaehlt] = useState(0);
  const zaehlen = laeuft && dauerMs !== null && vergangenMs === undefined;
  useEffect(() => {
    if (!zaehlen) return;
    const beginn = Date.now();
    const weiter = () => setGezaehlt(Date.now() - beginn);
    const timer = setInterval(weiter, 1_000);
    return () => {
      clearInterval(timer);
      weiter();
    };
  }, [zaehlen]);

  const ms = Math.min(vergangenMs ?? gezaehlt, dauerMs ?? 0);
  const text = laeuft
    ? "Song läuft"
    : dauerMs !== null && ms >= dauerMs
      ? "Song beendet"
      : "Song angehalten";
  if (dauerMs === null) {
    return (
      <div className="lied">
        <p>
          <span>{text}</span>
        </p>
      </div>
    );
  }
  const fertig = Math.floor(ms / 1000);
  const gesamt = Math.round(dauerMs / 1000);
  return (
    <Fortschritt
      text={text}
      wert={`${zeit(fertig)} von ${zeit(gesamt)}`}
      stand={{ fertig, gesamt }}
    />
  );
}
