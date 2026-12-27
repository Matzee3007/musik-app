// Die Themenliste (siehe Glossar) aus den Treffern einer Suche, Grenzen aus ADR 0017.
import type { KatalogSong, Suchfilter } from "./katalog.ts";

// Mit weniger Songs entsteht keine Themenliste.
export const MINDESTENS = 30;
export const HOECHSTENS = 100;
export const JE_INTERPRET = 5;

// Zählt mit, wie viele Songs jeder Interpret schon auf der Liste hat. Sucht der DJ einen Interpreten, will er mehr von ihm.
export function grenzeJeInterpret(filter: Suchfilter) {
  const hoechstens = filter.interpreten?.length ? Infinity : JE_INTERPRET;
  const anzahl = new Map<string, number>();
  return {
    frei: (song: KatalogSong) =>
      song.interpreten.every((i) => (anzahl.get(i) ?? 0) < hoechstens),
    zaehlen: (song: KatalogSong) => {
      for (const i of song.interpreten) anzahl.set(i, (anzahl.get(i) ?? 0) + 1);
    },
  };
}

// Nimmt die Treffer der Reihe nach, songsSuchen liefert die bekanntesten zuerst.
export function listeAus(
  treffer: readonly KatalogSong[],
  filter: Suchfilter = {},
): KatalogSong[] {
  const grenze = grenzeJeInterpret(filter);
  const liste: KatalogSong[] = [];
  for (const song of treffer) {
    if (liste.length === HOECHSTENS) break;
    if (!grenze.frei(song)) continue;
    grenze.zaehlen(song);
    liste.push(song);
  }
  return liste;
}
