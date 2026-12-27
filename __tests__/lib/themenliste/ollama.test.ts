import { expect, test, vi } from "vitest";
import { antwort } from "../../hilfen/antwort";
import type { Abruf } from "@/lib/spotify/abruf";
import { ollamaChat, OllamaFehler } from "@/lib/themenliste/ollama";

const FRAGE = [{ role: "user" as const, content: "Thema: Regen" }];

test("ollamaChat schickt Modell, Nachrichten und Werkzeuge", async () => {
  const nachricht = { role: "assistant", content: "Hallo" };
  const abruf = vi.fn<Abruf>(async () => antwort({ message: nachricht }));
  const werkzeuge = [{ type: "function" }];
  expect(await ollamaChat("abc", abruf)(FRAGE, werkzeuge)).toEqual(nachricht);
  const [url, init] = abruf.mock.calls[0];
  expect(url).toBe("http://127.0.0.1:11434/api/chat");
  expect(init?.method).toBe("POST");
  expect(JSON.parse(init?.body as string)).toEqual({
    model: "abc",
    messages: FRAGE,
    tools: werkzeuge,
    stream: false,
    think: false,
    options: { num_ctx: 8192, temperature: 0.2 },
  });
});

async function meldung(abruf: Abruf): Promise<string> {
  const fehler = await ollamaChat("abc", abruf)(FRAGE, []).catch(
    (f: unknown) => f,
  );
  expect(fehler).toBeInstanceOf(OllamaFehler);
  return (fehler as OllamaFehler).message;
}

test("sagt, was hilft, wenn Ollama nicht läuft", async () => {
  expect(
    await meldung(async () => {
      throw new TypeError("fetch failed");
    }),
  ).toBe("Ollama läuft nicht. Starte die Ollama-App.");
});

test("nennt den Befehl, wenn das Modell fehlt", async () => {
  expect(
    await meldung(async () => antwort({ error: "model not found" }, 404)),
  ).toBe("Das Modell fehlt. Lade es mit: ollama pull abc");
});

test("meldet, wenn Ollama zu lange braucht", async () => {
  expect(
    await meldung(async () => {
      throw new DOMException("timeout", "TimeoutError");
    }),
  ).toBe("Ollama hat nach 120 Sekunden nicht geantwortet.");
});

test("ein Abbruch beendet auch die Anfrage an Ollama", async () => {
  const abruf = vi.fn<Abruf>(async () =>
    antwort({ message: { role: "assistant", content: "" } }),
  );
  const abbruch = new AbortController();
  await ollamaChat("abc", abruf)(FRAGE, [], abbruch.signal);
  const signal = abruf.mock.calls[0][1]?.signal;
  expect(signal?.aborted).toBe(false);
  abbruch.abort();
  expect(signal?.aborted).toBe(true);
});
