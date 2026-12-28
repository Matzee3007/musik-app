import { readFileSync } from "node:fs";
import { expect, test, vi } from "vitest";
import { antwort } from "../../hilfen/antwort";
import { song } from "../../hilfen/katalog-song";
import type { Abruf } from "@/lib/spotify/abruf";
import {
  GENRES,
  katalogLaden,
  songsSuchen,
  type KatalogSong,
} from "@/lib/themenliste/katalog";

test("verschiedene Filter gelten gemeinsam, Werte in einem Filter als ODER", () => {
  const a = song({ id: "a", laender: ["DE"], jahr: 1994 });
  const b = song({ id: "b", laender: ["AT"], jahr: 1995 });
  const c = song({ id: "c", laender: ["DE"], jahr: 2001 });
  expect(
    songsSuchen([a, b, c], { laender: ["DE", "AT"], von: 1990, bis: 1999 }),
  ).toEqual([a, b]);
});

test("Titelwörter treffen nur ganze Wörter, ohne Groß- und Kleinschreibung und Akzente", () => {
  const rain = song({ id: "1", titel: "Purple Rain" });
  const rainbow = song({ id: "2", titel: "Over the Rainbow" });
  const deja = song({ id: "3", titel: "Déjà Vu" });
  expect(
    songsSuchen([rain, rainbow, deja], {
      titelwoerter_deutsch: ["deja"],
      titelwoerter_englisch: ["rain"],
    }),
  ).toEqual([rain, deja]);
});

test("die bekanntesten Songs kommen zuerst", () => {
  const leise = song({ id: "1", bekanntheit: 3 });
  const laut = song({ id: "2", bekanntheit: 40 });
  expect(songsSuchen([leise, laut], {})).toEqual([laut, leise]);
});

test("mehrere Wörter in einem Eintrag gelten als Folge", () => {
  const regen = song({ id: "1", titel: "Fool in the Rain" });
  const the = song({ id: "2", titel: "The Trooper" });
  expect(
    songsSuchen([regen, the], { titelwoerter_englisch: ["the rain"] }),
  ).toEqual([regen]);
});

test("Songs nur mit gesuchten Genres kommen vor gemischten", () => {
  const gemischt = song({
    id: "1",
    genres: ["pop", "hiphop"],
    bekanntheit: 90,
  });
  const rein = song({ id: "2", genres: ["hiphop"], bekanntheit: 10 });
  const reinBekannt = song({ id: "3", genres: ["hiphop"], bekanntheit: 20 });
  const katalog = [gemischt, rein, reinBekannt];
  expect(songsSuchen(katalog, { genres: ["hiphop"] })).toEqual([
    reinBekannt,
    rein,
    gemischt,
  ]);
  expect(songsSuchen(katalog, { genres: ["hiphop", "pop"] })[0]).toBe(gemischt);
  expect(songsSuchen(katalog, { von: 1900 })[0]).toBe(gemischt);
});

test("Songs, deren Interpret für das Genre steht, kommen zuerst", () => {
  const madonna = song({ id: "1", genres: ["hiphop"], bekanntheit: 90 });
  const gemischt = song({
    id: "2",
    genres: ["hiphop", "rock"],
    interpretenGenres: ["hiphop"],
    bekanntheit: 50,
  });
  const rapper = song({
    id: "3",
    genres: ["hiphop"],
    interpretenGenres: ["hiphop"],
    bekanntheit: 10,
  });
  const katalog = [madonna, gemischt, rapper];
  expect(songsSuchen(katalog, { genres: ["hiphop"] })).toEqual([
    rapper,
    gemischt,
    madonna,
  ]);
  expect(songsSuchen(katalog, {})).toEqual(katalog);
});

test("katalogLaden liefert die Songs aus der Datei der Seite, sonst eine Meldung", async () => {
  const songs = [song({ id: "Q1" })];
  const abruf = vi.fn<Abruf>(async () => antwort(songs));
  expect(await katalogLaden(abruf)).toEqual(songs);
  expect(abruf).toHaveBeenCalledWith("/songkatalog.json");
  await expect(katalogLaden(async () => antwort({}, 404))).rejects.toThrow(
    "Der Songkatalog ließ sich nicht laden. Versuch es nochmal.",
  );
});

test("Interpreten treffen nur mit ganzem Namen, auch als Gast und in anderer Schreibweise", () => {
  const eigen = song({ id: "1", interpreten: ["Drake"] });
  const gast = song({ id: "2", interpreten: ["Rihanna", "Drake"] });
  const fremd = song({ id: "3", interpreten: ["Drake Bell"] });
  const acdc = song({ id: "4", interpreten: ["AC/DC"] });
  const beatles = song({ id: "5", interpreten: ["The Beatles"] });
  const simon = song({ id: "6", interpreten: ["Simon & Garfunkel"] });
  const katalog = [eigen, gast, fremd, acdc, beatles, simon];
  expect(songsSuchen(katalog, { interpreten: ["drake"] })).toEqual([
    eigen,
    gast,
  ]);
  expect(
    songsSuchen(katalog, {
      interpreten: ["ACDC", "Beatles", "Simon and Garfunkel"],
    }),
  ).toEqual([acdc, beatles, simon]);
});

test("gibt es keinen Interpreten mit genau dem Namen, zählt der Nachname", () => {
  const herbert = song({ id: "1", interpreten: ["Herbert Grönemeyer"] });
  const nick = song({ id: "2", interpreten: ["Nick Drake"] });
  const drake = song({ id: "3", interpreten: ["Drake"] });
  const katalog = [herbert, nick, drake];
  expect(songsSuchen(katalog, { interpreten: ["Grönemeyer"] })).toEqual([
    herbert,
  ]);
  expect(songsSuchen(katalog, { interpreten: ["Drake"] })).toEqual([drake]);
});

// Schlager fehlte ganz: Die eingetragene Kennung von Wikidata gehörte zu Horrorfilm.
test("der ausgelieferte Songkatalog hat zu jedem Genre genug Songs für eine Liste", () => {
  const katalog = JSON.parse(
    readFileSync("public/songkatalog.json", "utf8"),
  ) as KatalogSong[];
  const zuWenige = GENRES.filter(
    (g) => katalog.filter((s) => s.genres.includes(g)).length < 30,
  );
  expect(zuWenige).toEqual([]);
});
