// Suche im Songkatalog (siehe Glossar, ADR 0017). Der Katalog kommt aus Wikidata und liegt als Datei auf der Seite.
import type { Abruf } from "@/lib/spotify/abruf";

const DATEI = "/songkatalog.json";

export const GENRES = [
  "rock",
  "pop",
  "hiphop",
  "elektro",
  "metal",
  "schlager",
  "soul",
  "punk",
  "reggae",
  "country",
  "disco",
  "rnb",
] as const;
export type Genre = (typeof GENRES)[number];

export type KatalogSong = {
  // Kennung in Wikidata, z. B. Q44190.
  id: string;
  titel: string;
  interpreten: string[];
  jahr: number;
  genres: Genre[];
  // Genres, die bei einem der Interpreten mindestens die Hälfte seiner Genres ausmachen.
  interpretenGenres: Genre[];
  // Herkunft der Interpreten als Länderkürzel, z. B. DE.
  laender: string[];
  // Sprache des Textes, z. B. de. Fehlt bei vielen Songs.
  sprachen: string[];
  // Zahl der Wikipedia-Sprachen, in denen es den Song gibt.
  bekanntheit: number;
};

export type Suchfilter = {
  interpreten?: string[];
  genres?: Genre[];
  laender?: string[];
  sprachen?: string[];
  von?: number;
  bis?: number;
  titelwoerter_deutsch?: string[];
  titelwoerter_englisch?: string[];
};

// Ein leerer oder fehlender Filter schränkt nicht ein.
function trifft<T>(gesucht: readonly T[] | undefined, werte: readonly T[]) {
  return !gesucht?.length || gesucht.some((g) => werte.includes(g));
}

// "Déjà Vu!" wird zu " deja vu ". Mit den Leerzeichen am Rand trifft " rain " nur ganze Wörter.
export function vergleichstext(text: string): string {
  const woerter = text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    // "P!nk" und "Pink", "A$AP" und "ASAP".
    .replace(/(?<=\p{L})!(?=\p{L})/gu, "i")
    .replace(/(?<=\p{L})\$|\$(?=\p{L})/gu, "s")
    .match(/[\p{L}\p{N}]+/gu);
  return woerter ? ` ${woerter.join(" ")} ` : "";
}

// "AC/DC" und "ACDC", "The Beatles" und "Beatles", "Simon & Garfunkel" und "Simon and Garfunkel" sollen gleich sein.
const namensform = (name: string) =>
  vergleichstext(name.replace(/&/g, " and "))
    .replace(/^ (the|die) (?=.)/, " ")
    .replace(/ /g, "");

// „Grönemeyer“ meint Herbert Grönemeyer, „Drake“ aber nicht Nick Drake, wenn es Drake selbst gibt.
export function interpretenMitNamen(
  name: string,
  alle: Iterable<string>,
): string[] {
  const interpreten = [...alle];
  const form = namensform(name);
  const gleich = interpreten.filter((i) => namensform(i) === form);
  return gleich.length > 0
    ? gleich
    : interpreten.filter((i) =>
        vergleichstext(i).endsWith(vergleichstext(name) || "-"),
      );
}

export function songsSuchen(
  katalog: readonly KatalogSong[],
  filter: Suchfilter,
): KatalogSong[] {
  const { von = -Infinity, bis = Infinity } = filter;
  const titelwoerter = [
    ...(filter.titelwoerter_deutsch ?? []),
    ...(filter.titelwoerter_englisch ?? []),
  ]
    .map(vergleichstext)
    .filter((w) => w !== "");
  const alle = new Set(katalog.flatMap((s) => s.interpreten));
  const namen = new Set(
    (filter.interpreten ?? []).flatMap((name) =>
      interpretenMitNamen(name, alle),
    ),
  );
  // Viele Popsongs tragen auch Hip-Hop oder Rock als Genre. Wer ein Genre sucht, bekommt zuerst Songs, deren Interpret
  // dafür steht, und darin die ohne weitere Genres.
  const { genres } = filter;
  const rang = (s: KatalogSong) => {
    if (!genres?.length) return 0;
    const interpret = s.interpretenGenres.some((g) => genres.includes(g));
    const rein = s.genres.every((g) => genres.includes(g));
    return (interpret ? 2 : 0) + (rein ? 1 : 0);
  };
  return katalog
    .filter(
      (s) =>
        s.jahr >= von &&
        s.jahr <= bis &&
        (!filter.interpreten?.length ||
          s.interpreten.some((i) => namen.has(i))) &&
        trifft(filter.genres, s.genres) &&
        trifft(filter.laender, s.laender) &&
        trifft(filter.sprachen, s.sprachen) &&
        (titelwoerter.length === 0 ||
          titelwoerter.some((w) => vergleichstext(s.titel).includes(w))),
    )
    .sort((a, b) => rang(b) - rang(a) || b.bekanntheit - a.bekanntheit);
}

export async function katalogLaden(
  abruf: Abruf = fetch,
): Promise<KatalogSong[]> {
  const antwort = await abruf(DATEI);
  if (!antwort.ok) {
    throw new Error(
      "Der Songkatalog ließ sich nicht laden. Versuch es nochmal.",
    );
  }
  return (await antwort.json()) as KatalogSong[];
}
