// Stellt im Terminal eine Themenliste zusammen: npm run themenliste -- 'Rock der 80er'
import { existsSync, readFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { themengespraech, vorschlagText } from "../lib/themenliste/agent.ts";
import type { KatalogSong } from "../lib/themenliste/katalog.ts";
import { kiPruefen } from "../lib/themenliste/ki.ts";
import { ollamaChat } from "../lib/themenliste/ollama.ts";

const KATALOG = new URL("../public/songkatalog.json", import.meta.url);

async function main() {
  const thema = process.argv.slice(2).join(" ").trim();
  if (!thema) {
    throw new Error(
      "Das Thema fehlt. Beispiel: npm run themenliste -- 'Rock der 80er'",
    );
  }
  if (!existsSync(KATALOG)) {
    throw new Error("Der Songkatalog fehlt. Lade ihn mit: npm run songkatalog");
  }
  const katalog = JSON.parse(readFileSync(KATALOG, "utf8")) as KatalogSong[];
  const ki = await kiPruefen(2_000);
  if (ki.art !== "bereit") {
    throw new Error(
      ki.art === "modell-fehlt"
        ? "In Ollama fehlt ein Modell mit „tools“. Lade eins mit: ollama pull <modell>"
        : "Ollama läuft nicht. Starte die Ollama-App.",
    );
  }
  const gespraech = themengespraech({
    thema,
    katalog,
    chat: ollamaChat(ki.modelle[0]),
    onVersuch: (filter, songs) =>
      console.log(`  Versuch: ${JSON.stringify(filter)}, ${songs} Songs`),
  });

  const eingabe = createInterface({ input: process.stdin });
  const zeilen = eingabe[Symbol.asyncIterator]();
  try {
    let rueckmeldung: string | undefined;
    while (true) {
      const start = Date.now();
      const vorschlag = await gespraech.vorschlagen(rueckmeldung);
      const sekunden = ((Date.now() - start) / 1000).toFixed(1);
      console.log(`${vorschlagText(vorschlag)} (${sekunden} s)`);
      const genug = vorschlag.art === "liste";
      console.log(
        genug
          ? "Passt das? (Enter = ja, sonst schreib, was sich ändern soll)"
          : "Was soll sich ändern?",
      );
      do {
        const zeile = await zeilen.next();
        if (zeile.done) return;
        rueckmeldung = zeile.value.trim();
      } while (!rueckmeldung && !genug);
      if (!rueckmeldung) {
        // Nur hier im Terminal, zum Beurteilen. Die App zeigt dem DJ keine Titel (ADR 0007).
        for (const [i, s] of vorschlag.songs.entries()) {
          console.log(
            `${i + 1}. ${s.titel} – ${s.interpreten.join(", ")} (${s.jahr})`,
          );
        }
        return;
      }
    }
  } finally {
    eingabe.close();
  }
}

try {
  await main();
} catch (fehler) {
  console.error(fehler instanceof Error ? fehler.message : fehler);
  process.exitCode = 1;
}
