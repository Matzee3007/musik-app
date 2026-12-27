import { beforeEach, expect, test, vi } from "vitest";
import { antwort } from "../../hilfen/antwort";
import type { Abruf } from "@/lib/spotify/abruf";
import {
  kiPruefen,
  modellGemerkt,
  modellMerken,
  modellWaehlen,
} from "@/lib/themenliste/ki";

beforeEach(() => localStorage.clear());

const modell = (name: string, ...capabilities: string[]) => ({
  name,
  capabilities,
});

test("bereit mit allen Modellen, die Werkzeuge nutzen können", async () => {
  const abruf = vi.fn<Abruf>(async () =>
    antwort({
      models: [
        modell("a:9b", "completion", "tools"),
        modell("b:270m", "completion"),
        modell("c:4b", "tools"),
        // Ältere Ollama-Fassungen nennen keine Fähigkeiten.
        { name: "d" },
      ],
    }),
  );
  expect(await kiPruefen(2_000, abruf)).toEqual({
    art: "bereit",
    modelle: ["a:9b", "c:4b"],
  });
  expect(abruf.mock.calls[0][0]).toBe("http://127.0.0.1:11434/api/tags");
  expect(abruf.mock.calls[0][1]?.signal).toBeInstanceOf(AbortSignal);
});

test("läuft Ollama ohne passendes Modell, fehlt nur das Modell", async () => {
  for (const models of [[], [modell("b", "completion")]]) {
    expect(await kiPruefen(2_000, async () => antwort({ models }))).toEqual({
      art: "modell-fehlt",
    });
  }
});

test.each([
  ["Ollama aus oder Seite nicht freigegeben", new TypeError("Failed to fetch")],
  ["Zeitlimit", new DOMException("timeout", "TimeoutError")],
])("keine Verbindung: %s", async (_, fehler) => {
  const abruf = async () => {
    throw fehler;
  };
  expect(await kiPruefen(2_000, abruf)).toEqual({ art: "keine-verbindung" });
});

test("lehnt Ollama ab (403), ist das keine Verbindung", async () => {
  expect(await kiPruefen(2_000, async () => antwort({}, 403))).toEqual({
    art: "keine-verbindung",
  });
});

test("die gemerkte Wahl gilt, solange es das Modell noch gibt", () => {
  expect(modellGemerkt()).toBeNull();
  expect(modellWaehlen(["a", "b"])).toBe("a");
  modellMerken("b");
  expect(modellGemerkt()).toBe("b");
  expect(modellWaehlen(["a", "b"])).toBe("b");
  expect(modellWaehlen(["a", "c"])).toBe("a");
});
