import { useId } from "react";
import Meldung from "@/app/ui/meldung";
import Spielkarte from "@/app/ui/spielkarte";
import Spielstand, { type SpielerZeile } from "@/app/ui/spielstand";
import type { BuzzerStand } from "@/lib/buzzer";
import { NOTIZ_LAENGE } from "@/lib/raum/notizen";

// In der Runde eines Bingos dürfen die anderen noch abhaken und auch gewinnen.
export const AUCH_RICHTIG = "Lagst du auch richtig? Tippe ein Feld.";

// Was der Spieler nach der Auflösung mit seiner Karte tun kann. Mit Buzzer hakt nur der Gewinner ab (ADR 0011).
export function kartenSatz({
  abgehakt,
  buzzer,
  ich,
}: {
  // In dieser Runde ist schon ein Feld abgehakt.
  abgehakt: boolean;
  buzzer: BuzzerStand | null | undefined;
  ich?: string;
}): string {
  if (abgehakt) return "Nochmal tippen nimmt es zurück.";
  if (!buzzer || buzzer.gewinner === ich)
    return "Lagst du richtig? Tippe ein Feld.";
  return buzzer.gewinner
    ? `${buzzer.gewinner} darf ein Feld abhaken.`
    : "Niemand lag richtig.";
}

// Die rechte Spalte, wenn hier jemand mitspielt: der DJ am Tisch und online jeder Spieler.
export default function EigeneKarte({
  spielstand,
  satz,
  notiz,
  ...karte
}: {
  // Nur online: wer wie viele Felder hat, über der Karte.
  spielstand?: { spieler: readonly SpielerZeile[]; ich: string };
  satz: string;
  // Fehlt im Buzzer-Modus und ohne Raum.
  notiz?: {
    text: string;
    gesperrt: boolean;
    fehler: string | null;
    onText: (text: string) => void;
  };
} & Parameters<typeof Spielkarte>[0]) {
  const id = useId();
  return (
    <aside className="eigene">
      {spielstand && <Spielstand zeile {...spielstand} />}
      <h2 aria-live="polite">{satz}</h2>
      <Spielkarte {...karte} />
      {notiz && (
        <>
          <div className="notizfeld">
            <label htmlFor={id}>Notiz</label>
            <input
              id={id}
              autoComplete="off"
              maxLength={NOTIZ_LAENGE}
              readOnly={notiz.gesperrt}
              value={notiz.text}
              onChange={(e) => notiz.onText(e.target.value)}
            />
          </div>
          {notiz.fehler && (
            <Meldung>Notiz nicht gesendet: {notiz.fehler}</Meldung>
          )}
        </>
      )}
    </aside>
  );
}
