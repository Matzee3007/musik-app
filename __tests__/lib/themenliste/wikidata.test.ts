import { expect, test, vi } from "vitest";
import { antwort } from "../../hilfen/antwort";
import type { Abruf } from "@/lib/spotify/abruf";
import { katalogLaden } from "@/lib/themenliste/wikidata";

type Zeile = Record<string, string | [wert: string, sprache: string]>;

const Q = (id: string) => `http://www.wikidata.org/entity/${id}`;
const zeilen = (liste: Zeile[]) =>
  antwort({
    results: {
      bindings: liste.map((zeile) =>
        Object.fromEntries(
          Object.entries(zeile).map(([name, w]) => [
            name,
            typeof w === "string"
              ? { value: w }
              : { value: w[0], "xml:lang": w[1] },
          ]),
        ),
      ),
    },
  });

// Ein kleines Wikidata: Q1 ist ein Song, Q50 ein Untergenre von Rock. Jede Abfrage ist an ihren Variablen erkennbar.
const DATEN: Record<string, Zeile[]> = {
  "SELECT ?genre WHERE": [],
  "?bekanntheit WHERE": [{ song: Q("Q1"), bekanntheit: "12" }],
  "?land ?kuerzel": [
    { land: Q("Q183"), kuerzel: "DE" },
    { land: Q("Q40"), kuerzel: "AT" },
    { land: Q("Q16"), kuerzel: "CA" },
    { land: Q("Q34"), kuerzel: "SE" },
  ],
  "?sprache ?kuerzel": [{ sprache: Q("Q188"), kuerzel: "de" }],
  "?song ?datum": [
    { song: Q("Q1"), datum: "1991-01-01T00:00:00Z" },
    { song: Q("Q1"), datum: "1984-05-01T00:00:00Z" },
  ],
  "?song ?titel": [
    { song: Q("Q1"), titel: ["Deutscher Titel", "de"] },
    { song: Q("Q1"), titel: ["English Title", "en"] },
  ],
  "?song ?interpret ?name": [
    { song: Q("Q1"), interpret: Q("Q10"), name: ["Nena", "en"] },
    { song: Q("Q1"), interpret: Q("Q11"), name: ["Falco", "en"] },
  ],
  "?song ?interpret ?land": [
    { song: Q("Q1"), interpret: Q("Q10"), land: Q("Q183") },
    { song: Q("Q1"), interpret: Q("Q11"), land: Q("Q183") },
  ],
  // Nena: zwei von drei Genres sind Rock. Falco: eins von dreien.
  "?song ?interpret ?genre": [
    { song: Q("Q1"), interpret: Q("Q10"), genre: Q("Q50") },
    { song: Q("Q1"), interpret: Q("Q10"), genre: Q("Q51") },
    { song: Q("Q1"), interpret: Q("Q10"), genre: Q("Q90") },
    { song: Q("Q1"), interpret: Q("Q11"), genre: Q("Q50") },
    { song: Q("Q1"), interpret: Q("Q11"), genre: Q("Q90") },
    { song: Q("Q1"), interpret: Q("Q11"), genre: Q("Q91") },
  ],
  "?song ?genre ?sprache": [
    { song: Q("Q1"), genre: Q("Q50") },
    { song: Q("Q1"), sprache: Q("Q188") },
  ],
};

function wikidata(aenderung: Record<string, Zeile[]> = {}) {
  const daten = { ...DATEN, ...aenderung };
  return vi.fn<Abruf>(async (_url, init) => {
    const sparql = new URLSearchParams(init?.body as string).get("query")!;
    if (sparql.includes("wd:Q11399")) {
      return zeilen([{ genre: Q("Q50") }, { genre: Q("Q51") }]);
    }
    const name = Object.keys(daten).find((n) => sparql.includes(n));
    if (!name) throw new Error(`Unerwartete Abfrage: ${sparql}`);
    return zeilen(daten[name]);
  });
}
const warten = async () => {};

test("baut einen Song aus den Abfragen zusammen", async () => {
  const abruf = wikidata();
  expect(await katalogLaden({ abruf, warten })).toEqual([
    {
      id: "Q1",
      titel: "English Title",
      interpreten: ["Nena", "Falco"],
      jahr: 1984,
      genres: ["rock"],
      interpretenGenres: ["rock"],
      laender: ["DE"],
      sprachen: ["de"],
      bekanntheit: 12,
    },
  ]);
  expect(abruf.mock.calls[0][1]?.headers).toMatchObject({
    "User-Agent": "musik-bingo/0.1",
  });
});

test("ein einzelner Cover-Interpret bestimmt nicht das Land", async () => {
  const laenderAus = async (...laender: string[]) => {
    const interpreten = laender.map((land, i) => ({
      song: Q("Q1"),
      interpret: Q(`Q1${i}`),
      land: Q(land),
    }));
    const abruf = wikidata({
      "?song ?interpret ?name": interpreten.map(({ song, interpret }, i) => ({
        song,
        interpret,
        name: [`Band ${i}`, "en"],
      })),
      "?song ?interpret ?land": interpreten,
    });
    return (await katalogLaden({ abruf, warten }))[0].laender;
  };
  expect(await laenderAus("Q16", "Q183", "Q34")).toEqual([]);
  expect(await laenderAus("Q183", "Q40")).toEqual(["DE", "AT"]);
});

test("lässt Songs ohne Jahr, Titel oder Interpret weg", async () => {
  for (const fehlt of [
    "?song ?datum",
    "?song ?titel",
    "?song ?interpret ?name",
  ]) {
    const abruf = wikidata({ [fehlt]: [] });
    expect(await katalogLaden({ abruf, warten })).toEqual([]);
  }
});

test("versucht es bei 429 und 500 erneut", async () => {
  const abruf = wikidata();
  abruf
    .mockResolvedValueOnce(antwort({}, 429))
    .mockResolvedValueOnce(antwort({}, 500));
  const pausen: number[] = [];
  const katalog = await katalogLaden({
    abruf,
    warten: async (ms) => void pausen.push(ms),
  });
  expect(katalog).toHaveLength(1);
  expect(pausen).toEqual([10_000, 20_000]);
});

test("gibt nach vier Versuchen auf", async () => {
  const abruf = vi.fn<Abruf>(async () => antwort({}, 500));
  await expect(katalogLaden({ abruf, warten })).rejects.toThrow(
    "Wikidata antwortet nicht (500). Versuche es später erneut.",
  );
  expect(abruf).toHaveBeenCalledTimes(4);
});

test("versucht es auch nach Zeitlimit und abgeschnittener Antwort erneut", async () => {
  const abruf = wikidata();
  abruf
    .mockRejectedValueOnce(new DOMException("timeout", "TimeoutError"))
    .mockResolvedValueOnce(new Response('{"results": {"bin'));
  expect(await katalogLaden({ abruf, warten })).toHaveLength(1);
});

test("ein Nebengenre des Interpreten zählt nicht", async () => {
  const falco = DATEN["?song ?interpret ?genre"].slice(3);
  const abruf = wikidata({ "?song ?interpret ?genre": falco });
  const [song] = await katalogLaden({ abruf, warten });
  expect(song.interpretenGenres).toEqual([]);
});
