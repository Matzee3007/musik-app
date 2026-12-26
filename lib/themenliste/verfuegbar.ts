// Themenlisten gibt es nur auf dem Rechner des DJs: Dort liegen der Songkatalog und das Modell (ADR 0017).
import type { Abruf } from "@/lib/spotify/abruf";
import type { KatalogSong } from "./katalog.ts";

const KATALOG = "/api/songkatalog";
const OLLAMA = "http://127.0.0.1:11434/api/tags";
const OLLAMA_TIMEOUT_MS = 2_000;
// Beim ersten Aufruf baut der Dev-Server die Route erst.
const KATALOG_TIMEOUT_MS = 30_000;

export async function themenlisteVerfuegbar(
  hostname: string,
  abruf: Abruf = fetch,
): Promise<boolean> {
  // Im Internet gar nicht erst fragen: Ollama lehnt ab, und Chrome fragte nach Zugriff auf das lokale Netz.
  if (hostname !== "127.0.0.1") return false;
  const da = async (url: string, method: string, ms: number) =>
    (await abruf(url, { method, signal: AbortSignal.timeout(ms) })).ok;
  try {
    const beide = await Promise.all([
      da(KATALOG, "HEAD", KATALOG_TIMEOUT_MS),
      da(OLLAMA, "GET", OLLAMA_TIMEOUT_MS),
    ]);
    return beide.every(Boolean);
  } catch {
    return false;
  }
}

export async function katalogLaden(
  abruf: Abruf = fetch,
): Promise<KatalogSong[]> {
  const antwort = await abruf(KATALOG);
  if (!antwort.ok) {
    throw new Error("Der Songkatalog fehlt. Lade ihn mit: npm run songkatalog");
  }
  return (await antwort.json()) as KatalogSong[];
}
