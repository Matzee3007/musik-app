import { afterEach, expect, test } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import Spielstand, { type SpielerZeile } from "@/app/ui/spielstand";
import type { Karte } from "@/lib/karte";

afterEach(cleanup);

function karte(...abgehakt: number[]): Karte {
  return Array.from({ length: 25 }, (_, i) => ({
    kategorie: "titel" as const,
    abgehakt: abgehakt.includes(i),
  }));
}

function spieler(name: string, abgehakt: number, k?: Karte): SpielerZeile {
  return {
    name,
    stand: { spiel: "s1", abgehakt, bingo: false, ...(k && { karte: k }) },
  };
}

const zeilen = () => screen.getAllByRole("listitem");

test("meiste Felder zuerst, bei Gleichstand nach Namen", () => {
  render(
    <Spielstand
      spieler={[
        spieler("Ben", 4),
        spieler("Dora", 6),
        spieler("Anna", 6),
        spieler("Cem", 7),
      ]}
    />,
  );
  expect(zeilen().map((z) => z.textContent)).toEqual([
    "Cem7",
    "Anna6",
    "Dora6",
    "Ben4",
  ]);
});

test("„Noch ein Feld“ steht nur, wenn genau eins fehlt", () => {
  render(
    <Spielstand
      spieler={[
        spieler("Anna", 4, karte(10, 11, 12, 13)),
        spieler("Ben", 3, karte(10, 11, 12)),
      ]}
    />,
  );
  expect(within(zeilen()[0]).getByText("Noch ein Feld")).toBeDefined();
  expect(within(zeilen()[1]).queryByText("Noch ein Feld")).toBeNull();
  // Das fehlende Feld ist auf der kleinen Karte umrandet.
  expect(zeilen()[0].querySelectorAll(".fehlt")).toHaveLength(1);
  expect(zeilen()[1].querySelectorAll(".fehlt")).toHaveLength(0);
});

test("ohne Karte keine kleine Karte, aber Name und Zahl", () => {
  render(<Spielstand spieler={[spieler("Anna", 3)]} />);
  expect(zeilen()[0].querySelector(".mini")).toBeNull();
  expect(zeilen()[0].textContent).toBe("Anna3");
});

test("ein Handy ohne Verbindung ist ausgegraut, ohne Stand fehlt die Zahl", () => {
  render(<Spielstand spieler={[{ name: "Anna", verbunden: false }]} />);
  expect(zeilen()[0].getAttribute("aria-disabled")).toBe("true");
  expect(zeilen()[0].textContent).toBe("Anna");
});

test("als Zeile: Du, wer knapp dran ist und wer notiert hat", () => {
  render(
    <Spielstand
      zeile
      ich="Dana"
      spieler={[
        spieler("Dana", 5),
        { ...spieler("Anna", 6, karte(0, 1, 2, 3, 9, 14)), notiert: true },
      ]}
    />,
  );
  expect(zeilen().map((z) => z.textContent)).toEqual([
    "Anna 6, noch 1 Feld",
    "Du 5",
  ]);
  expect(screen.getByRole("img", { name: "Anna hat notiert" })).toBeDefined();
});
