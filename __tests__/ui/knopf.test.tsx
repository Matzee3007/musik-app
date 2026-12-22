import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import Knopf from "@/app/ui/knopf";

afterEach(cleanup);

test("Knopf meldet Klick und ist deaktiviert ohne Klick", () => {
  const klick = vi.fn();
  const { rerender } = render(<Knopf onClick={klick}>Rad drehen</Knopf>);
  fireEvent.click(screen.getByRole("button", { name: "Rad drehen" }));
  expect(klick).toHaveBeenCalledTimes(1);
  rerender(
    <Knopf onClick={klick} disabled>
      Rad drehen
    </Knopf>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Rad drehen" }));
  expect(klick).toHaveBeenCalledTimes(1);
});

test("Knopf ist eckig und mindestens 48 px hoch (ADR 0014)", () => {
  render(<Knopf onClick={() => {}}>Demo starten</Knopf>);
  const klassen = screen.getByRole("button").className.split(" ");
  expect(klassen).toContain("rounded-[4px]");
  expect(klassen).toContain("min-h-12");
});

// ADR 0015: Gefüllt weiß ist nur der HauptKnopf der Spalte. Knopf bleibt für Nebenaktionen mit Rahmen.
test("Knopf ist nie gefüllt und hat den Fokusrahmen fokus mit 3 px", () => {
  render(<Knopf onClick={() => {}}>Richtig</Knopf>);
  const klassen = screen.getByRole("button").className.split(" ");
  expect(klassen).not.toContain("bg-akzent");
  expect(klassen).not.toContain("haupt-knopf");
  expect(klassen).toContain("outline-fokus");
  expect(klassen).toContain("focus-visible:outline-3");
});
