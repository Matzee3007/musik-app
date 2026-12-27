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

// Funde aus dem Review von PR 149.
test("nennt Ollama die Fähigkeiten nicht in der Liste, fragt die App je Modell nach", async () => {
  const abruf = vi.fn<Abruf>(async (url, init) => {
    if (url.endsWith("/api/tags")) {
      return antwort({ models: [{ name: "alt:9b" }, { name: "klein" }] });
    }
    const { model } = JSON.parse(init!.body as string);
    return antwort({
      capabilities: model === "alt:9b" ? ["completion", "tools"] : [],
    });
  });
  expect(await kiPruefen(2_000, abruf)).toEqual({
    art: "bereit",
    modelle: ["alt:9b"],
  });
  expect(abruf.mock.calls[1][0]).toBe("http://127.0.0.1:11434/api/show");
});

test("Modelle aus der Cloud zählen nicht, versprochen ist eine KI auf dem eigenen Rechner", async () => {
  const abruf = async () =>
    antwort({
      models: [
        { ...modell("gross:cloud", "tools"), remote_host: "https://x.test" },
        modell("a:9b", "tools"),
      ],
    });
  expect(await kiPruefen(2_000, abruf)).toEqual({
    art: "bereit",
    modelle: ["a:9b"],
  });
});

test("die Frist gilt für die Anfrage", async () => {
  const zeitlimit = vi.spyOn(AbortSignal, "timeout");
  await kiPruefen(1_234, async () => antwort({ models: [] }));
  expect(zeitlimit).toHaveBeenCalledWith(1_234);
  zeitlimit.mockRestore();
});
