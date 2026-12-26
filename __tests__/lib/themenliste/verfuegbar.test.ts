import { expect, test, vi } from "vitest";
import { antwort } from "../../hilfen/antwort";
import { song } from "../../hilfen/katalog-song";
import type { Abruf } from "@/lib/spotify/abruf";
import {
  katalogLaden,
  themenlisteVerfuegbar,
} from "@/lib/themenliste/verfuegbar";

const OLLAMA = "http://127.0.0.1:11434/api/tags";

test("auf Vercel gibt es keine Themenlisten, und niemand fragt Ollama", async () => {
  const abruf = vi.fn<Abruf>();
  expect(await themenlisteVerfuegbar("musik-bingo.vercel.app", abruf)).toBe(
    false,
  );
  expect(abruf).not.toHaveBeenCalled();
});

test("auf dem Mac braucht es Songkatalog und Ollama, beide mit Zeitlimit gefragt", async () => {
  const abruf = vi.fn<Abruf>(async () => antwort({}));
  expect(await themenlisteVerfuegbar("127.0.0.1", abruf)).toBe(true);
  expect(abruf.mock.calls.map(([url]) => url).sort()).toEqual([
    "/api/songkatalog",
    OLLAMA,
  ]);
  for (const [url, init] of abruf.mock.calls) {
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    if (url !== OLLAMA) expect(init?.method).toBe("HEAD");
  }
});

test.each(["/api/songkatalog", OLLAMA])(
  "fehlt %s, gibt es keine Themenlisten",
  async (fehlt) => {
    const mit404 = async (url: string) =>
      antwort({}, url === fehlt ? 404 : 200);
    expect(await themenlisteVerfuegbar("127.0.0.1", mit404)).toBe(false);
    const ohneNetz = async (url: string) => {
      if (url === fehlt) throw new TypeError("Failed to fetch");
      return antwort({});
    };
    expect(await themenlisteVerfuegbar("127.0.0.1", ohneNetz)).toBe(false);
  },
);

test("katalogLaden liefert die Songs, ohne Katalog den Befehl dafür", async () => {
  const songs = [song({ id: "Q1" })];
  expect(await katalogLaden(async () => antwort(songs))).toEqual(songs);
  await expect(katalogLaden(async () => antwort({}, 404))).rejects.toThrow(
    "Der Songkatalog fehlt. Lade ihn mit: npm run songkatalog",
  );
});

test("der Songkatalog darf beim ersten Aufruf länger brauchen, der Dev-Server baut die Route erst", async () => {
  const zeitlimit = vi.spyOn(AbortSignal, "timeout");
  const limits: Record<string, number> = {};
  await themenlisteVerfuegbar("127.0.0.1", async (url) => {
    limits[url] = zeitlimit.mock.lastCall![0];
    return antwort({});
  });
  zeitlimit.mockRestore();
  expect(limits).toEqual({ "/api/songkatalog": 30_000, [OLLAMA]: 2_000 });
});
