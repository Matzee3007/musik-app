import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import KiAnleitung from "@/app/ui/ki-anleitung";
import { modellGemerkt, type KiStand } from "@/lib/themenliste/ki";

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const BEREIT: KiStand = { art: "bereit", modelle: ["a:9b", "b:4b"] };

function anleitung(p: { start?: KiStand; stand?: KiStand } = {}) {
  const antwort = Promise.withResolvers<KiStand>();
  const pruefen = vi.fn(() => antwort.promise);
  const onWeiter = vi.fn();
  render(
    <KiAnleitung
      start={p.start}
      pruefen={pruefen}
      onWeiter={onWeiter}
      onZurueck={() => {}}
      zeigen={({ tafel, fuss }) => (
        <>
          {tafel}
          {fuss}
        </>
      )}
    />,
  );
  return {
    pruefen,
    onWeiter,
    antworten: (stand: KiStand) => act(async () => antwort.resolve(stand)),
  };
}
const knopf = (name: string) =>
  screen.getByRole<HTMLButtonElement>("button", { name });
const hauptKnopf = () => document.querySelector(".haupt-knopf")!.textContent;

test("prüft erst nach dem Klick, solange ist der Knopf aus", async () => {
  const { pruefen, antworten } = anleitung();
  expect(pruefen).not.toHaveBeenCalled();
  fireEvent.click(knopf("Verbindung prüfen"));
  expect(pruefen).toHaveBeenCalledOnce();
  expect(knopf("Verbindung prüfen").disabled).toBe(true);
  expect(screen.getByText("Fragt Chrome? Wähl „Zulassen“.")).toBeDefined();
  await antworten({ art: "keine-verbindung" });
  expect(hauptKnopf()).toBe("Nochmal prüfen");
  expect(screen.getByRole("alert").textContent).toMatch(/^Keine Verbindung/);
  expect(
    screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent),
  ).toEqual([
    "Läuft Ollama?",
    "KI-Modell laden",
    "Ist diese Seite freigegeben?",
    "Hast du in Chrome „Zulassen“ gewählt?",
  ]);
});

test("fehlt ein passendes Modell, zeigt die Meldung auf Schritt 2", () => {
  anleitung({ start: { art: "modell-fehlt" } });
  expect(screen.getByRole("alert").textContent).toMatch(/Schritt 2/);
  expect(
    screen.getByRole("heading", { name: "Es fehlt ein passendes Modell." }),
  ).toBeDefined();
  expect(
    screen.getByRole("link", { name: "Modelle" }).getAttribute("href"),
  ).toBe("https://ollama.com/search?c=tools");
});

test("bereit: Der DJ wählt eins seiner Modelle, die Wahl bleibt gemerkt", async () => {
  const { onWeiter, antworten } = anleitung();
  fireEvent.click(knopf("Verbindung prüfen"));
  await antworten(BEREIT);
  const wahl = screen.getByRole<HTMLSelectElement>("combobox", {
    name: "KI-Modell",
  });
  expect([...wahl.options].map((o) => o.value)).toEqual(["a:9b", "b:4b"]);
  expect(wahl.value).toBe("a:9b");
  fireEvent.change(wahl, { target: { value: "b:4b" } });
  fireEvent.click(knopf("Thema eingeben"));
  expect(onWeiter).toHaveBeenCalledWith("b:4b");
  expect(modellGemerkt()).toBe("b:4b");
});

test("die Freigabe nennt nur diese Seite, für Mac und Windows, und lässt sich kopieren", async () => {
  const writeText = vi.fn(async () => {});
  vi.stubGlobal("navigator", { userAgent: "Mac", clipboard: { writeText } });
  anleitung();
  const { origin } = window.location;
  const kopieren = () => act(async () => fireEvent.click(knopf("Kopieren")));
  await kopieren();
  expect(writeText).toHaveBeenLastCalledWith(
    `launchctl setenv OLLAMA_ORIGINS "${origin}"`,
  );
  expect(knopf("Kopiert")).toBeDefined();
  fireEvent.click(screen.getByRole("radio", { name: "Windows" }));
  await kopieren();
  expect(writeText).toHaveBeenLastCalledWith(`setx OLLAMA_ORIGINS "${origin}"`);
});

test("auf einem Windows-PC steht gleich die Anleitung für Windows", () => {
  vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 (Windows NT 10.0)" });
  anleitung();
  expect(
    screen.getByRole<HTMLInputElement>("radio", { name: "Windows" }).checked,
  ).toBe(true);
});

test("im Internet empfiehlt ein anderer Browser als Chrome den Wechsel", () => {
  const hinweis = /Öffne die Seite am besten in Chrome/;
  anleitung();
  expect(screen.queryByText(hinweis)).toBeNull();
  cleanup();
  vi.stubGlobal("location", { protocol: "https:", origin: "https://x.test" });
  anleitung();
  expect(screen.getByText(hinweis)).toBeDefined();
  expect(hauptKnopf()).toBe("Trotzdem prüfen");
  cleanup();
  vi.stubGlobal("navigator", { userAgent: "Mac", userAgentData: {} });
  anleitung();
  expect(screen.queryByText(hinweis)).toBeNull();
});

test("die Prüfung wartet 60 Sekunden, solange der DJ die Frage von Chrome liest", async () => {
  const zeitlimit = vi.spyOn(AbortSignal, "timeout");
  vi.stubGlobal(
    "fetch",
    vi.fn(() => new Promise(() => {})),
  );
  render(
    <KiAnleitung
      onWeiter={() => {}}
      onZurueck={() => {}}
      zeigen={({ fuss }) => fuss}
    />,
  );
  fireEvent.click(knopf("Verbindung prüfen"));
  expect(zeitlimit).toHaveBeenCalledWith(60_000);
  zeitlimit.mockRestore();
});
