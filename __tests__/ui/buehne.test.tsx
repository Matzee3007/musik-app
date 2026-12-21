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
  fireEvent.change(screen.getByLabelText("Raum-Code"), {
    target: { value: "ab cd" },
  });
  fireEvent.click(knopf("Beitreten"));
  expect(onBeitreten).toHaveBeenCalledWith("ABCD");
});

test("ohne Supabase entfällt Mitspielen, ein Hinweis erklärt warum", () => {
  zeigen(false);
  expect(screen.queryByLabelText("Raum-Code")).toBeNull();
  expect(
    screen.getByText(
      "Supabase ist hier nicht eingerichtet, gespielt wird ohne Raum.",
    ),
  ).toBeDefined();
  expect(knopf("Demo starten").disabled).toBe(false);
});
