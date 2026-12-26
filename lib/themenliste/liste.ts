// Die Themenliste (siehe Glossar) aus den Treffern einer Suche, Grenzen aus ADR 0017.
import type { KatalogSong } from "@/lib/themenliste/katalog";

// Mit weniger Songs entsteht keine Themenliste.
export const MINDESTENS = 30;
export const HOECHSTENS = 100;
export const JE_INTERPRET = 5;

// Nimmt die Treffer der Reihe nach, songsSuchen liefert die bekanntesten zuerst.
export function listeAus(treffer: readonly KatalogSong[]): KatalogSong[] {
  const anzahl = new Map<string, number>();
  const liste: KatalogSong[] = [];
  for (const song of treffer) {
    if (liste.length === HOECHSTENS) break;
    if (song.interpreten.some((i) => (anzahl.get(i) ?? 0) >= JE_INTERPRET)) {
      continue;
    }
    for (const i of song.interpreten) anzahl.set(i, (anzahl.get(i) ?? 0) + 1);
    liste.push(song);
  }
  return liste;
}
