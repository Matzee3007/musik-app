import { afterEach, expect, test, vi } from "vitest";
import { antwort } from "../hilfen/antwort";
import { MusicBrainzBeschaeftigt } from "@/lib/musicbrainz";
import type { Abruf } from "@/lib/spotify/abruf";
import type { PlaylistSong } from "@/lib/spotify/playlist-songs";
import {
  gespeicherteJahre,
  jahreVon,
  jahreUeberServer,
  korrekturSpeichern,
  spielSongs,
  unsichereJahre,
  vorbereiten,
} from "@/lib/vorbereiten";

afterEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

// Gültiger ISRC aus der Nummer im Namen: "t25" → "GBUM70000025".
const isrcVon = (id: string) => `GBUM7${id.slice(1).padStart(7, "0")}`;
const song = (id: string, isrc: string | null = isrcVon(id)): PlaylistSong => ({
  id,
  titel: `Titel ${id}`,
  interpret: "Queen",
  isrc,
  spotifyJahr: 2011,
  cover: null,
});
const ohnePause = vi.fn(async () => {});

// Antwortet für jeden gefragten ISRC mit 1975.
const alle1975 = async (isrcs: string[]) =>
  Object.fromEntries(isrcs.map((i) => [i, 1975]));

test("vorbereiten fragt die Songs in Gruppen zu 25 mit Pause und meldet den Fortschritt", async () => {
  const songs = Array.from({ length: 30 }, (_, i) => song(`t${i}`));
  const jahreAbfragen = vi.fn(alle1975);
  const onFortschritt = vi.fn();
  await vorbereiten(songs, { jahreAbfragen, warten: ohnePause, onFortschritt });
  expect(jahreAbfragen.mock.calls).toEqual([
    [songs.slice(0, 25).map((s) => s.isrc)],
    [songs.slice(25).map((s) => s.isrc)],
  ]);
  expect(ohnePause.mock.calls).toEqual([[1100]]);
  expect(onFortschritt.mock.calls).toEqual([
    [0, 30],
    [25, 30],
    [30, 30],
  ]);
  expect(gespeicherteJahre().t29).toEqual({
    musicbrainz: 1975,
    korrigiert: null,
  });
});

test("eine schon vorbereitete Playlist fragt MusicBrainz nicht noch einmal", async () => {
  await vorbereiten([song("t1")], {
    jahreAbfragen: alle1975,
    warten: ohnePause,
  });
  const jahreAbfragen = vi.fn(alle1975);
  const onFortschritt = vi.fn();
  await vorbereiten([song("t1"), song("t2")], {
    jahreAbfragen,
    warten: ohnePause,
    onFortschritt,
  });
  expect(jahreAbfragen.mock.calls).toEqual([[[isrcVon("t2")]]]);
  expect(onFortschritt.mock.calls).toEqual([
    [0, 1],
    [1, 1],
  ]);
});

test("ohne ISRC keine Anfrage, der Song gilt als nicht gefunden", async () => {
  const jahreAbfragen = vi.fn(alle1975);
  const onFortschritt = vi.fn();
  await vorbereiten([song("t1", null)], {
    jahreAbfragen,
    warten: ohnePause,
    onFortschritt,
  });
  expect(jahreAbfragen).not.toHaveBeenCalled();
  expect(gespeicherteJahre().t1).toEqual({
    musicbrainz: null,
    korrigiert: null,
  });
  expect(onFortschritt.mock.calls).toEqual([
    [0, 1],
    [1, 1],
  ]);
});

test("ein ungültiger ISRC wird nicht gefragt und gilt als nicht gefunden", async () => {
  const jahreAbfragen = vi.fn(alle1975);
  await vorbereiten([song("t1", "usum71703861"), song("t2")], {
    jahreAbfragen,
    warten: ohnePause,
  });
  expect(jahreAbfragen.mock.calls).toEqual([[[isrcVon("t2")]]]);
  expect(gespeicherteJahre().t1).toEqual({
    musicbrainz: null,
    korrigiert: null,
  });
  expect(gespeicherteJahre().t2.musicbrainz).toBe(1975);
});

test("ein ISRC, den MusicBrainz nicht kennt, gilt als nicht gefunden", async () => {
  await vorbereiten([song("t1")], {
    jahreAbfragen: async () => ({ [isrcVon("t1")]: null }),
    warten: ohnePause,
  });
  expect(gespeicherteJahre().t1.musicbrainz).toBeNull();
});

// MusicBrainz füllt seinen gemeinsamen Topf alle 2 Sekunden. Eine Pause von genau 2 s trifft immer wieder
// die leere Phase (gemessen 2026-10-19: neuer Versuch nach 2 s 3 von 5, nach 1 s 5 von 5 erfolgreich).
test("überlastetes MusicBrainz: zehn Versuche mit 1 s Pause, dann Fehler, Fertiges bleibt gespeichert", async () => {
  const songs = Array.from({ length: 26 }, (_, i) => song(`t${i}`));
  const jahreAbfragen = vi.fn(async (isrcs: string[]) => {
    if (isrcs.includes(isrcVon("t25"))) throw new MusicBrainzBeschaeftigt();
    return alle1975(isrcs);
  });
  await expect(
    vorbereiten(songs, { jahreAbfragen, warten: ohnePause }),
  ).rejects.toBeInstanceOf(MusicBrainzBeschaeftigt);
  expect(jahreAbfragen).toHaveBeenCalledTimes(11);
  expect(ohnePause.mock.calls).toEqual([[1100], ...Array(9).fill([1000])]);
  expect(Object.keys(gespeicherteJahre())).toHaveLength(25);
  expect(gespeicherteJahre()).not.toHaveProperty("t25");
});

