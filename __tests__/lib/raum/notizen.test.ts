import { expect, test } from "vitest";
import {
  istNotiz,
  notizenDerRunde,
  notizMerken,
  type Notiz,
} from "@/lib/raum/notizen";

const anna: Notiz = { name: "Anna", spiel: "s1", runde: 3, text: "Queen" };

test("istNotiz verwirft falsche Formen", () => {
  expect(istNotiz(anna)).toBe(true);
  expect(istNotiz({ ...anna, text: "x".repeat(200) })).toBe(true);
  expect(istNotiz({ ...anna, text: "   " })).toBe(false);
  expect(istNotiz({ ...anna, text: "x".repeat(201) })).toBe(false);
  expect(istNotiz({ ...anna, runde: 0 })).toBe(false);
  expect(istNotiz({ ...anna, runde: 1.5 })).toBe(false);
  expect(istNotiz({ ...anna, name: 7 })).toBe(false);
  expect(istNotiz({ ...anna, spiel: undefined })).toBe(false);
  expect(istNotiz(null)).toBe(false);
});

test("notizMerken ersetzt dieselbe Notiz statt sie doppelt zu führen", () => {
  const eins = notizMerken([], anna);
  expect(eins).toEqual([anna]);
  expect(notizMerken(eins, { ...anna })).toBe(eins);
  expect(notizMerken(eins, { ...anna, text: "Freddie" })).toEqual([
    { ...anna, text: "Freddie" },
  ]);
  expect(notizMerken(eins, { ...anna, name: "Ben" })).toHaveLength(2);
  expect(notizMerken(eins, { ...anna, runde: 4 })).toHaveLength(2);
});

test("notizenDerRunde nimmt nur Spiel und Runde", () => {
  const alle = [
    anna,
    { ...anna, name: "Ben", runde: 2 },
    { ...anna, name: "Cem", spiel: "s0" },
  ];
  expect(notizenDerRunde(alle, "s1", 3)).toEqual([anna]);
});
