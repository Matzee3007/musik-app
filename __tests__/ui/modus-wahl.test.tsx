import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import ModusWahl from "@/app/ui/modus-wahl";

afterEach(cleanup);

function zeigen() {
  const handler = { onWaehlen: vi.fn(), onZurueck: vi.fn() };
  render(<ModusWahl zurueck="Abmelden" {...handler} />);
  return handler;
}

const knopf = (name: string | RegExp) =>
  screen.getByRole<HTMLButtonElement>("button", { name });

test("zeigt Überschrift und je Modus eine Karte mit Erklärung", () => {
  zeigen();
  expect(
    screen.getByRole("heading", { name: "Wähle einen Modus" }),
  ).toBeDefined();
  expect(knopf(/^Klassisch/).textContent).toContain("Alle raten gleichzeitig");
  expect(knopf(/^Buzzer/).textContent).toContain("30 Sekunden je Song");
  expect(knopf(/^Buzzer/).textContent).toContain("Mikrofon");
});

test("Klick auf eine Karte wählt sie, erst Weiter ruft onWaehlen", () => {
  const { onWaehlen } = zeigen();
  fireEvent.click(knopf(/^Buzzer/));
  expect(knopf(/^Buzzer/).getAttribute("aria-pressed")).toBe("true");
  expect(knopf(/^Klassisch/).getAttribute("aria-pressed")).toBe("false");
  expect(onWaehlen).not.toHaveBeenCalled();
  fireEvent.click(knopf(/^Weiter/));
  expect(onWaehlen).toHaveBeenCalledWith("buzzer");
});

test("ohne Wahl ist Weiter aus", () => {
  zeigen();
  expect(knopf(/^Weiter/).disabled).toBe(true);
});

test("genau ein Hauptknopf, und er heißt Weiter", () => {
  zeigen();
  const haupt = document.querySelectorAll(".haupt-knopf");
  expect(haupt).toHaveLength(1);
  expect(haupt[0].textContent).toMatch(/^Weiter/);
});

test("der Link trägt den übergebenen Text und ruft onZurueck", () => {
  const { onZurueck } = zeigen();
  fireEvent.click(knopf("← Abmelden"));
  expect(onZurueck).toHaveBeenCalledOnce();
});
