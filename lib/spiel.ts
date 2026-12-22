import { hatBingo } from "@/lib/bingo";
import {
  buzzerWarten,
  loesungManuellAnzeigen,
  type BuzzerStand,
} from "@/lib/buzzer";
import { feldSetzen, karteNeu, type Karte } from "@/lib/karte";
import { KATEGORIEN, type Kategorie } from "@/lib/kategorien";
import { radDrehen } from "@/lib/rad";
import type { Song } from "@/lib/song";
import { mischen, type Zufall } from "@/lib/zufall";

export type Runde = {
  nummer: number;
  kategorie: Kategorie;
  song: Song;
  aufgeloest: boolean;
  // Zeitpunkt in ms, als die Runde begann, für die Zeitleiste am Tisch.
  beginn: number;
  // Pro Runde hakt man höchstens ein Feld ab.
  abgehaktesFeld: number | null;
};

export type Spiel = {
  karte: Karte;
  modus: SpielModus;
  buzzer: BuzzerStand | null;
  // Die Songs, die in diesem Spiel noch nicht gelaufen sind.
  stapel: Song[];
  runde: Runde | null;
  // Aufgelöste Runden vor der aktuellen, neueste zuerst. Nur am Tisch, nicht gespeichert und nicht gesendet.
  gespielt: Runde[];
};

export type SpielModus = "normal" | "buzzer";

// Alle Spielzüge geben das Spiel unverändert zurück, wenn der Zug nicht erlaubt ist.

export function spielStarten(
  songs: readonly Song[],
  zufall: Zufall = Math.random,
  modus: SpielModus = "normal",
): Spiel {
  return {
    karte: karteNeu(zufall),
    modus,
    buzzer: null,
    stapel: mischen(songs, zufall),
    runde: null,
    gespielt: [],
  };
}

export function rundeStarten(
  spiel: Spiel,
  zufall: Zufall = Math.random,
  jetzt: number = Date.now(),
): Spiel {
  const { runde, stapel, karte } = spiel;
  if (runde && !runde.aufgeloest) return spiel;
  if (stapel.length === 0 || hatBingo(karte)) return spiel;

  const [song, ...rest] = stapel;
  return {
    ...spiel,
    stapel: rest,
    gespielt: runde ? [runde, ...spiel.gespielt] : spiel.gespielt,
    runde: {
      nummer: (runde?.nummer ?? 0) + 1,
      kategorie: radDrehen(KATEGORIEN, zufall),
      song,
      aufgeloest: false,
      beginn: jetzt,
      abgehaktesFeld: null,
    },
    buzzer: spiel.modus === "buzzer" ? buzzerWarten() : null,
  };
}

// Für die Zeitleiste: die aktuelle Runde erst nach der Auflösung, sonst verriete sie den Song.
export function gespieltMitAktueller(spiel: Spiel): Runde[] {
  return spiel.runde?.aufgeloest
    ? [spiel.runde, ...spiel.gespielt]
    : spiel.gespielt;
}

export function loesungAnzeigen(spiel: Spiel): Spiel {
  if (!spiel.runde) return spiel;
  return {
    ...spiel,
    runde: { ...spiel.runde, aufgeloest: true },
    buzzer: spiel.buzzer ? loesungManuellAnzeigen(spiel.buzzer) : null,
  };
}

export function feldAbhaken(
  spiel: Spiel,
  index: number,
  spieler?: string,
): Spiel {
  const { runde, karte } = spiel;
  const feld = karte[index];
  if (!runde?.aufgeloest || runde.abgehaktesFeld !== null) return spiel;
  if (
    spiel.modus === "buzzer" &&
    (!spieler || !spiel.buzzer || spiel.buzzer.gewinner !== spieler)
  )
    return spiel;
  if (!feld || feld.abgehakt || feld.kategorie !== runde.kategorie.id)
    return spiel;

  return {
    ...spiel,
    karte: feldSetzen(karte, index, true),
    runde: { ...runde, abgehaktesFeld: index },
  };
}

export function abhakenZuruecknehmen(spiel: Spiel, index: number): Spiel {
  const { runde } = spiel;
  if (!spiel.karte[index]) return spiel;
  return {
    ...spiel,
    karte: feldSetzen(spiel.karte, index, false),
    runde:
      runde?.abgehaktesFeld === index
        ? { ...runde, abgehaktesFeld: null }
        : runde,
  };
}

export function stapelNeuMischen(
  spiel: Spiel,
  songs: readonly Song[],
  zufall: Zufall = Math.random,
): Spiel {
  return { ...spiel, stapel: mischen(songs, zufall) };
}

// Der DJ korrigiert in der Auflösung das Jahr eines Songs, in der Runde und im Stapel.
export function jahrKorrigieren(
  spiel: Spiel,
  songId: string,
  jahr: number,
): Spiel {
  // Korrigiert gilt das Jahr als geprüft.
  const korrigiert = (song: Song) =>
    song.id === songId ? { ...song, jahr, jahrUnsicher: undefined } : song;
  const { runde } = spiel;
  return {
    ...spiel,
    stapel: spiel.stapel.map(korrigiert),
    runde: runde && { ...runde, song: korrigiert(runde.song) },
  };
}
