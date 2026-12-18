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

export function textAntwortBewerten(
  transkript: string,
  loesung: string,
  kategorie?: KategorieId,
): BuzzerUrteil {
  const antwort = vereinheitlichen(transkript);
  const erwartet = vereinheitlichen(loesung);
  if (!antwort || !erwartet) return "strittig";
  if (antwort === erwartet) return "richtig";

  if (kategorie === "jahrzehnt") {
    const jahrzehnt = (wert: string) =>
      wert.match(/^(?:(?:18|19|20))?(\d{2})er(?: jahre)?$/)?.[1];
    const antwortJahrzehnt = jahrzehnt(antwort);
    if (antwortJahrzehnt && antwortJahrzehnt === jahrzehnt(erwartet)) {
      return "richtig";
    }
  }

  if (kategorie === "jahrPlusMinus3") {
    const bereich = erwartet.match(/^(\d{4}) bis (\d{4})$/);
    const jahre = antwort.match(/\b\d{4}\b/g);
    if (bereich && jahre?.length === 1) {
      const jahr = Number(jahre[0]);
      return jahr >= Number(bereich[1]) && jahr <= Number(bereich[2])
        ? "richtig"
        : "falsch";
    }
  }

  const a = Array.from(antwort);
  const b = Array.from(erwartet);
  const aehnlichkeit = 1 - abstand(a, b) / Math.max(a.length, b.length);
  return aehnlichkeit >= 0.7 ? "strittig" : "falsch";
}

export type PruefFortschritt = "modell" | "antwort";

type Transkribierer = (audio: Float32Array) => Promise<string>;

let modell: Promise<Transkribierer> | null = null;

async function whisperLaden(): Promise<Transkribierer> {
  if (!modell) {
    const gpu = "gpu" in navigator;
    modell = import("@huggingface/transformers")
      .then(({ pipeline }) =>
        pipeline(
          "automatic-speech-recognition",
          "onnx-community/whisper-base",
          {
            device: gpu ? "webgpu" : "wasm",
            dtype: gpu ? "fp16" : "q8",
          },
        ),
      )
      .then((transkribieren) => async (audio) => {
        const ergebnis = await transkribieren(audio, {
          sampling_rate: 16_000,
          language: "german",
          task: "transcribe",
        });
        return Array.isArray(ergebnis)
          ? (ergebnis[0]?.text ?? "")
          : ergebnis.text;
      })
      .catch((fehler: unknown) => {
        modell = null;
        throw fehler;
      });
  }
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
