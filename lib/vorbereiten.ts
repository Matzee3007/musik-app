// Vorbereiten einer Playlist (siehe Glossar): Erscheinungsjahre einmalig ermitteln und je Spotify-Track-ID im
// Browser speichern. Verbindet die Songs von Spotify mit den Regeln aus lib/erscheinungsjahr.ts.
import { jahrFuerSpiel, markierung, type Jahre } from "@/lib/erscheinungsjahr";
import {
  ISRC,
  ISRCS_JE_ANFRAGE,
  MusicBrainzBeschaeftigt,
  PAUSE_MS,
  pause,
} from "@/lib/musicbrainz";
import type { Song } from "@/lib/song";
import type { Abruf } from "@/lib/spotify/abruf";
import type { PlaylistSong } from "@/lib/spotify/playlist-songs";

const JAHRE = "musik-app:jahre";
// Ist MusicBrainz überlastet (503), kurz warten und neu fragen, höchstens VERSUCHE-mal. 503 kommt, wenn der
// gemeinsame Topf aller Nutzer kurz vor dem Auffüllen (alle 2 s) leer ist: 2026-10-19 bei jeder fünften
// Anfrage, 2026-11-30 bei 19 von 30 Suchen. Bei 63 % scheitern 5 Versuche in jeder 10. Gruppe, 10 nur in
// jeder 100. Nicht 2 s warten: Das trifft immer wieder dieselbe leere Phase.
const PAUSE_BESCHAEFTIGT_MS = 1000;
const VERSUCHE = 10;

export type GespeicherteJahre = {
  musicbrainz: number | null;
  korrigiert: number | null;
};

export function gespeicherteJahre(): Record<string, GespeicherteJahre> {
  return JSON.parse(localStorage.getItem(JAHRE) ?? "{}");
}

function speichern(trackId: string, eintrag: GespeicherteJahre): void {
  localStorage.setItem(
    JAHRE,
    JSON.stringify({ ...gespeicherteJahre(), [trackId]: eintrag }),
  );
}

// null nimmt die Korrektur zurück.
export function korrekturSpeichern(trackId: string, jahr: number | null): void {
  const alt = gespeicherteJahre()[trackId];
  speichern(trackId, {
    musicbrainz: alt?.musicbrainz ?? null,
    korrigiert: jahr,
  });
}

export function jahreVon(
  song: PlaylistSong,
  gespeichert: Record<string, GespeicherteJahre>,
): Jahre {
  return {
    spotify: song.spotifyJahr,
    musicbrainz: gespeichert[song.id]?.musicbrainz ?? null,
    korrigiert: gespeichert[song.id]?.korrigiert ?? null,
  };
}

// Die Songs fürs Spiel, jeder mit dem Jahr, das die Auflösung zeigt.
export function spielSongs(
  songs: readonly PlaylistSong[],
  gespeichert: Record<string, GespeicherteJahre>,
): Song[] {
  return songs.map((s) => ({
    id: s.id,
    titel: s.titel,
    interpret: s.interpret,
    jahr: jahrFuerSpiel(jahreVon(s, gespeichert)),
    ...(s.cover ? { cover: s.cover } : {}),
    ...(markierung(jahreVon(s, gespeichert)) ? { jahrUnsicher: true } : {}),
  }));
}

// Wie viele Songs ein fragliches Jahr haben, der DJ prüft sie bei der Auflösung (ADR 0007).
export function unsichereJahre(
  songs: readonly PlaylistSong[],
  gespeichert: Record<string, GespeicherteJahre>,
): number {
  return songs.filter((s) => markierung(jahreVon(s, gespeichert)) !== null)
    .length;
}

// Fragt die eigene Route /api/erscheinungsjahr, MusicBrainz selbst nur der Server.
export async function jahreUeberServer(
  isrcs: readonly string[],
  abruf: Abruf = fetch,
): Promise<Record<string, number | null>> {
  const antwort = await abruf(`/api/erscheinungsjahr?isrcs=${isrcs.join(",")}`);
  if (antwort.status === 503) throw new MusicBrainzBeschaeftigt();
  if (!antwort.ok) {
    throw new Error(`Erscheinungsjahr: Server antwortet mit ${antwort.status}`);
  }
  return ((await antwort.json()) as { jahre: Record<string, number | null> })
    .jahre;
}

export async function vorbereiten(
  songs: readonly PlaylistSong[],
  p: {
    jahreAbfragen?: (isrcs: string[]) => Promise<Record<string, number | null>>;
    warten?: (ms: number) => Promise<void>;
    onFortschritt?: (fertig: number, gesamt: number) => void;
    // Vor jeder Gruppe und jedem neuen Versuch gefragt, z. B. wenn der DJ "Zurück" geklickt hat. Dann endet es
    // ohne Fehler.
    abgebrochen?: () => boolean;
  } = {},
): Promise<void> {
  const {
    jahreAbfragen = (isrcs: string[]) => jahreUeberServer(isrcs),
    warten = pause,
    onFortschritt = () => {},
    abgebrochen = () => false,
  } = p;

  // null: abgebrochen.
  async function mitWiederholung(
    isrcs: string[],
  ): Promise<Record<string, number | null> | null> {
    for (let versuch = 1; ; versuch++) {
      try {
        return await jahreAbfragen(isrcs);
      } catch (fehler) {
        if (
          !(fehler instanceof MusicBrainzBeschaeftigt) ||
          versuch === VERSUCHE
        ) {
          throw fehler;
        }
        if (abgebrochen()) return null;
        await warten(PAUSE_BESCHAEFTIGT_MS);
      }
    }
  }

  // Schon gespeicherte Songs überspringen, so setzt ein abgebrochenes Vorbereiten fort.
  const gespeichert = gespeicherteJahre();
  const offen = songs.filter((s) => !(s.id in gespeichert));
  onFortschritt(0, offen.length);
  let fertig = 0;
  // Ohne gültigen ISRC findet MusicBrainz nichts, dann gar nicht erst fragen. Ein ungültiger in der Gruppe ließe
  // sonst die ganze Anfrage scheitern.
  const gueltig = (s: PlaylistSong) => s.isrc !== null && ISRC.test(s.isrc);
  for (const song of offen.filter((s) => !gueltig(s))) {
    speichern(song.id, { musicbrainz: null, korrigiert: null });
    fertig++;
  }
  if (fertig > 0) onFortschritt(fertig, offen.length);
  const mitIsrc = offen.filter(gueltig);
  for (let i = 0; i < mitIsrc.length; i += ISRCS_JE_ANFRAGE) {
    if (abgebrochen()) return;
    if (i > 0) await warten(PAUSE_MS);
    const gruppe = mitIsrc.slice(i, i + ISRCS_JE_ANFRAGE);
    const jahre = await mitWiederholung(gruppe.map((s) => s.isrc!));
    if (!jahre) return;
    for (const song of gruppe) {
      speichern(song.id, {
        musicbrainz: jahre[song.isrc!] ?? null,
        korrigiert: null,
      });
    }
    fertig += gruppe.length;
    onFortschritt(fertig, offen.length);
  }
}
