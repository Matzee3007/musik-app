import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import Buehne from "@/app/ui/buehne";

afterEach(cleanup);

function zeigen(supabase = true, anmeldenAus = false) {
  const handler = {
    onAnmelden: vi.fn(),
    onDemo: vi.fn(),
    onBeitreten: vi.fn(),
  };
  render(<Buehne supabase={supabase} anmeldenAus={anmeldenAus} {...handler} />);
  return handler;
}

const knopf = (name: string) =>
  screen.getByRole<HTMLButtonElement>("button", { name });

test("ohne Raum-Knöpfe: Der Raum entsteht erst nach Modus und Ort (ADR 0013)", () => {
  zeigen();
  expect(screen.queryByRole("button", { name: "Am Tisch spielen" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Online spielen" })).toBeNull();
});

test("Mit Spotify anmelden und Demo starten rufen ihre Handler", () => {
  const { onAnmelden, onDemo } = zeigen();
  fireEvent.click(knopf("Mit Spotify anmelden"));
  fireEvent.click(knopf("Demo starten"));
  expect(onAnmelden).toHaveBeenCalledOnce();
  expect(onDemo).toHaveBeenCalledOnce();
});

test("anmeldenAus schaltet nur Anmelden aus", () => {
  zeigen(true, true);
  expect(knopf("Mit Spotify anmelden").disabled).toBe(true);
  expect(knopf("Demo starten").disabled).toBe(false);
});

test("Beitreten ist erst mit gültigem Code an und ruft onBeitreten", () => {
  const { onBeitreten } = zeigen();
  expect(knopf("Beitreten").disabled).toBe(true);
  fireEvent.change(screen.getByLabelText("Raum-Code vom DJ"), {
    target: { value: "ab cd" },
  });
  fireEvent.click(knopf("Beitreten"));
  expect(onBeitreten).toHaveBeenCalledWith("ABCD");
});

test("Startseite zeigt Auflegen, Mitspielen und Ausprobieren als Überschriften", () => {
  zeigen();
  for (const name of ["Auflegen", "Mitspielen", "Ausprobieren"]) {
    expect(screen.getByRole("heading", { level: 2, name })).toBeDefined();
  }
});

test("Code-Feld heißt Raum-Code vom DJ, mit Platzhalter ABCD", () => {
  zeigen();
  const feld = screen.getByLabelText<HTMLInputElement>("Raum-Code vom DJ");
  expect(feld.placeholder).toBe("ABCD");
});

test("die Kategorien stehen mit Beispiel da, aus den Daten der Kategorien", () => {
  zeigen();
  expect(screen.getByText("1992 bis 1998")).toBeDefined();
  expect(screen.getByText("Jahr ±3")).toBeDefined();
});

test("ohne Supabase ist Beitreten aus und der Hinweis steht da", () => {
  zeigen(false);
  const feld = screen.getByLabelText<HTMLInputElement>("Raum-Code vom DJ");
  fireEvent.change(feld, { target: { value: "ABCD" } });
  expect(feld.disabled).toBe(true);
  expect(knopf("Beitreten").disabled).toBe(true);
  expect(
    screen.getByText(
      "Supabase ist hier nicht eingerichtet, gespielt wird ohne Raum.",
    ),
  ).toBeDefined();
  expect(knopf("Demo starten").disabled).toBe(false);
});
