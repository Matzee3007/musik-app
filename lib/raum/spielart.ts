import type { SpielModus } from "@/lib/spiel";

// Was der DJ auf der Startseite wählt (ADR 0019). Die Anmeldung bei Spotify verlässt die Seite, deshalb liegt die Wahl
// im sessionStorage. Das Eröffnen ist getrennt vorgemerkt: Bricht der DJ die Anmeldung ab, bleibt nur die Wahl.
const SPIELART = "musik-app:spielart";
const EROEFFNEN = "musik-app:eroeffnen";

export type Spielart = { modus: SpielModus; online: boolean };

export const STANDARD_SPIELART: Spielart = { modus: "normal", online: false };

function istSpielart(wert: unknown): wert is Spielart {
  const s = wert as Spielart | null;
  return (
    (s?.modus === "normal" || s?.modus === "buzzer") &&
    typeof s.online === "boolean"
  );
}

export function spielartLaden(): Spielart {
  try {
    const wert: unknown = JSON.parse(
      sessionStorage.getItem(SPIELART) ?? "null",
    );
    return istSpielart(wert) ? wert : STANDARD_SPIELART;
  } catch {
    return STANDARD_SPIELART;
  }
}

export function spielartSpeichern(spielart: Spielart): void {
  sessionStorage.setItem(SPIELART, JSON.stringify(spielart));
}

export function eroeffnenVormerken(): void {
  sessionStorage.setItem(EROEFFNEN, "ja");
}

// true genau einmal nach dem Vormerken.
export function eroeffnenAbholen(): boolean {
  const vorgemerkt = sessionStorage.getItem(EROEFFNEN) !== null;
  sessionStorage.removeItem(EROEFFNEN);
  return vorgemerkt;
}
