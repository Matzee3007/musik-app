import { expect, test, vi } from "vitest";
import { song } from "../../hilfen/katalog-song";
import { auffuellen } from "@/lib/themenliste/auffuellen";
import type { KatalogSong } from "@/lib/themenliste/katalog";

const songs = (anzahl: number, teil: Partial<KatalogSong> = {}) =>
  Array.from({ length: anzahl }, (_, i) =>
    song({ id: `${i + 1}`, interpreten: [`I${i + 1}`], ...teil }),
  );
const warten = async () => {};
// Spotify kennt alle Songs außer den genannten.
const ohne = (...fehlend: string[]) =>
  vi.fn(async (s: KatalogSong) => (fehlend.includes(s.id) ? null : `t${s.id}`));

test("fehlt ein Song bei Spotify, rückt der nächste Treffer nach", async () => {
  const suchen = ohne("1", "2", "3", "4");
  const ergebnis = await auffuellen({ treffer: songs(110), suchen, warten });
  expect(ergebnis).toEqual({
    trackIds: Array.from({ length: 100 }, (_, i) => `t${i + 5}`),
    nichtGefunden: 4,
  });
  expect(suchen).toHaveBeenCalledTimes(104);
});

test("ohne weitere Treffer bleibt die Liste kürzer", async () => {
  const fehlend = Array.from({ length: 11 }, (_, i) => `${i + 1}`);
  const ergebnis = await auffuellen({
    treffer: songs(40),
    suchen: ohne(...fehlend),
    warten,
  });
  expect(ergebnis?.trackIds).toHaveLength(29);
  expect(ergebnis?.nichtGefunden).toBe(11);
});

test("höchstens fünf Songs je Interpret, ein fehlender zählt nicht mit", async () => {
  const ergebnis = await auffuellen({
    treffer: songs(7, { interpreten: ["Queen"] }),
    suchen: ohne("1"),
    warten,
  });
  expect(ergebnis?.trackIds).toEqual(["t2", "t3", "t4", "t5", "t6"]);
});

test("dieselbe Aufnahme steht nur einmal auf der Liste", async () => {
  const suchen = vi.fn(async (s: KatalogSong) =>
    s.id === "2" ? "t1" : `t${s.id}`,
  );
  const ergebnis = await auffuellen({ treffer: songs(3), suchen, warten });
  expect(ergebnis).toEqual({ trackIds: ["t1", "t3"], nichtGefunden: 0 });
});

test("nach 150 Suchen ist Schluss, auch ohne einen Fund", async () => {
  const suchen = vi.fn(async () => null);
  await auffuellen({ treffer: songs(400), suchen, warten });
  expect(suchen).toHaveBeenCalledTimes(150);
});

test("nach dem Abbrechen gibt es keine weitere Suche und kein Ergebnis", async () => {
  const suchen = ohne();
  const ergebnis = await auffuellen({
    treffer: songs(40),
    suchen,
    warten,
    abgebrochen: () => suchen.mock.calls.length === 10,
  });
  expect(ergebnis).toBeNull();
  expect(suchen).toHaveBeenCalledTimes(10);
});

test("meldet den Fortschritt bis zum Ziel und macht zwischen den Suchen Pause", async () => {
  const onFortschritt = vi.fn();
  const pause = vi.fn(warten);
  await auffuellen({
    treffer: songs(120),
    suchen: ohne(),
    warten: pause,
    onFortschritt,
  });
  expect(onFortschritt.mock.calls[0]).toEqual([1, 100]);
  expect(onFortschritt.mock.lastCall).toEqual([100, 100]);
  expect(pause).toHaveBeenCalledWith(100);
});

test("sucht der DJ einen Interpreten, gilt die Grenze von fünf Songs nicht", async () => {
  const ergebnis = await auffuellen({
    treffer: songs(40, { interpreten: ["Drake"] }),
    filter: { interpreten: ["Drake"] },
    suchen: ohne(),
    warten,
  });
  expect(ergebnis?.trackIds).toHaveLength(40);
});
