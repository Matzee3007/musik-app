// Lädt den Songkatalog einmalig aus Wikidata nach daten/songkatalog.json: npm run songkatalog
import { mkdirSync, renameSync, writeFileSync } from "node:fs";
import { katalogLaden } from "../lib/themenliste/wikidata.ts";

const ORDNER = new URL("../daten/", import.meta.url);
const ZIEL = new URL("songkatalog.json", ORDNER);
const NEU = new URL("songkatalog.json.neu", ORDNER);

try {
  console.log(
    "Lade den Songkatalog aus Wikidata, das dauert 10 bis 16 Minuten.",
  );
  console.log("Lass den Mac so lange aufgeklappt, sonst bricht das Laden ab.");
  const katalog = await katalogLaden({
    onFortschritt: (fertig, gesamt) =>
      console.log(`${fertig} von ${gesamt} Einträgen`),
  });
  // Erst nach dem vollständigen Lauf umbenennen: Bei einem Abbruch bleibt der alte Katalog erhalten.
  mkdirSync(ORDNER, { recursive: true });
  writeFileSync(NEU, JSON.stringify(katalog));
  renameSync(NEU, ZIEL);
  console.log(`Fertig: ${katalog.length} Songs in daten/songkatalog.json`);
} catch (fehler) {
  console.error(fehler instanceof Error ? fehler.message : fehler);
  process.exitCode = 1;
}
