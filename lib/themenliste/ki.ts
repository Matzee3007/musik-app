// Welche lokale KI der DJ nutzt: Ollama auf seinem Rechner, das Modell wählt er selbst (ADR 0017).
import type { Abruf } from "@/lib/spotify/abruf";

const MODELLE = "http://127.0.0.1:11434/api/tags";
const GEMERKT = "musik-app:ki-modell";

export type KiStand =
  | { art: "bereit"; modelle: string[] }
  | { art: "modell-fehlt" }
  // Ollama ist aus, die Seite nicht freigegeben oder der Browser sperrt: Der Browser verrät nicht, was davon.
  | { art: "keine-verbindung" };

export async function kiPruefen(
  fristMs: number,
  abruf: Abruf = fetch,
): Promise<KiStand> {
  try {
    const antwort = await abruf(MODELLE, {
      signal: AbortSignal.timeout(fristMs),
    });
    if (!antwort.ok) return { art: "keine-verbindung" };
    const { models } = (await antwort.json()) as {
      models: { name: string; capabilities?: string[] }[];
    };
    // Der Agent sucht über ein Werkzeug, das kann nicht jedes Modell.
    const modelle = models
      .filter((m) => m.capabilities?.includes("tools"))
      .map((m) => m.name);
    return modelle.length > 0
      ? { art: "bereit", modelle }
      : { art: "modell-fehlt" };
  } catch {
    return { art: "keine-verbindung" };
  }
}

export function modellGemerkt(): string | null {
  return localStorage.getItem(GEMERKT);
}

export function modellMerken(name: string): void {
  localStorage.setItem(GEMERKT, name);
}

// Das gemerkte Modell, wenn es noch da ist, sonst das erste.
export function modellWaehlen(modelle: readonly string[]): string {
  const gemerkt = modellGemerkt();
  return gemerkt && modelle.includes(gemerkt) ? gemerkt : modelle[0];
}
