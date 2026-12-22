import { afterEach, expect, test } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import Zeitleiste from "@/app/ui/zeitleiste";
import { KATEGORIEN } from "@/lib/kategorien";
import type { Runde } from "@/lib/spiel";

afterEach(cleanup);

const runde = (nummer: number, stunde: number, minute: number): Runde => ({
  nummer,
  kategorie: KATEGORIEN[nummer % 5],
  song: {
    id: `s${nummer}`,
    titel: `Song ${nummer}`,
    interpret: "Queen",
    jahr: 1975,
  },
  aufgeloest: true,
  beginn: new Date(2026, 11, 22, stunde, minute).getTime(),
  abgehaktesFeld: null,
});

test("zeigt Uhrzeit, Titel und Kategorie je Runde, neueste zuerst", () => {
  render(<Zeitleiste runden={[runde(2, 20, 41), runde(1, 20, 38)]} />);
  const leiste = screen.getByRole("region", { name: "Gespielte Songs" });
  const zeilen = within(leiste).getAllByRole("listitem");
  expect(zeilen).toHaveLength(2);
  expect(zeilen[0].textContent).toContain("20:41");
  expect(zeilen[0].textContent).toContain("Song 2");
  expect(zeilen[0].textContent).toContain(KATEGORIEN[2].name);
  expect(zeilen[1].textContent).toContain("20:38");
  expect(zeilen[1].textContent).toContain("Queen · 1975");
});

test("leer: Noch kein Song gespielt.", () => {
  render(<Zeitleiste runden={[]} />);
  expect(screen.getByText("Noch kein Song gespielt.")).toBeDefined();
  expect(screen.queryByRole("listitem")).toBeNull();
});
