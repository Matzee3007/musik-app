import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import RadAnsicht, { RAD_FELDER, radWinkel } from "@/app/ui/rad-ansicht";
import { KATEGORIEN } from "@/lib/kategorien";

afterEach(cleanup);

test("das Bild hat ein Feld je Kategorie", () => {
  expect([...RAD_FELDER].sort()).toEqual(KATEGORIEN.map((k) => k.id).sort());
});

// Im Bild steht das erste Feld am Zeiger, die anderen folgen im Uhrzeigersinn mit je 72 Grad.
test("nach der Drehung steht die gewählte Kategorie am Zeiger", () => {
  for (const nummer of [1, 2, 3]) {
    RAD_FELDER.forEach((id, i) => {
      expect((radWinkel(nummer, id) + i * 72) % 360).toBe(0);
    });
  }
});

test("das Rad dreht jede Runde vorwärts, mindestens vier Umdrehungen", () => {
  const winkel = (nummer: number) =>
    RAD_FELDER.map((id) => radWinkel(nummer, id));
  expect(
    Math.min(...winkel(2)) - Math.max(...winkel(1)),
  ).toBeGreaterThanOrEqual(1440);
});

test("meldet den Stillstand am Ende der Drehung", () => {
  const onStillstand = vi.fn();
  render(<RadAnsicht runde={null} onStillstand={onStillstand} />);
  fireEvent.transitionEnd(screen.getByRole("img", { name: "Rad" }));
  expect(onStillstand).toHaveBeenCalledTimes(1);
});

// Fund aus dem Review von PR 148: Ohne Übergang meldet der Browser nie, dass das Rad steht (Safari vor 17.2).
test("kennt der Browser linear() nicht, bremst das Rad mit cubic-bezier", () => {
  vi.stubGlobal("CSS", { supports: () => false });
  const runde = {
    nummer: 1,
    kategorie: KATEGORIEN[0],
    song: { id: "", titel: "", interpret: "", jahr: 0 },
    aufgeloest: false,
    beginn: 0,
    abgehaktesFeld: null,
  };
  render(<RadAnsicht runde={runde} />);
  const scheibe = document.querySelector<HTMLElement>(".scheibe")!;
  expect(scheibe.getAttribute("style")).toContain("4.4s cubic-bezier(");
  vi.unstubAllGlobals();
});
