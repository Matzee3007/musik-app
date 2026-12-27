import { afterEach, expect, test, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import SpielAnsicht from "@/app/ui/spiel-ansicht";
import type { Song } from "@/lib/song";
import { SONGLISTE } from "@/lib/songliste";
import type { Zufall } from "@/lib/zufall";

const FUENF_SONGS = SONGLISTE.slice(0, 5);
const bohemian = SONGLISTE.find((s) => s.id === "queen-bohemian-rhapsody")!;

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function starten(songs: readonly Song[], zufall: Zufall = () => 0) {
  render(<SpielAnsicht songs={songs} zufall={zufall} />);
}

function klick(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}

// Klickt den Knopf und meldet, dass das Rad steht (jsdom spielt keine Übergänge ab).
function drehen(knopf: string) {
  klick(knopf);
  fireEvent.transitionEnd(screen.getByRole("img", { name: "Rad" }));
}

// Die Karten-Felder zeigen den Kategorie-Namen auch, deshalb nur im Tisch suchen.
function tisch() {
  return within(screen.getByRole("region", { name: "Tisch" }));
}

test("ein neues Spiel hat eine Karte mit 25 freien Feldern und „Rad drehen“", () => {
  starten(FUENF_SONGS);
  const felder = screen.getAllByRole("button", { name: /^Feld / });
  expect(felder).toHaveLength(25);
  expect(felder.every((f) => f.getAttribute("aria-pressed") === "false")).toBe(
    true,
  );
  expect(screen.getByRole("button", { name: "Rad drehen" })).toBeDefined();
});

test("Rad drehen zeigt Runde und Kategorie, verrät den Song aber nicht", () => {
  starten([bohemian], () => 0);
  drehen("Rad drehen");
  expect(screen.getByText("Runde 1")).toBeDefined();
  expect(tisch().getByRole("status").textContent).toBe("Titel");
  expect(screen.queryByText(/Bohemian Rhapsody|Queen|1975/)).toBeNull();
});

test("vor der Auflösung ist der Song verdeckt, die Tafel fragt nach der Kategorie", () => {
  starten([bohemian], () => 0);
  drehen("Rad drehen");
  expect(tisch().getByText("Wie heißt der Song?")).toBeDefined();
  expect(document.body.textContent).not.toMatch(/Bohemian Rhapsody|Queen/);
});

// Plan 2026-12-22-redesign-aktionsspalte, Aufgabe 6.
const hauptKnoepfe = () =>
  [...document.querySelectorAll(".haupt-knopf")].map((k) => k.textContent);

test("Hauptknopf heißt je Zustand Rad drehen, Lösung anzeigen, Nächste Runde, genau einer", () => {
  starten(FUENF_SONGS, () => 0);
  expect(hauptKnoepfe()).toEqual(["Rad drehen"]);
  drehen("Rad drehen");
  expect(hauptKnoepfe()).toEqual(["Lösung anzeigen"]);
  klick("Lösung anzeigen");
  expect(hauptKnoepfe()).toEqual(["Nächste Runde"]);
});

test("der laufende Song steht nicht in der Zeitleiste, bis die Lösung gezeigt ist", () => {
  starten([bohemian], () => 0);
  drehen("Rad drehen");
  klick("Menü");
  klick("Gespielte Songs");
  const leiste = () =>
    within(screen.getByRole("complementary", { name: "Gespielte Songs" }));
  expect(leiste().queryByText("Bohemian Rhapsody")).toBeNull();
  expect(leiste().getByText("Noch kein Song gespielt.")).toBeDefined();
  klick("Lösung anzeigen");
  expect(leiste().getByText("Bohemian Rhapsody")).toBeDefined();
});

test("Kategorie und „Lösung anzeigen“ erscheinen erst, wenn das Rad steht", () => {
  starten([bohemian], () => 0);
  klick("Rad drehen");
  expect(screen.queryByRole("status")).toBeNull();
  expect(screen.queryByRole("button", { name: "Lösung anzeigen" })).toBeNull();
  expect(
    screen.getByRole<HTMLButtonElement>("button", { name: "Rad dreht sich" })
      .disabled,
  ).toBe(true);
  fireEvent.transitionEnd(screen.getByRole("img", { name: "Rad" }));
  expect(tisch().getByRole("status").textContent).toBe("Titel");
  expect(screen.getByRole("button", { name: "Lösung anzeigen" })).toBeDefined();
});

test("Lösung anzeigen zeigt die Lösung groß und alle Angaben zum Song", () => {
  starten([bohemian], () => 0);
  drehen("Rad drehen");
  klick("Lösung anzeigen");
  expect(
    screen.getByRole("heading", { level: 2, name: "Bohemian Rhapsody" }),
  ).toBeDefined();
  expect(tisch().getByText(/Queen, 1975/)).toBeDefined();
  expect(tisch().getByText("Richtig? Hake ein Feld ab.")).toBeDefined();
});

test("„Nächste Runde“ startet Runde und Drehung mit einem Klick", () => {
  starten(FUENF_SONGS, () => 0);
  drehen("Rad drehen");
  klick("Lösung anzeigen");
  const winkel = () =>
    document.querySelector<HTMLElement>(".scheibe")!.style.transform;
  const vorher = winkel();
  klick("Nächste Runde");
  expect(screen.getByText("Runde 2")).toBeDefined();
  expect(winkel()).not.toBe(vorher);
  expect(screen.getByRole("button", { name: "Rad dreht sich" })).toBeDefined();
});

function aufgeloest() {
  starten(FUENF_SONGS, () => 0);
  drehen("Rad drehen");
  klick("Lösung anzeigen");
}

test("ein Titel-Feld lässt sich nach der Auflösung abhaken", () => {
  aufgeloest();
  const feld = screen.getAllByRole("button", { name: "Feld Titel" })[0];
  fireEvent.click(feld);
  expect(feld.getAttribute("aria-pressed")).toBe("true");
});

test("Zurücknehmen nur nach Bestätigung", () => {
  aufgeloest();
  const feld = screen.getAllByRole("button", { name: "Feld Titel" })[0];
  fireEvent.click(feld);
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  fireEvent.click(feld);
  expect(feld.getAttribute("aria-pressed")).toBe("true");
  confirm.mockReturnValue(true);
  fireEvent.click(feld);
  expect(feld.getAttribute("aria-pressed")).toBe("false");
  expect(confirm).toHaveBeenCalledWith("Abhaken zurücknehmen?");
});

test("ist der Stapel leer, mischt „Von vorn“ neu und die Karte bleibt", () => {
  starten([bohemian], () => 0);
  drehen("Rad drehen");
  klick("Lösung anzeigen");
  fireEvent.click(screen.getAllByRole("button", { name: "Feld Titel" })[0]);
  expect(screen.getByText("Alle Songs gespielt.")).toBeDefined();
  expect(screen.queryByRole("button", { name: "Nächste Runde" })).toBeNull();
  drehen("Von vorn");
  expect(screen.getByText("Runde 2")).toBeDefined();
  expect(
    screen.getAllByRole("button", { name: "Feld Titel", pressed: true }),
  ).toHaveLength(1);
});

// Mit Zufall 0.999 tauscht das Mischen nichts: Die letzte Zeile der Karte
// (Felder 20 bis 24) ist ganz „Jahr ±3“, und das Rad wählt immer „Jahr ±3“.
test("fünf in einer Reihe zeigen Bingo, danach nur noch „Neues Spiel“", () => {
  starten(FUENF_SONGS, () => 0.999);
  for (let runde = 0; runde < 5; runde++) {
    drehen(runde === 0 ? "Rad drehen" : "Nächste Runde");
    klick("Lösung anzeigen");
    fireEvent.click(
      screen.getAllByRole("button", { name: /^Feld / })[20 + runde],
    );
  }
  expect(screen.getByRole("heading", { name: "Bingo!" })).toBeDefined();
  expect(screen.queryByRole("button", { name: "Nächste Runde" })).toBeNull();
  klick("Neues Spiel");
  expect(
    screen.queryAllByRole("button", { name: /^Feld /, pressed: true }),
  ).toHaveLength(0);
  expect(screen.getByRole("button", { name: "Rad drehen" })).toBeDefined();
});

test("der Buzzer-Modus hält die Lösung bis zur manuellen Auflösung verborgen", () => {
  render(<SpielAnsicht songs={[bohemian]} zufall={() => 0} modus="buzzer" />);
  drehen("Rad drehen");
  expect(
    tisch().getByText("Wer zuerst am Handy buzzert, antwortet laut."),
  ).toBeDefined();
  expect(screen.queryByText(/Bohemian Rhapsody|Queen|1975/)).toBeNull();

  klick("Lösung anzeigen");
  expect(
    screen.getByRole("heading", { level: 2, name: "Bohemian Rhapsody" }),
  ).toBeDefined();
});

// Ein frisch eingehängtes Rad hat keinen alten Winkel, der Browser spielt dann keinen Übergang ab
// und meldet nie transitionend: Nach der ersten Auflösung blieb das Spiel stehen (gefunden 2026-10-19).
test("das Rad bleibt über die Auflösung hinweg dasselbe Element", () => {
  starten(FUENF_SONGS);
  drehen("Rad drehen");
  const rad = screen.getByRole("img", { name: "Rad" });
  klick("Lösung anzeigen");
  klick("Nächste Runde");
  expect(screen.getByRole("img", { name: "Rad", hidden: true })).toBe(rad);
});
