// Welche lokale KI der DJ nutzt: Ollama auf seinem Rechner, das Modell wählt er selbst (ADR 0017).
import type { Abruf } from "@/lib/spotify/abruf";

const OLLAMA = "http://127.0.0.1:11434/api";
const GEMERKT = "musik-app:ki-modell";

export type KiStand =
  | { art: "bereit"; modelle: string[] }
  | { art: "modell-fehlt" }
  // Ollama ist aus, die Seite nicht freigegeben oder der Browser sperrt: Der Browser verrät nicht, was davon.
  | { art: "keine-verbindung" };

type Modell = { name: string; capabilities?: string[]; remote_host?: string };

// Ältere Ollama-Fassungen nennen die Fähigkeiten nicht in der Liste, nur je Modell.
async function faehigkeiten(
  model: string,
  abruf: Abruf,
  signal: AbortSignal,
): Promise<string[]> {
  const antwort = await abruf(`${OLLAMA}/show`, {
    method: "POST",
    body: JSON.stringify({ model }),
    signal,
  });
  if (!antwort.ok) return [];
  return ((await antwort.json()) as Modell).capabilities ?? [];
}

export async function kiPruefen(
  fristMs: number,
  abruf: Abruf = fetch,
): Promise<KiStand> {
  const signal = AbortSignal.timeout(fristMs);
  try {
    const antwort = await abruf(`${OLLAMA}/tags`, { signal });
    if (!antwort.ok) return { art: "keine-verbindung" };
    const { models } = (await antwort.json()) as { models: Modell[] };
    // Modelle mit remote_host rechnen in der Cloud, versprochen ist eine KI auf dem eigenen Rechner.
    const lokal = models.filter((m) => !m.remote_host);
    const koennen = await Promise.all(
      lokal.map((m) => m.capabilities ?? faehigkeiten(m.name, abruf, signal)),
    );
    // Der Agent sucht über ein Werkzeug, das kann nicht jedes Modell.
    const modelle = lokal
      .filter((_, i) => koennen[i].includes("tools"))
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
