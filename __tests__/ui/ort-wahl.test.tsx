import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import OrtWahl from "@/app/ui/ort-wahl";

afterEach(cleanup);

function zeigen() {
  const handler = {
    onTisch: vi.fn(),
    onOnline: vi.fn(),
    onModusAendern: vi.fn(),
  };
  render(<OrtWahl modus="buzzer" {...handler} />);
  return handler;
}

const knopf = (name: string | RegExp) =>
  screen.getByRole<HTMLButtonElement>("button", { name });

test("fragt nach dem Ort", () => {
  zeigen();
  expect(screen.getByRole("heading", { name: "Wo spielt ihr?" })).toBeDefined();
});

test("Am Tisch und Weiter ruft onTisch", () => {
  const { onTisch, onOnline } = zeigen();
  expect(knopf(/^Weiter/).disabled).toBe(true);
  fireEvent.click(knopf(/^Am Tisch/));
  expect(onTisch).not.toHaveBeenCalled();
  fireEvent.click(knopf(/^Weiter/));
  expect(onTisch).toHaveBeenCalledOnce();
  expect(onOnline).not.toHaveBeenCalled();
});

test("Online ohne Namen lässt Weiter aus, mit Namen ruft Weiter onOnline", () => {
  const { onOnline, onTisch } = zeigen();
  expect(screen.queryByLabelText("Dein Name")).toBeNull();
  fireEvent.click(knopf(/^Online/));
  expect(knopf(/^Online/).getAttribute("aria-pressed")).toBe("true");
  expect(knopf(/^Weiter/).disabled).toBe(true);
  fireEvent.change(screen.getByLabelText("Dein Name"), {
    target: { value: "  Sam " },
  });
  fireEvent.click(knopf(/^Weiter/));
  expect(onOnline).toHaveBeenCalledWith("Sam");
  expect(onTisch).not.toHaveBeenCalled();
});

test("← Zurück ruft onModusAendern", () => {
  const { onModusAendern } = zeigen();
  fireEvent.click(knopf("← Zurück"));
  expect(onModusAendern).toHaveBeenCalledOnce();
});

test("genau ein Hauptknopf", () => {
  zeigen();
  expect(document.querySelectorAll(".haupt-knopf")).toHaveLength(1);
});
