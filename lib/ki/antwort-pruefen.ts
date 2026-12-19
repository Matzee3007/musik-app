import type { BuzzerUrteil } from "@/lib/buzzer";
import type { KategorieId } from "@/lib/kategorien";

function vereinheitlichen(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/&/g, " und ")
    .replace(/[^\p{Letter}\p{Number}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function abstand(a: readonly string[], b: readonly string[]): number {
  let vorher = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const aktuell = [i];
    for (let j = 1; j <= b.length; j++) {
      aktuell[j] = Math.min(
        aktuell[j - 1] + 1,
        vorher[j] + 1,
        vorher[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    vorher = aktuell;
  }
  return vorher[b.length];
}

// Was vor der eigentlichen Antwort stehen darf, nach vereinheitlichen().
const EINLEITUNG =
  /^(?:(?:ich (?:glaube|denke|sage)|das|es|ist|war|waren|sind|von) )+/;

// Jahreszahlen und Jahrzehnte im Satz suchen und genau vergleichen: 1976 ist 1975 nicht "ähnlich".
// null: keine Zahlenkategorie. Ohne eindeutige Zahl entscheidet die Gruppe.
function zahlBewerten(
  antwort: string,
  erwartet: string,
  kategorie?: KategorieId,
): BuzzerUrteil | null {
  if (kategorie === "jahrzehnt") {
    const lesen = (wert: string) => [
      ...wert.matchAll(/\b(18|19|20)?(\d0) ?er\b/g),
    ];
    const genannt = lesen(antwort);
    const [gesucht] = lesen(erwartet);
    if (genannt.length !== 1 || !gesucht) return "strittig";
    const [, jahrhundert, jahrzehnt] = genannt[0];
    return jahrzehnt === gesucht[2] &&
      (!jahrhundert || jahrhundert === gesucht[1])
      ? "richtig"
      : "falsch";
  }
  if (kategorie === "jahr" || kategorie === "jahrPlusMinus3") {
    const jahre = antwort.match(/\b\d{4}\b/g);
    const grenzen = erwartet.match(/\b\d{4}\b/g);
    if (jahre?.length !== 1 || !grenzen) return "strittig";
    const jahr = Number(jahre[0]);
    return jahr >= Number(grenzen[0]) && jahr <= Number(grenzen.at(-1))
      ? "richtig"
      : "falsch";
  }
  return null;
}

export function textAntwortBewerten(
  transkript: string,
  loesung: string,
  kategorie?: KategorieId,
): BuzzerUrteil {
  const antwort = vereinheitlichen(transkript);
  const erwartet = vereinheitlichen(loesung);
  if (!antwort || !erwartet) return "strittig";
  if (antwort === erwartet) return "richtig";

  const zahl = zahlBewerten(antwort, erwartet, kategorie);
  if (zahl) return zahl;

  if (antwort.replace(EINLEITUNG, "") === erwartet) return "richtig";
  if (` ${antwort} `.includes(` ${erwartet} `)) return "strittig";

  const a = Array.from(antwort);
  const b = Array.from(erwartet);
  const aehnlichkeit = 1 - abstand(a, b) / Math.max(a.length, b.length);
  return aehnlichkeit >= 0.7 ? "strittig" : "falsch";
}

export type PruefFortschritt = "modell" | "antwort";

type Transkribierer = (audio: Float32Array) => Promise<string>;

let modell: Promise<Transkribierer> | null = null;

// navigator.gpu allein genügt nicht: Das Modell (fp16) braucht eine Grafikkarte mit shader-f16.
async function webgpuMoeglich(): Promise<boolean> {
  const { gpu } = navigator as unknown as {
    gpu?: {
      requestAdapter(): Promise<{ features: ReadonlySet<string> } | null>;
    };
  };
  const adapter = await gpu?.requestAdapter().catch(() => null);
  return adapter?.features.has("shader-f16") ?? false;
}

async function modellLaden(): Promise<Transkribierer> {
  const { pipeline } = await import("@huggingface/transformers");
  const laden = (device: "webgpu" | "wasm") =>
    pipeline("automatic-speech-recognition", "onnx-community/whisper-base", {
      device,
      dtype: device === "webgpu" ? "fp16" : "q8",
    });
  const transkribieren = (await webgpuMoeglich())
    ? await laden("webgpu").catch(() => laden("wasm"))
    : await laden("wasm");
  return async (audio) => {
    const ergebnis = await transkribieren(audio, {
      sampling_rate: 16_000,
      language: "german",
      task: "transcribe",
    });
    return Array.isArray(ergebnis) ? (ergebnis[0]?.text ?? "") : ergebnis.text;
  };
}

function whisperLaden(): Promise<Transkribierer> {
  modell ??= modellLaden().catch((fehler: unknown) => {
    modell = null;
    throw fehler;
  });
  return modell;
}

async function audioInMono16Khz(audio: Blob): Promise<Float32Array> {
  const decoder = new AudioContext();
  try {
    const quelle = await decoder.decodeAudioData(await audio.arrayBuffer());
    const laenge = Math.ceil(quelle.duration * 16_000);
    const ziel = new OfflineAudioContext(1, laenge, 16_000);
    const spur = ziel.createBufferSource();
    spur.buffer = quelle;
    spur.connect(ziel.destination);
    spur.start();
    return (await ziel.startRendering()).getChannelData(0);
  } finally {
    await decoder.close();
  }
}

export async function antwortPruefen(
  audio: Blob,
  loesung: string,
  kategorie: KategorieId,
  beiFortschritt?: (fortschritt: PruefFortschritt) => void,
): Promise<{ urteil: BuzzerUrteil; transkript: string }> {
  beiFortschritt?.("modell");
  const transkribieren = await whisperLaden();
  const daten = await audioInMono16Khz(audio);
  beiFortschritt?.("antwort");
  const transkript = await transkribieren(daten);
  return {
    urteil: textAntwortBewerten(transkript, loesung, kategorie),
    transkript,
  };
}
