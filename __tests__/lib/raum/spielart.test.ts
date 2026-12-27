import { afterEach, expect, test } from "vitest";
import {
  eroeffnenAbholen,
  eroeffnenVormerken,
  spielartLaden,
  spielartSpeichern,
  STANDARD_SPIELART,
} from "@/lib/raum/spielart";

afterEach(() => sessionStorage.clear());

test("ohne Eintrag gilt der Standard: klassisch und lokal", () => {
  expect(spielartLaden()).toEqual({ modus: "normal", online: false });
});

test("die gespeicherte Wahl kommt unverändert zurück", () => {
  spielartSpeichern({ modus: "buzzer", online: true });
  expect(spielartLaden()).toEqual({ modus: "buzzer", online: true });
});

test("ein kaputter oder fremder Eintrag gibt den Standard", () => {
  for (const text of ["{", "null", '{"modus":"quiz","online":true}']) {
    sessionStorage.setItem("musik-app:spielart", text);
    expect(spielartLaden()).toEqual(STANDARD_SPIELART);
  }
});

test("die Vormerkung zum Eröffnen gilt genau einmal", () => {
  expect(eroeffnenAbholen()).toBe(false);
  eroeffnenVormerken();
  expect(eroeffnenAbholen()).toBe(true);
  expect(eroeffnenAbholen()).toBe(false);
});
