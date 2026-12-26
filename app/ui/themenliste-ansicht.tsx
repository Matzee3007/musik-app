"use client";

import { useEffect, useRef, useState } from "react";
import {
  Eingabe,
  Frage,
  HauptKnopf,
  Inhalt,
  NebenKnopf,
  Satz,
  Spalte,
  TextKnopf,
} from "@/app/ui/aktionsspalte";
import { SpotifyFehler, type Umgebung } from "@/lib/spotify/abruf";
import { playlistErstellen, songsSetzen } from "@/lib/spotify/playlist-anlegen";
import type { Playlist } from "@/lib/spotify/playlists";
import { songSuchen } from "@/lib/spotify/song-suche";
import {
  suchText,
  themengespraech,
  type Themengespraech,
  type Vorschlag,
} from "@/lib/themenliste/agent";
import { auffuellen } from "@/lib/themenliste/auffuellen";
import { songsSuchen, type KatalogSong } from "@/lib/themenliste/katalog";
import { MINDESTENS } from "@/lib/themenliste/liste";
import { ollamaChat, type Chat } from "@/lib/themenliste/ollama";
import { katalogLaden } from "@/lib/themenliste/verfuegbar";

const BEISPIELE = [
  "Rock der 80er",
  "Songs über Regen",
  "Hip-Hop",
  "All Time Klassiker",
];

type Zustand =
  | { art: "eingabe" }
  // knapp: Der Agent bessert gerade nach.
  | { art: "sucht"; knapp: boolean }
  | { art: "vorschlag"; vorschlag: Vorschlag }
  | { art: "zu-wenige"; titel: string; grund: string }
  | { art: "auffuellen"; gefunden: number; ziel: number }
  | { art: "speichern" }
  | { art: "fertig"; playlist: Playlist }
  | { art: "fehler"; meldung: string; nochmal: () => void };

const songs = (n: number) =>
  `${n.toLocaleString("de-DE")} ${n === 1 ? "Song" : "Songs"}`;

function meldung(fehler: unknown): string {
  // fetch meldet ein unterbrochenes Netz als TypeError, ein überschrittenes Zeitlimit als TimeoutError.
  const { name, message } = fehler as Error;
  return name === "TypeError" || name === "TimeoutError"
    ? "Keine Verbindung. Prüfe das Internet und versuch es nochmal."
    : message;
}