test("Zurück während der Wiederholungen: keine weitere Anfrage, nichts gespeichert", async () => {
  let abgebrochen = false;
  const jahreAbfragen = vi.fn(async (): Promise<Record<string, number>> => {
    abgebrochen = true;
    throw new MusicBrainzBeschaeftigt();
  });
  await vorbereiten([song("t1")], {
    jahreAbfragen,
    warten: ohnePause,
    abgebrochen: () => abgebrochen,
  });
  expect(jahreAbfragen).toHaveBeenCalledTimes(1);
  expect(gespeicherteJahre()).toEqual({});
});

test("ist MusicBrainz nur kurz überlastet, geht es nach einem neuen Versuch weiter", async () => {
  let versuche = 0;
  const jahreAbfragen = vi.fn(async (isrcs: string[]) => {
    if (++versuche === 1) throw new MusicBrainzBeschaeftigt();
    return alle1975(isrcs);
  });
  await vorbereiten([song("t1")], { jahreAbfragen, warten: ohnePause });
  expect(gespeicherteJahre().t1.musicbrainz).toBe(1975);
});

test("Korrektur speichern und zurücknehmen, spielSongs nimmt das Jahr fürs Spiel", async () => {
  await vorbereiten([song("t1")], {
    jahreAbfragen: alle1975,
    warten: ohnePause,
  });
  korrekturSpeichern("t1", 1974);
  expect(spielSongs([song("t1")], gespeicherteJahre())).toEqual([
    { id: "t1", titel: "Titel t1", interpret: "Queen", jahr: 1974 },
  ]);
  korrekturSpeichern("t1", null);
  expect(jahreVon(song("t1"), gespeicherteJahre())).toEqual({
    spotify: 2011,
    musicbrainz: 1975,
    korrigiert: null,
  });
  expect(spielSongs([song("t1")], gespeicherteJahre())[0].jahr).toBe(1975);
});

test("ein noch nicht vorbereiteter Song spielt mit dem Spotify-Jahr", () => {
  expect(jahreVon(song("neu"), {})).toEqual({
    spotify: 2011,
    musicbrainz: null,
    korrigiert: null,
  });
});

test("jahreUeberServer fragt die eigene Route und meldet 503 als beschäftigt", async () => {
  const abruf = vi.fn<Abruf>(async () => antwort({ jahre: { A: 1975 } }));
  expect(await jahreUeberServer(["A", "B"], abruf)).toEqual({ A: 1975 });
  expect(abruf.mock.calls[0][0]).toBe("/api/erscheinungsjahr?isrcs=A,B");
  await expect(
    jahreUeberServer(
      ["X"],
      vi.fn<Abruf>(async () => antwort({}, 503)),
    ),
  ).rejects.toBeInstanceOf(MusicBrainzBeschaeftigt);
  await expect(
    jahreUeberServer(
      ["X"],
      vi.fn<Abruf>(async () => antwort({}, 500)),
    ),
  ).rejects.toThrow("500");
});

test("ohne eigene Abfrage fragt vorbereiten die Route", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => antwort({ jahre: { [isrcVon("t1")]: 1975 } })),
  );
  await vorbereiten([song("t1")], { warten: ohnePause });
  expect(gespeicherteJahre().t1.musicbrainz).toBe(1975);
});

test("spielSongs reicht das Cover weiter, Songs ohne Cover haben keins", () => {
  expect(spielSongs([{ ...song("t1"), cover: "gross.jpg" }], {})[0].cover).toBe(
    "gross.jpg",
  );
  expect(spielSongs([song("t1")], {})[0]).not.toHaveProperty("cover");
});

test("vorbereiten hört auf, sobald abgebrochen meldet, ohne Fehler", async () => {
  const songs = Array.from({ length: 30 }, (_, i) => song(`t${i}`));
  let abgebrochen = false;
  const jahreAbfragen = vi.fn(async (isrcs: string[]) => {
    abgebrochen = true;
    return alle1975(isrcs);
  });
  await vorbereiten(songs, {
    jahreAbfragen,
    warten: ohnePause,
    abgebrochen: () => abgebrochen,
  });
  expect(jahreAbfragen).toHaveBeenCalledTimes(1);
  expect(Object.keys(gespeicherteJahre())).toHaveLength(25);
});

test("zählt Songs mit unsicherem Jahr, eine Korrektur macht es sicher", async () => {
  // t1: MusicBrainz 1975 (sicher), t2: ohne ISRC (nicht gefunden).
  const songs = [song("t1"), song("t2", null)];
  await vorbereiten(songs, {
    jahreAbfragen: alle1975,
    warten: ohnePause,
  });
  expect(unsichereJahre(songs, gespeicherteJahre())).toBe(1);
  korrekturSpeichern("t2", 1999);
  expect(unsichereJahre(songs, gespeicherteJahre())).toBe(0);
});

test("spielSongs markiert unsichere Jahre, sichere nicht", async () => {
  const songs = [song("t1"), song("t2", null)];
  await vorbereiten(songs, {
    jahreAbfragen: alle1975,
    warten: ohnePause,
  });
  const [t1, t2] = spielSongs(songs, gespeicherteJahre());
  expect(t1.jahrUnsicher).toBeUndefined();
  expect(t2.jahrUnsicher).toBe(true);
});
