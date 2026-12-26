// Lädt den Songkatalog (siehe Glossar, ADR 0017) aus Wikidata, der freien Datenbank hinter Wikipedia. Die Daten stehen
// unter CC0. Viele kleine Abfragen statt weniger großer: Wikidata bricht nach 60 Sekunden ab.
import type { Abruf } from "@/lib/spotify/abruf";
import type { Genre, KatalogSong } from "./katalog.ts";

const ADRESSE = "https://query.wikidata.org/sparql";
const TIMEOUT_MS = 45_000;
const JE_PAKET = 500;
const PAUSE_MS = 500;
const VERSUCHE = 4;
// Nach dem ersten Fehler 10 Sekunden warten, dann 20, dann 30.
const WARTEN_MS = 10_000;

// Lied, Single, musikalisches Werk oder Komposition, Lied einer Veröffentlichung.
const SONG_TYPEN = ["Q7366", "Q134556", "Q105543609", "Q55850593"];
const DEUTSCH = "Q188";
// Ab so vielen Wikipedia-Sprachen gilt ein Song als bekannt. Deutschsprachige kommen immer in den Katalog.
const BEKANNT_AB = 3;

const GENRE_IDS: Record<Genre, string> = {
  rock: "Q11399",
  pop: "Q37073",
  hiphop: "Q11401",
  elektro: "Q9778",
  metal: "Q38848",
  schlager: "Q200092",
  soul: "Q131272",
  punk: "Q3071",
  reggae: "Q9794",
  country: "Q83440",
  disco: "Q58339",
  rnb: "Q45981",
};

type Wert = { value: string; "xml:lang"?: string };
type Zeile = Partial<Record<string, Wert>>;

// "http://www.wikidata.org/entity/Q1" wird zu "Q1".
const kennung = (wert: Wert) => wert.value.split("/").pop()!;

function gruppieren(zeilen: Zeile[]): Map<string, Zeile[]> {
  return Map.groupBy(zeilen, (z) => kennung(z.song!));
}

// Englisch, sonst sprachübergreifend ("mul"), sonst Deutsch.
function bezeichnung(werte: Wert[]): string {
  const rang = (w: Wert) => ["en", "mul", "de"].indexOf(w["xml:lang"] ?? "");
  return werte.toSorted((a, b) => rang(a) - rang(b))[0].value;
}

