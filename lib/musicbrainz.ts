// Erscheinungsjahr aus MusicBrainz über den ISRC eines Songs (Architekturprinzip 4).
import type { Abruf } from "@/lib/spotify/abruf";

// MusicBrainz verlangt "Name/Version ( Kontakt )". Keine persönlichen Daten ohne Rückfrage beim Entwickler.
export const USER_AGENT =
  "musik-app/0.1 ( https://github.com/Matzee3007/musik-app )";

// MusicBrainz antwortet mit 503, wenn es zu viele Anfragen bekommt. Dann später erneut fragen.
export class MusicBrainzBeschaeftigt extends Error {
  constructor() {
    super("MusicBrainz ist gerade überlastet.");
    this.name = "MusicBrainzBeschaeftigt";
  }
}

// Aufnahmen aus der Suche /ws/2/recording, nur die Felder, die wir brauchen.
export type Aufnahmen = {
  recordings: { "first-release-date"?: string; isrcs?: string[] }[];
};

// Mehrere Aufnahmen zu einem ISRC kommen vor, dann gilt die früheste. Daten haben die Form
// "1975", "1975-11" oder "1975-11-21", manchmal fehlen sie oder sind leer.
export function jahrAusMusicBrainz(antwort: Aufnahmen): number | null {
  const jahre = antwort.recordings
    .map((r) => r["first-release-date"])
    .filter((datum): datum is string => !!datum)
    .map((datum) => Number(datum.slice(0, 4)));
  return jahre.length > 0 ? Math.min(...jahre) : null;
}

// So viele ISRCs fragt eine Suche höchstens ab. Mit 25 bleiben es fast immer unter 100 Aufnahmen, also eine Seite.
export const ISRCS_JE_ANFRAGE = 25;
// MusicBrainz erlaubt 1 Anfrage pro Sekunde, etwas Abstand schadet nicht.
export const PAUSE_MS = 1100;

function pause(ms: number): Promise<void> {
  return new Promise((fertig) => setTimeout(fertig, ms));
}

// Eine Suche für viele ISRCs statt einer Anfrage je Song: bei 400 Songs 16 statt 400 Anfragen.
// Gemessen 2026-11-30: dieselben Jahre wie /ws/2/isrc/<isrc> bei 89 von 89 ISRCs.
// Unbekannte ISRCs ergeben null, der Song gilt dann als "nicht gefunden".
export async function erscheinungsjahreLaden(
  isrcs: readonly string[],
  abruf: Abruf = fetch,
  warten: (ms: number) => Promise<void> = pause,
): Promise<Record<string, number | null>> {
  const query = encodeURIComponent(isrcs.map((i) => `isrc:${i}`).join(" OR "));
  const aufnahmen: Aufnahmen["recordings"] = [];
  // Höchstens 100 Aufnahmen je Seite, "count" sagt, wie viele es insgesamt sind.
  for (let offset = 0; ; offset += 100) {
    if (offset > 0) await warten(PAUSE_MS);
    const antwort = await abruf(
      `https://musicbrainz.org/ws/2/recording?query=${query}&limit=100&offset=${offset}&fmt=json`,
      { headers: { "User-Agent": USER_AGENT, Accept: "application/json" } },
    );
    if (antwort.status === 503) throw new MusicBrainzBeschaeftigt();
    if (!antwort.ok) {
      throw new Error(`MusicBrainz antwortet mit ${antwort.status}`);
    }
    const seite = (await antwort.json()) as Aufnahmen & { count: number };
    aufnahmen.push(...seite.recordings);
    if (offset + 100 >= seite.count) break;
  }
  return Object.fromEntries(
    isrcs.map((isrc) => [
      isrc,
      jahrAusMusicBrainz({
        recordings: aufnahmen.filter((a) => a.isrcs?.includes(isrc)),
      }),
    ]),
  );
}
