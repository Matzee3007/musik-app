// Ein Aufruf an das lokale Modell in Ollama (ADR 0017). Nichts davon verlässt den Rechner.
import type { Abruf } from "@/lib/spotify/abruf";

export const MODELL = "qwen3.5:9b";
const ADRESSE = "http://127.0.0.1:11434/api/chat";
const TIMEOUT_S = 120;

// Das Modell bittet um ein Werkzeug. Die Eingaben können falsch sein, deshalb unknown.
export type Werkzeugruf = { function: { name: string; arguments: unknown } };

export type Nachricht = {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  tool_calls?: Werkzeugruf[];
  tool_name?: string;
};

export type Chat = (
  nachrichten: readonly Nachricht[],
  werkzeuge: readonly object[],
  signal?: AbortSignal,
) => Promise<Nachricht>;

// Die Meldung ist für den DJ gedacht und sagt, was hilft.
export class OllamaFehler extends Error {}

export function ollamaChat(abruf: Abruf = fetch): Chat {
  return async (nachrichten, werkzeuge, signal) => {
    const zeitlimit = AbortSignal.timeout(TIMEOUT_S * 1000);
    let antwort: Response;
    try {
      antwort = await abruf(ADRESSE, {
        method: "POST",
        body: JSON.stringify({
          model: MODELL,
          messages: nachrichten,
          tools: werkzeuge,
          stream: false,
          think: false,
          options: { num_ctx: 8192, temperature: 0.2 },
        }),
        signal: signal ? AbortSignal.any([zeitlimit, signal]) : zeitlimit,
      });
    } catch (fehler) {
      if (fehler instanceof DOMException && fehler.name === "TimeoutError") {
        throw new OllamaFehler(
          `Ollama hat nach ${TIMEOUT_S} Sekunden nicht geantwortet.`,
        );
      }
      throw new OllamaFehler("Ollama läuft nicht. Starte die Ollama-App.");
    }
    if (antwort.status === 404) {
      throw new OllamaFehler(
        `Das Modell fehlt. Lade es mit: ollama pull ${MODELL}`,
      );
    }
    if (!antwort.ok) {
      throw new OllamaFehler(`Ollama antwortet mit ${antwort.status}.`);
    }
    return ((await antwort.json()) as { message: Nachricht }).message;
  };
}
