import { afterEach, expect, test, vi } from "vitest";
import { antwort } from "../../hilfen/antwort";
import type { Abruf } from "@/lib/spotify/abruf";
import { kuenstlerSongs } from "@/lib/spotify/kuenstler-suche";

afterEach(() => {
  vi.useRealTimers();
});

type Track = {
  id: string;
  name: string;
  artists: { name: string }[];
  is_playable?: boolean;
};
const track = (id: string, name: string, ...artists: string[]): Track => ({
  id,
  name,
  artists: artists.map((a) => ({ name: a })),
});
const viele = (anzahl: number, artist: string, kuerzel = "t") =>
  Array.from({ length: anzahl }, (_, i) =>
    track(`${kuerzel}${i}`, `Song ${kuerzel} ${i}`, artist),
  );

// Spotify mit den Songs je gesuchtem Namen, zehn je Seite.
function suche(
  songs: Record<string, Track[]>,
  zeit: { von?: number; bis?: number } = {},
  abgebrochen?: () => boolean,
) {
  const abruf = vi.fn<Abruf>(async (adresse) => {
    const p = new URL(adresse).searchParams;
    const name = /artist:"(.*?)"/.exec(p.get("q")!)![1];
    const offset = Number(p.get("offset"));
    return antwort({
      tracks: { items: songs[name].slice(offset, offset + 10) },
    });
  });
  const ids = kuenstlerSongs(
    { namen: Object.keys(songs), ...zeit },
    async () => "a1",
    { abruf, warten: async () => {} },
    abgebrochen,
  );
  const parameter = (nr: number) =>
    new URL(abruf.mock.calls[nr][0]).searchParams;
  return { ids, abruf, parameter };
}

test("fragt seitenweise nach Künstler und Zeitraum, bis eine Seite leer ist", async () => {
  const { ids, abruf, parameter } = suche(
    { "Travis Scott": viele(20, "Travis Scott") },
    { von: 2019, bis: 2024 },
  );
  expect(await ids).toHaveLength(20);
  expect(abruf).toHaveBeenCalledTimes(3);
  expect(parameter(0).get("q")).toBe('artist:"Travis Scott" year:2019-2024');
  expect(parameter(0).get("limit")).toBe("10");
  expect(parameter(1).get("offset")).toBe("10");
});

test.each([
  [{ von: 2019 }, " year:2019-2026"],
  [{ bis: 1999 }, " year:1900-1999"],
  [{}, ""],
])("Zeitraum %o wird zu „%s“", async (zeit, erwartet) => {
  vi.useFakeTimers({ now: new Date("2026-12-27"), toFake: ["Date"] });
  const { ids, parameter } = suche({ Queen: [] }, zeit);
  await ids;
  expect(parameter(0).get("q")).toBe(`artist:"Queen"${erwartet}`);
});

test("fremde Künstler und gesperrte Songs fehlen, Gastauftritte zählen", async () => {
  const { ids } = suche({
    Drake: [
      track("1", "A", "Drake"),
      track("2", "B", "Rihanna", "Drake"),
      track("3", "C", "Nick Drake"),
      { ...track("4", "D", "Drake"), is_playable: false },
    ],
  });
  expect(await ids).toEqual(["1", "2"]);
});

test("gibt es den Namen nicht genau, zählt der Nachname", async () => {
  const { ids } = suche({
    Grönemeyer: [
      track("1", "Mensch", "Herbert Grönemeyer"),
      track("2", "X", "Grönemeyer Tribute"),
    ],
  });
  expect(await ids).toEqual(["1"]);
});

test("jeder Song steht einmal da, die normale Fassung geht vor", async () => {
  const { ids } = suche({
    Queen: [
      track("1", "Radio Ga Ga - Live at Wembley", "Queen"),
      track("2", "Innuendo", "Queen"),
      track("3", "Radio Ga Ga - Remastered 2011", "Queen"),
      track("4", "Radio Ga Ga (Remix)", "Queen"),
    ],
  });
  expect(await ids).toEqual(["3", "2"]);
});

test("zwei Künstler wechseln sich ab, höchstens 100 Songs", async () => {
  const { ids } = suche({
    Eminem: viele(150, "Eminem", "e"),
    Rihanna: viele(3, "Rihanna", "r"),
  });
  const liste = (await ids)!;
  expect(liste.slice(0, 7)).toEqual(["e0", "r0", "e1", "r1", "e2", "r2", "e3"]);
  expect(liste).toHaveLength(100);
});

test("ein gemeinsamer Song zweier Künstler steht nur einmal da", async () => {
  const duett = track("d", "Duett", "Eminem", "Rihanna");
  const { ids } = suche({ Eminem: [duett], Rihanna: [duett] });
  expect(await ids).toEqual(["d"]);
});

test("höchstens 20 Anfragen je Künstler und 40 je Playlist", async () => {
  const fremd = viele(500, "Jemand");
  const einer = suche({ A: fremd });
  await einer.ids;
  expect(einer.abruf).toHaveBeenCalledTimes(20);
  const vier = suche({ A: fremd, B: fremd, C: fremd, D: fremd });
  await vier.ids;
  expect(vier.abruf).toHaveBeenCalledTimes(40);
});

test("nach dem Abbrechen kommt null und keine weitere Anfrage", async () => {
  let aus = false;
  const { ids, abruf } = suche({ Queen: viele(90, "Queen") }, {}, () => aus);
  aus = true;
  expect(await ids).toBeNull();
  expect(abruf.mock.calls.length).toBeLessThanOrEqual(1);
});

// Funde aus Review und Plan-Prüfung von PR 154.
test("die Fassung ganz ohne Zusatz geht auch vor Remaster", async () => {
  const { ids } = suche({
    Queen: [
      track("1", "Innuendo - Remastered 2011", "Queen"),
      track("2", "Innuendo (Live)", "Queen"),
      track("3", "Innuendo", "Queen"),
      track("4", "Innuendo - Remix", "Queen"),
    ],
  });
  expect(await ids).toEqual(["3"]);
});

test("ein Duett in zwei Fassungen steht einmal da, gleiche Titel verschiedener Künstler beide", async () => {
  const { ids } = suche({
    Eminem: [
      track("album", "Duett", "Eminem", "Rihanna"),
      track("e", "Stay", "Eminem"),
    ],
    Rihanna: [
      track("single", "Duett", "Eminem", "Rihanna"),
      track("r", "Stay", "Rihanna"),
    ],
  });
  expect(await ids).toEqual(["album", "e", "r"]);
});

test("nach 100 Songs folgt keine Anfrage mehr", async () => {
  const { ids, abruf } = suche({ Queen: viele(150, "Queen") });
  expect(await ids).toHaveLength(100);
  expect(abruf).toHaveBeenCalledTimes(10);
});
