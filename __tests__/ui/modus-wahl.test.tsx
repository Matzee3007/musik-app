import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import ModusWahl from "@/app/ui/modus-wahl";

afterEach(cleanup);

function zeigen() {
  const handler = { onWaehlen: vi.fn(), onZurueck: vi.fn() };
  render(<ModusWahl zurueck="Abmelden" {...handler} />);
  return handler;
}

test("zeigt Überschrift und je Modus eine Karte mit Erklärung", () => {
  zeigen();
  expect(
    screen.getByRole("heading", { name: "Wie wollt ihr spielen?" }),
  ).toBeDefined();
  expect(
    screen.getByRole("button", { name: /Klassisch/ }).textContent,
  ).toContain("hakt selbst ab");
  expect(screen.getByRole("button", { name: /Buzzer/ }).textContent).toContain(
    "30 Sekunden je Song",
  );
});

test("ein Klick auf eine Karte wählt ihren Modus", () => {
  const { onWaehlen } = zeigen();
  fireEvent.click(screen.getByRole("button", { name: /Buzzer/ }));
  expect(onWaehlen).toHaveBeenLastCalledWith("buzzer");
  fireEvent.click(screen.getByRole("button", { name: /Klassisch/ }));
  expect(onWaehlen).toHaveBeenLastCalledWith("normal");
});

test("der Knopf unten trägt den übergebenen Text und ruft onZurueck", () => {
  const { onZurueck } = zeigen();
  fireEvent.click(screen.getByRole("button", { name: "Abmelden" }));
  expect(onZurueck).toHaveBeenCalledOnce();
});