export async function katalogLaden(
  p: {
    abruf?: Abruf;
    warten?: (ms: number) => Promise<void>;
    onFortschritt?: (fertig: number, gesamt: number) => void;
  } = {},
): Promise<KatalogSong[]> {
  const {
    abruf = fetch,
    warten = (ms) => new Promise((fertig) => setTimeout(fertig, ms)),
    onFortschritt = () => {},
  } = p;

  async function abfragen(sparql: string): Promise<Zeile[]> {
    for (let versuch = 1; ; versuch++) {
      let grund: string;
      try {
        const antwort = await abruf(ADRESSE, {
          method: "POST",
          headers: {
            "User-Agent": "musik-bingo/0.1",
            Accept: "application/sparql-results+json",
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: new URLSearchParams({ query: sparql }).toString(),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        if (antwort.ok) {
          const daten = (await antwort.json()) as {
            results: { bindings: Zeile[] };
          };
          return daten.results.bindings;
        }
        grund = `${antwort.status}`;
      } catch (fehler) {
        // Keine Verbindung, Zeitlimit oder mitten in der Antwort abgeschnitten.
        grund = fehler instanceof Error ? fehler.message : String(fehler);
      }
      if (versuch === VERSUCHE) {
        throw new Error(
          `Wikidata antwortet nicht (${grund}). Versuche es später erneut.`,
        );
      }
      await warten(versuch * WARTEN_MS);
    }
  }

  // Ein Song nennt oft nur ein Untergenre, z. B. Glam Rock statt Rock.
  const genresVon = new Map<string, Genre[]>();
  for (const [genre, id] of Object.entries(GENRE_IDS) as [Genre, string][]) {
    for (const z of await abfragen(
      `SELECT ?genre WHERE { ?genre wdt:P279* wd:${id} }`,
    )) {
      const unter = kennung(z.genre!);
      genresVon.set(unter, [...(genresVon.get(unter) ?? []), genre]);
    }
  }

  const bekanntheit = new Map<string, number>();
  const merken = (zeilen: Zeile[]) =>
    zeilen.forEach((z) =>
      bekanntheit.set(kennung(z.song!), Number(z.bekanntheit!.value)),
    );
  for (const typ of SONG_TYPEN) {
    merken(
      await abfragen(
        `SELECT ?song ?bekanntheit WHERE { hint:Query hint:optimizer "None". ?song wdt:P31 wd:${typ}. ` +
          `?song wikibase:sitelinks ?bekanntheit. FILTER(?bekanntheit >= ${BEKANNT_AB}) }`,
      ),
    );
  }
  merken(
    await abfragen(
      `SELECT DISTINCT ?song ?bekanntheit WHERE { VALUES ?typ { ${SONG_TYPEN.map((t) => `wd:${t}`).join(" ")} } ` +
        `?song wdt:P407 wd:${DEUTSCH}; wdt:P31 ?typ; wikibase:sitelinks ?bekanntheit. }`,
    ),
  );

  const kuerzel = async (name: "land" | "sprache", eigenschaft: string) =>
    new Map(
      (
        await abfragen(
          `SELECT ?${name} ?kuerzel WHERE { ?${name} wdt:${eigenschaft} ?kuerzel }`,
        )
      ).map((z) => [kennung(z[name]!), z.kuerzel!.value]),
    );
  const landKuerzel = await kuerzel("land", "P297");
  const spracheKuerzel = await kuerzel("sprache", "P218");

  // Bei vielen Songs stehen auch Interpreten von Coverversionen. Ein Land zählt deshalb nur, wenn mindestens die Hälfte
  // der Interpreten von dort kommt.
  function haeufigeLaender(zeilen: Zeile[], interpreten: number): string[] {
    const jeLand = new Map<string, Set<string>>();
    for (const z of zeilen) {
      const land = landKuerzel.get(kennung(z.land!));
      if (!land) continue;
      jeLand.set(
        land,
        (jeLand.get(land) ?? new Set()).add(kennung(z.interpret!)),
      );
    }
    return [...jeLand]
      .filter(([, von]) => von.size * 2 >= interpreten)
      .map(([land]) => land);
  }

  // Ein Interpret steht für ein Genre, wenn mindestens die Hälfte seiner Angaben dazugehört.
  function hauptgenres(zeilen: Zeile[]): Genre[] {
    const jeInterpret = Map.groupBy(zeilen, (z) => kennung(z.interpret!));
    const haupt = [...jeInterpret.values()].flatMap((angaben) => {
      const genres = angaben.map((z) => genresVon.get(kennung(z.genre!)) ?? []);
      return [...new Set(genres.flat())].filter(
        (g) =>
          genres.filter((gs) => gs.includes(g)).length * 2 >= angaben.length,
      );
    });
    return [...new Set(haupt)];
  }

  const ids = [...bekanntheit.keys()];
  const katalog: KatalogSong[] = [];
  for (let i = 0; i < ids.length; i += JE_PAKET) {
    if (i > 0) await warten(PAUSE_MS);
    const paket = ids.slice(i, i + JE_PAKET);
    const je = async (variablen: string, muster: string) =>
      gruppieren(
        await abfragen(
          `SELECT ${variablen} WHERE { hint:Query hint:optimizer "None". ` +
            `VALUES ?song { ${paket.map((id) => `wd:${id}`).join(" ")} } ${muster} }`,
        ),
      );
    const daten = await je("?song ?datum", "?song wdt:P577 ?datum.");
    const titel = await je(
      "?song ?titel",
      '?song rdfs:label ?titel. FILTER(LANG(?titel) IN ("en", "mul", "de"))',
    );
    const namen = await je(
      "?song ?interpret ?name",
      "?song wdt:P175 ?interpret. ?interpret rdfs:label ?name. " +
        'FILTER(LANG(?name) IN ("en", "mul", "de"))',
    );
    const laender = await je(
      "?song ?interpret ?land",
      "?song wdt:P175 ?interpret. { ?interpret wdt:P27 ?land } UNION { ?interpret wdt:P495 ?land }",
    );
    const interpretenGenres = await je(
      "?song ?interpret ?genre",
      "?song wdt:P175 ?interpret. ?interpret wdt:P136 ?genre.",
    );
    const rest = await je(
      "?song ?genre ?sprache",
      "{ ?song wdt:P136 ?genre } UNION { ?song wdt:P407 ?sprache }",
    );
    for (const id of paket) {
      // Unbekannte Daten liefert Wikidata als Kennung statt als Datum.
      const jahre = (daten.get(id) ?? [])
        .map((z) => parseInt(z.datum!.value, 10))
        .filter((jahr) => jahr > 0);
      const interpreten = Map.groupBy(namen.get(id) ?? [], (z) =>
        kennung(z.interpret!),
      );
      const titelWerte = (titel.get(id) ?? []).map((z) => z.titel!);
      if (!jahre.length || !titelWerte.length || !interpreten.size) continue;
      const angaben = rest.get(id) ?? [];
      katalog.push({
        id,
        titel: bezeichnung(titelWerte),
        interpreten: [...interpreten.values()].map((zeilen) =>
          bezeichnung(zeilen.map((z) => z.name!)),
        ),
        jahr: Math.min(...jahre),
        genres: [
          ...new Set(
            angaben.flatMap((z) =>
              z.genre ? (genresVon.get(kennung(z.genre)) ?? []) : [],
            ),
          ),
        ],
        interpretenGenres: hauptgenres(interpretenGenres.get(id) ?? []),
        laender: haeufigeLaender(laender.get(id) ?? [], interpreten.size),
        sprachen: [
          ...new Set(
            angaben.flatMap((z) =>
              z.sprache ? (spracheKuerzel.get(kennung(z.sprache)) ?? []) : [],
            ),
          ),
        ],
        bekanntheit: bekanntheit.get(id)!,
      });
    }
    onFortschritt(Math.min(i + JE_PAKET, ids.length), ids.length);
  }
  return katalog;
}
