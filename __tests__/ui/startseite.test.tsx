import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import Startseite from "@/app/ui/startseite";
import { STANDARD_SPIELART } from "@/lib/raum/spielart";

afterEach(cleanup);

function zeigen(props: Partial<Parameters<typeof Startseite>[0]> = {}) {
  const handler = {
    onSpielart: vi.fn(),
    onEroeffnen: vi.fn(),
    onZurueckInRaum: vi.fn(),
    onDemo: vi.fn(),
    onBeitreten: vi.fn(),
  };
  render(
    <Startseite
      spielart={STANDARD_SPIELART}
      angemeldet={false}
      anmeldenAus={false}
      themenlisteGeht
      {...handler}
      {...props}
    />,
  );
  return handler;
}

const knopf = (name: string) =>
  screen.getByRole<HTMLButtonElement>("button", { name });
const wahl = (name: RegExp) =>
  screen.getByRole<HTMLInputElement>("radio", { name });

test("Modus und Ort stehen mit Erklärung zur Wahl, die aktuelle ist markiert", () => {
  zeigen({ spielart: { modus: "buzzer", online: false } });
  expect(wahl(/^Buzzer-Modus.*Wer zuerst buzzert/).checked).toBe(true);
  expect(wahl(/^Klassisches Bingo.*Alle raten/).checked).toBe(false);
  expect(wahl(/^Lokaler Modus.*Laptop/).checked).toBe(true);
  expect(wahl(/^Online-Modus.*eigenen Rechner/).checked).toBe(false);
});

test("eine Wahl ändert nur ihren Teil der Spielart", () => {
  const { onSpielart, onEroeffnen } = zeigen();
  fireEvent.click(wahl(/^Buzzer-Modus/));
  expect(onSpielart).toHaveBeenLastCalledWith({
    modus: "buzzer",
    online: false,
  });
  fireEvent.click(wahl(/^Online-Modus/));
  expect(onSpielart).toHaveBeenLastCalledWith({
    modus: "normal",
    online: true,
  });
  expect(onEroeffnen).not.toHaveBeenCalled();
});

test("Mit Spotify eröffnen und die Demo rufen ihre Handler", () => {
  const { onEroeffnen, onDemo } = zeigen();
  fireEvent.click(knopf("Mit Spotify eröffnen"));
  fireEvent.click(knopf("Demo ohne Spotify"));
  expect(onEroeffnen).toHaveBeenCalledOnce();
  expect(onDemo).toHaveBeenCalledOnce();
});

test("schon angemeldet heißt der Knopf Raum eröffnen", () => {
  const { onEroeffnen } = zeigen({ angemeldet: true });
  fireEvent.click(knopf("Raum eröffnen"));
  expect(onEroeffnen).toHaveBeenCalledOnce();
});

test("mit offenem Raum führt der Knopf zurück, ohne Demo", () => {
  const { onZurueckInRaum, onEroeffnen } = zeigen({
    offenerRaum: { code: "QTSA", da: 3 },
    anmeldenAus: true,
  });
  expect(screen.getByText("Raum QTSA bleibt offen, 3 sind da.")).toBeDefined();
  expect(
    screen.queryByRole("button", { name: "Demo ohne Spotify" }),
  ).toBeNull();
  fireEvent.click(knopf("Zurück in den Raum"));
  expect(onZurueckInRaum).toHaveBeenCalledOnce();
  expect(onEroeffnen).not.toHaveBeenCalled();
});

test("anmeldenAus schaltet nur das Eröffnen aus", () => {
  zeigen({ anmeldenAus: true });
  expect(knopf("Mit Spotify eröffnen").disabled).toBe(true);
  expect(knopf("Demo ohne Spotify").disabled).toBe(false);
});

test("genau ein Hauptknopf", () => {
  zeigen();
  expect(
    [...document.querySelectorAll(".haupt-knopf")].map((k) => k.textContent),
  ).toEqual(["Mit Spotify eröffnen"]);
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

test("die Themenliste steht nur im Text, wenn sie hier geht", () => {
  zeigen();
  expect(screen.getByText(/eigene Spotify-Playlists oder eine Themenliste/));
  cleanup();
  zeigen({ themenlisteGeht: false });
  expect(screen.getByText(/eigene Spotify-Playlists/)).toBeDefined();
  expect(screen.queryByText(/Themenliste/)).toBeNull();
});

test("ohne Supabase: keine Wahl, kein Code-Feld, ein Hinweis, die Demo geht", () => {
  zeigen({ spielart: null });
  expect(screen.queryAllByRole("radio")).toHaveLength(0);
  expect(screen.queryByLabelText("Raum-Code")).toBeNull();
  expect(
    screen.getByText(
      "Supabase ist hier nicht eingerichtet, gespielt wird ohne Raum.",
    ),
  ).toBeDefined();
  expect(knopf("Mit Spotify anmelden").disabled).toBe(false);
  expect(knopf("Demo ohne Spotify").disabled).toBe(false);
});
