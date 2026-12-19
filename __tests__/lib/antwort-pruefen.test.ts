import { afterEach, describe, expect, test, vi } from "vitest";
import { textAntwortBewerten } from "@/lib/ki/antwort-pruefen";

describe("gesprochene Antwort bewerten", () => {
  test("gleiche Antwort trotz Großschreibung und Zeichensetzung ist richtig", () => {
    expect(textAntwortBewerten("don't stop me now!", "Don't Stop Me Now")).toBe(
      "richtig",
    );
  });

  test("Umlaute und Akzente entscheiden nicht über die Schreibweise", () => {
    expect(textAntwortBewerten("Beyoncé", "Beyonce")).toBe("richtig");
  });

  test("ähnliche Transkription wird der Gruppe zur Entscheidung vorgelegt", () => {
    expect(textAntwortBewerten("Bohime in Rhapsody", "Bohemian Rhapsody")).toBe(
      "strittig",
    );
  });

  test("eine klar abweichende Antwort ist falsch", () => {
    expect(textAntwortBewerten("Hotel California", "Bohemian Rhapsody")).toBe(
      "falsch",
    );
  });

  test("eine leere Transkription wird nicht als falsche Antwort gewertet", () => {
    expect(textAntwortBewerten("", "Bohemian Rhapsody")).toBe("strittig");
  });

  test("Jahr ±3 akzeptiert eine Jahreszahl innerhalb der Spanne", () => {
    expect(textAntwortBewerten("1975", "1972 bis 1978", "jahrPlusMinus3")).toBe(
      "richtig",
    );
  });

  test("Jahr ±3 akzeptiert beide Grenzen der Spanne", () => {
    expect(textAntwortBewerten("1972", "1972 bis 1978", "jahrPlusMinus3")).toBe(
      "richtig",
    );
    expect(textAntwortBewerten("1978", "1972 bis 1978", "jahrPlusMinus3")).toBe(
      "richtig",
    );
  });

  test("Jahr ±3 lehnt eine Jahreszahl außerhalb der Spanne ab", () => {
    expect(textAntwortBewerten("1980", "1972 bis 1978", "jahrPlusMinus3")).toBe(
      "falsch",
    );
  });

  test("Jahrzehnt akzeptiert die Kurzform ohne Jahrhundert", () => {
    expect(textAntwortBewerten("70er", "1970er", "jahrzehnt")).toBe("richtig");
  });

  test("Jahrzehnt lehnt ein anderes Jahrzehnt ab", () => {
    expect(textAntwortBewerten("80er", "1970er", "jahrzehnt")).toBe("falsch");
  });
});

describe("Antwort im ganzen Satz", () => {
  test.each([
    ["Die 80er", "1980er", "jahrzehnt", "richtig"],
    ["Das waren die 1980er-Jahre.", "1980er", "jahrzehnt", "richtig"],
    ["Das war 1975.", "1975", "jahr", "richtig"],
    ["Ich glaube, 1976", "1972 bis 1978", "jahrPlusMinus3", "richtig"],
    ["Das ist Queen", "Queen", "interpret", "richtig"],
    ["Ich glaube, das ist von Queen", "Queen", "interpret", "richtig"],
    // Die Lösung kommt vor, aber mit unbekanntem Drumherum: Die Gruppe entscheidet.
    ["Queen oder Abba", "Queen", "interpret", "strittig"],
  ] as const)(
    "%s bei %s (%s) ist %s",
    (antwort, loesung, kategorie, urteil) => {
      expect(textAntwortBewerten(antwort, loesung, kategorie)).toBe(urteil);
    },
  );
});

describe("Zahlen zählen genau, nicht ähnlich", () => {
  test.each([
    ["1976", "1975", "jahr", "falsch"],
    ["1970er", "1980er", "jahrzehnt", "falsch"],
    ["1880er", "1980er", "jahrzehnt", "falsch"],
    // Keine oder mehrere Zahlen erkannt: Die Gruppe entscheidet.
    ["neunzehnhundertfünfundsiebzig", "1975", "jahr", "strittig"],
    ["1975 oder 1976", "1975", "jahr", "strittig"],
    ["achtziger Jahre", "1980er", "jahrzehnt", "strittig"],
  ] as const)(
    "%s bei %s (%s) ist %s",
    (antwort, loesung, kategorie, urteil) => {
      expect(textAntwortBewerten(antwort, loesung, kategorie)).toBe(urteil);
    },
  );
});

describe("Sprachmodell laden", () => {
  afterEach(() => {
    vi.doUnmock("@huggingface/transformers");
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  // Prüft eine Antwort mit nachgebautem Modell und Audio, liefert die Geräte, mit denen das Laden versucht wurde.
  async function geraete(gpu: unknown, webgpuLaedt = true) {
    vi.resetModules();
    const versucht: string[] = [];
    vi.doMock("@huggingface/transformers", () => ({
      pipeline: async (_a: string, _m: string, o: { device: string }) => {
        versucht.push(o.device);
        if (o.device === "webgpu" && !webgpuLaedt) throw new Error("kein GPU");
        return async () => ({ text: "Queen" });
      },
    }));
    vi.stubGlobal("navigator", gpu ? { gpu } : {});
    vi.stubGlobal(
      "AudioContext",
      class {
        decodeAudioData = async () => ({ duration: 1 });
        close = async () => {};
      },
    );
    vi.stubGlobal(
      "OfflineAudioContext",
      class {
        createBufferSource = () => ({ connect() {}, start() {} });
        startRendering = async () => ({
          getChannelData: () => new Float32Array(1),
        });
      },
    );
    const { antwortPruefen } = await import("@/lib/ki/antwort-pruefen");
    const { urteil } = await antwortPruefen(
      { arrayBuffer: async () => new ArrayBuffer(0) } as Blob,
      "Queen",
      "interpret",
    );
    expect(urteil).toBe("richtig");
    return versucht;
  }

  const adapter = (...features: string[]) => ({
    requestAdapter: async () => ({ features: new Set(features) }),
  });

  test("mit passender Grafikkarte über WebGPU", async () => {
    expect(await geraete(adapter("shader-f16"))).toEqual(["webgpu"]);
  });

  test("ohne shader-f16, ohne Adapter und ohne WebGPU über den Prozessor", async () => {
    expect(await geraete(adapter())).toEqual(["wasm"]);
    expect(await geraete({ requestAdapter: async () => null })).toEqual([
      "wasm",
    ]);
    expect(await geraete(null)).toEqual(["wasm"]);
  });

  test("scheitert WebGPU beim Laden, übernimmt der Prozessor", async () => {
    expect(await geraete(adapter("shader-f16"), false)).toEqual([
      "webgpu",
      "wasm",
    ]);
  });
});
