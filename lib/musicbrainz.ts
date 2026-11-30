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

// ISRC: Land (2 Buchstaben), Kennung (3 Zeichen), Jahr und Nummer (7 Ziffern).
export const ISRC = /^[A-Z]{2}[A-Z0-9]{3}\d{7}$/;

export function pause(ms: number): Promise<void> {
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
  const aufnahmen = await suchen(isrcs, abruf, warten);
  return Object.fromEntries(
    isrcs.map((isrc) => [
      isrc,
      jahrAusMusicBrainz({
        recordings: aufnahmen.filter((a) => a.isrcs?.includes(isrc)),
      }),
    ]),
  );
}

// Eine Seite mit höchstens 100 Aufnahmen. Sind es mehr, die Gruppe halbieren statt zu blättern: Die Suche sortiert
// nach Relevanz, beim Blättern können Aufnahmen zwischen zwei Seiten verrutschen und ein Jahr verfälschen.
async function suchen(
  isrcs: readonly string[],
  abruf: Abruf,
  warten: (ms: number) => Promise<void>,
): Promise<Aufnahmen["recordings"]> {
  const query = encodeURIComponent(isrcs.map((i) => `isrc:${i}`).join(" OR "));
  const antwort = await abruf(
    `https://musicbrainz.org/ws/2/recording?query=${query}&limit=100&fmt=json`,
    { headers: { "User-Agent": USER_AGENT, Accept: "application/json" } },
  );
  if (antwort.status === 503) throw new MusicBrainzBeschaeftigt();
  if (!antwort.ok) {
    throw new Error(`MusicBrainz antwortet mit ${antwort.status}`);
  }
  const seite = (await antwort.json()) as Partial<
    Aufnahmen & { count: number }
  >;
  if (typeof seite.count !== "number" || !Array.isArray(seite.recordings)) {
    throw new Error("MusicBrainz: unerwartete Antwort");
  }
  // Ein einzelner ISRC mit über 100 Aufnahmen kommt praktisch nicht vor, dann gelten die ersten 100.
  if (seite.count <= seite.recordings.length || isrcs.length === 1) {
    return seite.recordings;
  }
  const mitte = Math.ceil(isrcs.length / 2);
  await warten(PAUSE_MS);
  const vorne = await suchen(isrcs.slice(0, mitte), abruf, warten);
  await warten(PAUSE_MS);
  return [...vorne, ...(await suchen(isrcs.slice(mitte), abruf, warten))];
}
