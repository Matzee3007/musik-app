import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import Spielkarte from "@/app/ui/spielkarte";
import { KATEGORIEN } from "@/lib/kategorien";
import { feldSetzen, karteAusteilen } from "@/lib/karte";

const karte = karteAusteilen(
  KATEGORIEN.map((k) => k.id),
  () => 0,
);

afterEach(cleanup);

function felder() {
  return screen.getAllByRole("button", { name: /^Feld / });
}

test("sperrt Felder, die gerade nicht gehen, der Klick kommt trotzdem an", () => {
  const klick = vi.fn();
  render(
    <Spielkarte karte={karte} frei={(i) => i === 0} onFeldKlick={klick} />,
  );
  const gesperrt = felder().filter(
    (f) => f.getAttribute("aria-disabled") === "true",
  );
  expect(gesperrt).toHaveLength(24);
  fireEvent.click(felder()[3]);
  expect(klick).toHaveBeenCalledWith(3);
});

test("hebt die volle Reihe hervor", () => {
  const voll = [0, 1, 2, 3, 4].reduce((k, i) => feldSetzen(k, i, true), karte);
  render(<Spielkarte karte={voll} frei={() => false} onFeldKlick={() => {}} />);
  const bingo = felder().filter((f) => f.dataset.bingo === "true");
  expect(bingo).toEqual(felder().slice(0, 5));
  expect(bingo.every((f) => f.classList.contains("treffer"))).toBe(true);
});

test("ohne volle Reihe ist kein Feld hervorgehoben", () => {
  render(<Spielkarte karte={karte} frei={() => true} onFeldKlick={() => {}} />);
  expect(
    felder().some((f) => f.hasAttribute("aria-disabled") || f.dataset.bingo),
  ).toBe(false);
});

test("ein abgehaktes Feld zeigt den Haken, ein freies keinen", () => {
  render(
    <Spielkarte
      karte={feldSetzen(karte, 2, true)}
      frei={() => true}
      onFeldKlick={() => {}}
    />,
  );
  expect(felder()[2].querySelector("svg")).not.toBeNull();
  expect(felder()[3].querySelector("svg")).toBeNull();
});

test("nur antippbare Felder leuchten, gesperrte und abgehakte nicht", () => {
  render(
    <Spielkarte
      karte={feldSetzen(karte, 0, true)}
      frei={(i) => i <= 2}
      onFeldKlick={() => {}}
    />,
  );
  expect(felder().map((f) => f.classList.contains("frei"))).toEqual([
    false,
    true,
    true,
    ...Array(22).fill(false),
  ]);
});