// Vom Thema zur Playlist (ADR 0017): Der Agent schlägt eine Suche vor, der DJ sagt „Passt“ oder was sich ändern soll,
// dann sucht Code die Songs bei Spotify. Titel und Interpreten erscheinen nie, der DJ spielt mit (ADR 0007).
// Modell und Spotify starten nur aus Klicks: Effekte führt React im Dev-Modus doppelt aus.
export default function ThemenlisteAnsicht({
  tokenHolen,
  onGespeichert,
  onFertig,
  onAbgelehnt,
  onZurueck,
  chat,
  umgebung,
}: {
  tokenHolen: () => Promise<string>;
  // Sobald die Playlist bei Spotify steht, auch wenn diese Ansicht schon zu ist.
  onGespeichert: (playlist: Playlist) => void;
  // Der DJ geht weiter zum Vorbereiten.
  onFertig: (playlist: Playlist) => void;
  // Spotify nimmt die Anmeldung nicht mehr an.
  onAbgelehnt: () => void;
  onZurueck: () => void;
  // Tests setzen ein nachgebautes Modell und Netz ein.
  chat?: Chat;
  umgebung?: Umgebung;
}) {
  const [zustand, setZustand] = useState<Zustand>({ art: "eingabe" });
  const [thema, setThema] = useState("");
  const [aenderung, setAenderung] = useState("");
  const katalog = useRef<KatalogSong[] | null>(null);
  const gespraech = useRef<Themengespraech | null>(null);
  // Nach einer Änderung passt das Thema nicht mehr als Name, dann heißt die Playlist wie die Suche.
  const geaendert = useRef(false);
  // Schon beantwortete Suchen bei Spotify, damit ein neuer Versuch das Kontingent schont.
  const beiSpotify = useRef(new Map<string, string | null>());
  // Zählt hoch, sobald ein laufender Vorgang nicht mehr gilt. Späte Antworten erkennen daran, dass sie zu spät sind.
  const lauf = useRef(0);
  // Beendet die laufende Anfrage ans Modell, sonst rechnet Ollama weiter und die nächste Suche wartet.
  const abbruch = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      lauf.current++;
      abbruch.current?.abort();
    },
    [],
  );

  function zurEingabe() {
    lauf.current++;
    abbruch.current?.abort();
    gespraech.current = null;
    geaendert.current = false;
    setAenderung("");
    setZustand({ art: "eingabe" });
  }

  function fehlerZeigen(fehler: unknown, nochmal: () => void) {
    // Mit derselben Anmeldung scheiterte jeder neue Versuch.
    if (fehler instanceof SpotifyFehler && fehler.status === 401) {
      onAbgelehnt();
    } else {
      setZustand({ art: "fehler", meldung: meldung(fehler), nochmal });
    }
  }

  async function suchen(rueckmeldung?: string) {
    const nr = ++lauf.current;
    const gilt = () => lauf.current === nr;
    setZustand({ art: "sucht", knapp: false });
    abbruch.current = new AbortController();
    const { signal } = abbruch.current;
    try {
      katalog.current ??= await katalogLaden(umgebung?.abruf);
      if (!gilt()) return;
      if (!gespraech.current) {
        const neues = themengespraech({
          thema: thema.trim(),
          katalog: katalog.current,
          chat: chat ?? ollamaChat(),
          onVersuch: (_, anzahl) => {
            if (gespraech.current === neues && anzahl < MINDESTENS) {
              setZustand({ art: "sucht", knapp: true });
            }
          },
        });
        gespraech.current = neues;
      }
      const vorschlag = await gespraech.current.vorschlagen(
        rueckmeldung,
        signal,
      );
      if (!gilt()) return;
      if (rueckmeldung) geaendert.current = true;
      setAenderung("");
      if (vorschlag.art === "liste") {
        setZustand({ art: "vorschlag", vorschlag });
      } else {
        const text = suchText(vorschlag.filter);
        setZustand({
          art: "zu-wenige",
          titel: text || thema,
          grund: text
            ? `Nur ${songs(vorschlag.songs.length)}, mindestens ${MINDESTENS} sind nötig`
            : "Zu diesem Thema fand der Agent keine brauchbare Suche",
        });
      }
    } catch (fehler) {
      if (!gilt()) return;
      fehlerZeigen(fehler, () => suchen(rueckmeldung));
    }
  }

  async function anlegen(vorschlag: Vorschlag) {
    const nr = ++lauf.current;
    const gilt = () => lauf.current === nr;
    setZustand({
      art: "auffuellen",
      gefunden: 0,
      ziel: vorschlag.songs.length,
    });
    try {
      const ergebnis = await auffuellen({
        treffer: songsSuchen(katalog.current!, vorschlag.filter),
        suchen: async (song) => {
          const bekannt = beiSpotify.current.get(song.id);
          if (bekannt !== undefined) return bekannt;
          const id = await songSuchen(song, await tokenHolen(), umgebung);
          beiSpotify.current.set(song.id, id);
          return id;
        },
        onFortschritt: (gefunden, ziel) =>
          gilt() && setZustand({ art: "auffuellen", gefunden, ziel }),
        abgebrochen: () => !gilt(),
        warten: umgebung?.warten,
      });
      if (!ergebnis) return;
      const { trackIds } = ergebnis;
      const text = suchText(vorschlag.filter);
      if (trackIds.length < MINDESTENS) {
        setZustand({
          art: "zu-wenige",
          titel: text,
          grund: `Nur ${songs(trackIds.length)} bei Spotify, mindestens ${MINDESTENS} sind nötig`,
        });
        return;
      }
      await speichern(geaendert.current ? text : thema.trim(), trackIds);
    } catch (fehler) {
      if (!gilt()) return;
      fehlerZeigen(fehler, () => anlegen(vorschlag));
    }
  }

  // Ab hier gibt es kein Abbrechen mehr, sonst bliebe eine halbe Playlist zurück. Ein neuer Versuch füllt dieselbe.
  async function speichern(
    name: string,
    trackIds: string[],
    angelegt?: string,
  ) {
    setZustand({ art: "speichern" });
    let id = angelegt;
    try {
      const token = await tokenHolen();
      id ??= await playlistErstellen(name, token, umgebung);
      await songsSetzen(id, trackIds, token, umgebung);
      const playlist = { id, name, anzahlSongs: trackIds.length, cover: null };
      onGespeichert(playlist);
      setZustand({ art: "fertig", playlist });
    } catch (fehler) {
      fehlerZeigen(fehler, () => speichern(name, trackIds, id));
    }
  }

  const themaFehlt = thema.trim() === "";
  const aenderungFehlt = aenderung.trim() === "";
  const neuSuchen = () => !aenderungFehlt && suchen(aenderung.trim());
  const aenderungsFeld = (platzhalter: string) => (
    <Eingabe
      label="Was soll sich ändern?"
      wert={aenderung}
      platzhalter={platzhalter}
      onAendern={setAenderung}
      onEnter={neuSuchen}
    />
  );
  const anderesThema = (
    <NebenKnopf onClick={zurEingabe}>Anderes Thema</NebenKnopf>
  );
  const abbrechen = <TextKnopf onClick={zurEingabe}>Abbrechen</TextKnopf>;
  const zurueck = (
    <TextKnopf onClick={onZurueck}>← Zurück zu den Playlists</TextKnopf>
  );

  switch (zustand.art) {
    case "eingabe": {
      const los = () => !themaFehlt && suchen();
      return (
        <>
          <Spalte>
            <Satz>
              Nenne ein Thema. Daraus entsteht eine Themenliste mit höchstens
              100 Songs.
            </Satz>
            <Eingabe
              label="Dein Thema"
              wert={thema}
              platzhalter="z. B. Rock der 80er"
              onAendern={setThema}
              onEnter={los}
            />
            <HauptKnopf disabled={themaFehlt} onClick={los}>
              Songs suchen
            </HauptKnopf>
            {zurueck}
          </Spalte>
          <Inhalt>
            <Frage>Welches Thema?</Frage>
            <div className="grid gap-3">
              <p className="font-bold">Zum Beispiel</p>
              <div className="flex flex-wrap gap-2.5">
                {BEISPIELE.map((b) => (
                  <button
                    key={b}
                    type="button"
                    className="min-h-11 rounded-[10px] border-2 border-rand px-4 font-semibold outline-fokus transition-colors hover:border-licht hover:bg-ebene focus-visible:outline-3 focus-visible:outline-offset-3"
                    onClick={() => setThema(b)}
                  >
                    {b}
                  </button>
                ))}
              </div>
              <p className="text-gedaempft">
                Es klappt mit Genre, Zeit, Land, Sprache und Wörtern im Titel.
              </p>
            </div>
          </Inhalt>
        </>
      );
    }
    case "sucht":
      return (
        <>
          <Spalte>
            <Satz>Der Agent sucht Songs zu deinem Thema.</Satz>
            <HauptKnopf disabled onClick={() => {}}>
              Passt
            </HauptKnopf>
            {abbrechen}
          </Spalte>
          <Inhalt>
            <Frage>{thema}</Frage>
            <div className="grid max-w-md gap-2">
              <p className="flex items-baseline justify-between text-2xl font-bold">
                {zustand.knapp
                  ? "Noch zu wenige Songs"
                  : "Songs werden gesucht"}
                <Sekunden />
              </p>
              <progress
                aria-label="Der Agent sucht"
                className="w-full accent-akzent"
              />
              <p className="text-gedaempft">
                {zustand.knapp
                  ? `Mindestens ${MINDESTENS} sind nötig. Der Agent sucht weiter, das dauert rund 20 Sekunden.`
                  : "Das dauert meist nur ein paar Sekunden."}
              </p>
            </div>
          </Inhalt>
        </>
      );
    case "vorschlag": {
      const { vorschlag } = zustand;
      const anzahl = vorschlag.songs.length;
      return (
        <>
          <Spalte>
            <Satz>
              Passt die Suche zu deinem Thema? Mit „Passt“ entsteht eine
              öffentliche Playlist in deinem Spotify-Konto. Die Titel bleiben
              geheim.
            </Satz>
            <HauptKnopf onClick={() => anlegen(vorschlag)}>Passt</HauptKnopf>
            {aenderungsFeld("z. B. nur aus Großbritannien")}
            <NebenKnopf disabled={aenderungFehlt} onClick={neuSuchen}>
              Neu suchen
            </NebenKnopf>
            {anderesThema}
            {zurueck}
          </Spalte>
          <Inhalt>
            <Frage>{suchText(vorschlag.filter)}</Frage>
            <div className="grid gap-2 text-lg">
              <p className="text-2xl font-bold">{songs(vorschlag.treffer)}</p>
              <p>
                {anzahl === vorschlag.treffer
                  ? "Alle kommen in die Liste."
                  : `Die ${anzahl} bekanntesten kommen in die Liste.`}
              </p>
            </div>
          </Inhalt>
        </>
      );
    }
    case "zu-wenige":
      return (
        <>
          <Spalte>
            <Satz>
              Für dieses Thema gibt es zu wenige Songs. Schreib, was sich ändern
              soll.
            </Satz>
            {aenderungsFeld("z. B. auch die 80er")}
            <HauptKnopf disabled={aenderungFehlt} onClick={neuSuchen}>
              Neu suchen
            </HauptKnopf>
            {anderesThema}
            {zurueck}
          </Spalte>
          <Inhalt>
            <Frage>{zustand.titel}</Frage>
            <div className="grid gap-2 text-lg">
              <p className="text-2xl font-bold text-signal">{zustand.grund}</p>
              <p>Fass das Thema weiter, dann reicht es für eine Themenliste.</p>
            </div>
          </Inhalt>
        </>
      );
    case "auffuellen":
    case "speichern": {
      const text =
        zustand.art === "auffuellen"
          ? `${zustand.gefunden} von ${zustand.ziel} Songs bei Spotify gefunden`
          : "Die Playlist wird angelegt";
      return (
        <>
          <Spalte>
            <Satz>
              Die Songs werden bei Spotify gesucht, dann entsteht die Playlist.
            </Satz>
            <HauptKnopf disabled onClick={() => {}}>
              Songs vorbereiten
            </HauptKnopf>
            {zustand.art === "auffuellen" && abbrechen}
          </Spalte>
          <Inhalt>
            <Frage>{thema}</Frage>
            <div className="grid max-w-md gap-2">
              <p className="text-2xl font-bold">{text}</p>
              <progress
                aria-label={text}
                className="w-full accent-akzent"
                {...(zustand.art === "auffuellen" && {
                  value: zustand.gefunden,
                  max: zustand.ziel,
                })}
              />
            </div>
          </Inhalt>
        </>
      );
    }
    case "fertig": {
      const { playlist } = zustand;
      return (
        <>
          <Spalte>
            <Satz>
              Deine Themenliste ist fertig. Als Nächstes werden ihre Songs
              vorbereitet.
            </Satz>
            <HauptKnopf onClick={() => onFertig(playlist)}>
              Songs vorbereiten
            </HauptKnopf>
          </Spalte>
          <Inhalt>
            <Frage>{playlist.name}</Frage>
            <div className="grid gap-2 text-lg">
              <p className="text-2xl font-bold">
                {songs(playlist.anzahlSongs)} in deiner neuen Playlist
              </p>
              <p className="text-gedaempft">
                Schau dir die Playlist in Spotify nicht an, sonst kennst du die
                Lösungen.
              </p>
            </div>
          </Inhalt>
        </>
      );
    }
    case "fehler":
      return (
        <>
          <Spalte>
            <Satz>Das hat nicht geklappt. Dein Thema ist noch da.</Satz>
            <HauptKnopf onClick={zustand.nochmal}>Nochmal versuchen</HauptKnopf>
            {anderesThema}
            {zurueck}
          </Spalte>
          <Inhalt>
            <Frage>{thema}</Frage>
            <p className="text-lg text-signal">{zustand.meldung}</p>
          </Inhalt>
        </>
      );
  }
}

// Vergangene Sekunden, damit eine längere Suche nicht nach Stillstand aussieht.
function Sekunden() {
  const [sekunden, setSekunden] = useState(0);
  useEffect(() => {
    const uhr = setInterval(() => setSekunden((s) => s + 1), 1000);
    return () => clearInterval(uhr);
  }, []);
  return (
    <span className="font-mono text-base font-normal text-gedaempft">
      {sekunden} s
    </span>
  );
}
