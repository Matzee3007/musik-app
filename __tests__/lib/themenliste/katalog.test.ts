import { expect, test } from "vitest";
import { songsSuchen, type KatalogSong } from "@/lib/themenliste/katalog";

const song = (teil: Partial<KatalogSong>): KatalogSong => ({
  id: "x",
  titel: "Titel",
  interpreten: ["Interpret"],
  jahr: 1990,
  genres: [],
  laender: [],
  sprachen: [],
  bekanntheit: 5,
  ...teil,
});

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
