// Aus den Treffern einer Suche die Songs, die es bei Spotify gibt. Spotify selbst kennt dieser Code nicht, die Suche
// kommt als Parameter herein (ADR 0017: Themenliste und Spotify bleiben getrennt).
import type { KatalogSong, Suchfilter } from "./katalog.ts";
import { grenzeJeInterpret, HOECHSTENS, listeAus } from "./liste.ts";

// Schont das Kontingent bei Spotify, falls dort sehr viele Songs fehlen.
export const GESUCHT_HOECHSTENS = 150;
export const PAUSE_MS = 100;

// Fehlt ein Song, rückt der nächste Treffer nach. null: abgebrochen.
export async function auffuellen(p: {
  treffer: readonly KatalogSong[];
  // Die Suche, aus der die Treffer stammen.
  filter?: Suchfilter;
  suchen: (song: KatalogSong) => Promise<string | null>;
  onFortschritt?: (gefunden: number, ziel: number) => void;
  abgebrochen?: () => boolean;
  // Tests setzen eine Pause ohne Wartezeit ein.
  warten?: (ms: number) => Promise<void>;
}): Promise<{ trackIds: string[]; nichtGefunden: number } | null> {
  const {
    treffer,
    filter = {},
    suchen,
    onFortschritt = () => {},
    abgebrochen = () => false,
    warten = (ms) => new Promise((fertig) => setTimeout(fertig, ms)),
  } = p;
  const ziel = listeAus(treffer, filter).length;
  const grenze = grenzeJeInterpret(filter);
  const trackIds = new Set<string>();
  let gesucht = 0;
  let nichtGefunden = 0;
  for (const song of treffer) {
    if (trackIds.size === HOECHSTENS || gesucht === GESUCHT_HOECHSTENS) break;
    if (!grenze.frei(song)) continue;
    if (gesucht > 0) await warten(PAUSE_MS);
    if (abgebrochen()) return null;
    gesucht++;
    const trackId = await suchen(song);
    if (trackId === null) {
      nichtGefunden++;
    } else if (!trackIds.has(trackId)) {
      trackIds.add(trackId);
      grenze.zaehlen(song);
      onFortschritt(trackIds.size, ziel);
    }
  }
  return abgebrochen() ? null : { trackIds: [...trackIds], nichtGefunden };
}
