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

test("fragt nach dem Ort und nennt den gewählten Modus", () => {
  zeigen();
  expect(screen.getByRole("heading", { name: "Wo spielt ihr?" })).toBeDefined();
  expect(
    screen.getByRole("button", { name: "Modus ändern" }).parentElement!
      .textContent,
  ).toContain("Seite B, Buzzer");
});

test("Am Tisch ruft onTisch", () => {
  const { onTisch } = zeigen();
  fireEvent.click(knopf(/^Am Tisch/));
  expect(onTisch).toHaveBeenCalledOnce();
});

test("Online fragt nach dem Namen, Online-Raum eröffnen erst mit gültigem Namen", () => {
  const { onOnline } = zeigen();
  expect(screen.queryByLabelText("Dein Name")).toBeNull();
  fireEvent.click(knopf(/^Online/));
  expect(knopf("Online-Raum eröffnen").disabled).toBe(true);
  fireEvent.change(screen.getByLabelText("Dein Name"), {
    target: { value: "  Sam " },
  });
  fireEvent.click(knopf("Online-Raum eröffnen"));
  expect(onOnline).toHaveBeenCalledWith("Sam");
});

test("ändern ruft onModusAendern", () => {
  const { onModusAendern } = zeigen();
  fireEvent.click(knopf("Modus ändern"));
  expect(onModusAendern).toHaveBeenCalledOnce();
});

test("Ort-Wahl nummeriert 01 und 02", () => {
  zeigen();
  expect(knopf(/^Am Tisch/).closest("li")!.textContent).toMatch(/^01/);
  expect(knopf(/^Online/).closest("li")!.textContent).toMatch(/^02/);
});
