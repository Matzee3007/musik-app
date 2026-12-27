"use client";

import { useEffect, useId, useRef, useState } from "react";
import Fortschritt from "@/app/ui/fortschritt";
import Fuss, { HauptAktion } from "@/app/ui/fuss";
import Meldung from "@/app/ui/meldung";
import { SpotifyFehler, type Umgebung } from "@/lib/spotify/abruf";
import { playlistErstellen, songsSetzen } from "@/lib/spotify/playlist-anlegen";
import type { Playlist } from "@/lib/spotify/playlists";
import { kuenstlerSongs } from "@/lib/spotify/kuenstler-suche";
import { songSuchen } from "@/lib/spotify/song-suche";
import {
  kuenstlerFehlt,
  suchText,
  themengespraech,
  type Themengespraech,
  type Vorschlag,
} from "@/lib/themenliste/agent";
import { auffuellen } from "@/lib/themenliste/auffuellen";
import {
  katalogLaden,
  songsSuchen,
  type KatalogSong,
} from "@/lib/themenliste/katalog";
import { HOECHSTENS, MINDESTENS } from "@/lib/themenliste/liste";
import { ollamaChat, type Chat } from "@/lib/themenliste/ollama";

const BEISPIELE = [
  "Rock der 80er",
  "Best of Queen",
  "Songs über Regen",
  "Hip-Hop",
  "All Time Klassiker",
];

type Zustand =
  | { art: "eingabe" }
  // knapp: Der Agent bessert gerade nach.
  | { art: "sucht"; knapp: boolean }
  // Im Songkatalog sind zu wenige Songs des Künstlers.
  | { art: "sucht-spotify" }
  // trackIds: schon bei Spotify gefunden, statt der Songs aus dem Songkatalog.
  | { art: "vorschlag"; vorschlag: Vorschlag; trackIds?: string[] }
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
  modell,
  tokenHolen,
  onGespeichert,
  onFertig,
  onAbgelehnt,
  onZurueck,
  zeigen,
  chat,
  umgebung,
}: {
  // Das Modell in Ollama, das der DJ gewählt hat.
  modell: string;
  tokenHolen: () => Promise<string>;
  // Sobald die Playlist bei Spotify steht, auch wenn diese Ansicht schon zu ist.
  onGespeichert: (playlist: Playlist) => void;
  // Der DJ geht weiter zum Vorbereiten.
  onFertig: (playlist: Playlist) => void;
  // Spotify nimmt die Anmeldung nicht mehr an.
  onAbgelehnt: () => void;
  onZurueck: () => void;
  // Setzt Regie und Fußleiste in die Raum-Seite.
  zeigen: (teile: {
    regie: React.ReactNode;
    fuss: React.ReactNode;
  }) => React.ReactNode;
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
          chat: chat ?? ollamaChat(modell),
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
      if (kuenstlerFehlt(katalog.current, vorschlag.filter)) {
        await beiSpotifySuchen(vorschlag);
      } else if (vorschlag.art === "liste") {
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

  async function beiSpotifySuchen(vorschlag: Vorschlag) {
    const nr = ++lauf.current;
    const gilt = () => lauf.current === nr;
    setZustand({ art: "sucht-spotify" });
    const { interpreten = [], von, bis } = vorschlag.filter;
    try {
      const trackIds = await kuenstlerSongs(
        { namen: interpreten, von, bis },
        tokenHolen,
        umgebung,
        () => !gilt(),
      );
      if (!trackIds || !gilt()) return;
      if (trackIds.length < MINDESTENS) {
        zuWenigeBeiSpotify(vorschlag, trackIds.length);
      } else {
        setZustand({ art: "vorschlag", vorschlag, trackIds });
      }
    } catch (fehler) {
      if (!gilt()) return;
      fehlerZeigen(fehler, () => beiSpotifySuchen(vorschlag));
    }
  }

  function zuWenigeBeiSpotify(vorschlag: Vorschlag, anzahl: number) {
    setZustand({
      art: "zu-wenige",
      titel: suchText(vorschlag.filter),
      grund: `Nur ${songs(anzahl)} bei Spotify, mindestens ${MINDESTENS} sind nötig`,
    });
  }

  const playlistName = (vorschlag: Vorschlag) =>
    geaendert.current ? suchText(vorschlag.filter) : thema.trim();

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
        filter: vorschlag.filter,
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
      if (trackIds.length < MINDESTENS) {
        zuWenigeBeiSpotify(vorschlag, trackIds.length);
        return;
      }
      await speichern(playlistName(vorschlag), trackIds);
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
  const teile = (
    innen: React.ReactNode,
    wege: React.ReactNode,
    links: React.ReactNode,
    aktion: React.ReactNode,
  ) =>
    zeigen({
      regie: (
        <>
          <h2>KI-generierte Playlist erstellen</h2>
          {innen}
          <div className="wege">{wege}</div>
        </>
      ),
      fuss: <Fuss links={links} aktion={aktion} />,
    });
  const aenderungsFeld = (platzhalter: string) => (
    <Feld
      label="Was soll sich ändern?"
      wert={aenderung}
      platzhalter={platzhalter}
      onAendern={setAenderung}
      onEnter={neuSuchen}
    />
  );
  const link = (text: string, onClick: () => void) => (
    <button type="button" className="link" onClick={onClick}>
      {text}
    </button>
  );
  const anderesThema = link("Anderes Thema", zurEingabe);
  const abbrechen = link("Abbrechen", zurEingabe);
  const zurueck = link("Zurück zu den Playlists", onZurueck);

  switch (zustand.art) {
    case "eingabe": {
      const los = () => !themaFehlt && suchen();
      return teile(
        <>
          <Feld
            label="Dein Thema"
            wert={thema}
            platzhalter="z. B. Rock der 80er"
            onAendern={setThema}
            onEnter={los}
          />
          <p>
            <b>Zum Beispiel</b>
          </p>
          <div className="bsp">
            {BEISPIELE.map((b) => (
              <button
                key={b}
                type="button"
                className="neben"
                onClick={() => setThema(b)}
              >
                {b}
              </button>
            ))}
          </div>
          <p className="leise">
            Es klappt mit Künstler, Genre, Zeit, Land, Sprache und Wörtern im
            Titel.
          </p>
        </>,
        zurueck,
        <p>Aus dem Thema entsteht eine Playlist mit höchstens 100 Songs.</p>,
        <HauptAktion disabled={themaFehlt} onClick={los}>
          Songs suchen
        </HauptAktion>,
      );
    }
    case "sucht":
      return teile(
        <>
          <h3 className="d">{thema}</h3>
          <p>
            {zustand.knapp
              ? `Mindestens ${MINDESTENS} sind nötig. Der Agent sucht weiter, das dauert rund 20 Sekunden.`
              : "Das dauert meist nur ein paar Sekunden."}
          </p>
        </>,
        abbrechen,
        <Fortschritt
          text={zustand.knapp ? "Noch zu wenige Songs" : "Songs werden gesucht"}
          wert={<Sekunden />}
        />,
        <HauptAktion disabled>Passt</HauptAktion>,
      );
    case "sucht-spotify":
      return teile(
        <>
          <h3 className="d">{thema}</h3>
          <p>
            Im Songkatalog sind zu wenige Songs. Die App sucht weitere direkt
            bei Spotify.
          </p>
        </>,
        abbrechen,
        <Fortschritt text="Spotify wird gefragt" wert={<Sekunden />} />,
        <HauptAktion disabled>Passt</HauptAktion>,
      );
    case "vorschlag": {
      const { vorschlag, trackIds } = zustand;
      const anzahl = trackIds?.length ?? vorschlag.songs.length;
      const treffer = trackIds?.length ?? vorschlag.treffer;
      return teile(
        <>
          <h3 className="d">{suchText(vorschlag.filter)}</h3>
          <p className="zahl">{songs(treffer)}</p>
          <p>
            {anzahl < treffer
              ? `Die ${anzahl} bekanntesten kommen in die Liste.`
              : trackIds && anzahl === HOECHSTENS
                ? `Mehr als ${HOECHSTENS} kommen nicht in die Liste.`
                : "Alle kommen in die Liste."}
          </p>
          <div className="aendern">
            {aenderungsFeld("z. B. nur aus Großbritannien")}
            <button
              type="button"
              className="neben"
              disabled={aenderungFehlt}
              onClick={neuSuchen}
            >
              Neu suchen
            </button>
          </div>
        </>,
        <>
          {anderesThema}
          {zurueck}
        </>,
        <p>
          Mit „Passt“ entsteht eine öffentliche Playlist in deinem
          Spotify-Konto. Die Titel bleiben geheim.
        </p>,
        <HauptAktion
          onClick={() =>
            trackIds
              ? speichern(playlistName(vorschlag), trackIds)
              : anlegen(vorschlag)
          }
        >
          Passt
        </HauptAktion>,
      );
    }
    case "zu-wenige":
      return teile(
        <>
          <h3 className="d">{zustand.titel}</h3>
          <p>Fass das Thema weiter, dann reicht es für eine Playlist.</p>
          <div className="aendern">{aenderungsFeld("z. B. auch die 80er")}</div>
        </>,
        <>
          {anderesThema}
          {zurueck}
        </>,
        <Meldung>{zustand.grund}</Meldung>,
        <HauptAktion disabled={aenderungFehlt} onClick={neuSuchen}>
          Neu suchen
        </HauptAktion>,
      );
    case "auffuellen":
    case "speichern":
      return teile(
        <>
          <h3 className="d">{thema}</h3>
          <p>
            Die Songs werden bei Spotify gesucht, dann entsteht die Playlist.
          </p>
        </>,
        zustand.art === "auffuellen" && abbrechen,
        zustand.art === "auffuellen" ? (
          <Fortschritt
            text="Bei Spotify gefunden"
            stand={{ fertig: zustand.gefunden, gesamt: zustand.ziel }}
          />
        ) : (
          <Fortschritt text="Die Playlist wird angelegt" />
        ),
        <HauptAktion disabled>Songs vorbereiten</HauptAktion>,
      );
    case "fertig": {
      const { playlist } = zustand;
      return teile(
        <>
          <h3 className="d">{playlist.name}</h3>
          <p className="zahl">{songs(playlist.anzahlSongs)}</p>
          <p>in deiner neuen Playlist</p>
          <p>
            Schau dir die Playlist in Spotify nicht an, sonst kennst du die
            Lösungen.
          </p>
        </>,
        null,
        <p>
          Deine Playlist ist fertig. Als Nächstes werden ihre Songs vorbereitet.
        </p>,
        <HauptAktion onClick={() => onFertig(playlist)}>
          Songs vorbereiten
        </HauptAktion>,
      );
    }
    case "fehler":
      return teile(
        <>
          <h3 className="d">{thema}</h3>
          <p>Das hat nicht geklappt. Dein Thema ist noch da.</p>
        </>,
        <>
          {anderesThema}
          {zurueck}
        </>,
        <Meldung>{zustand.meldung}</Meldung>,
        <HauptAktion onClick={zustand.nochmal}>Nochmal versuchen</HauptAktion>,
      );
  }
}

function Feld({
  label,
  wert,
  platzhalter,
  onAendern,
  onEnter,
}: {
  label: string;
  wert: string;
  platzhalter: string;
  onAendern: (wert: string) => void;
  onEnter: () => void;
}) {
  const id = useId();
  return (
    <div className="feld">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        autoComplete="off"
        maxLength={80}
        placeholder={platzhalter}
        value={wert}
        onChange={(e) => onAendern(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && onEnter()}
      />
    </div>
  );
}

// Vergangene Sekunden, damit eine längere Suche nicht nach Stillstand aussieht.
function Sekunden() {
  const [sekunden, setSekunden] = useState(0);
  useEffect(() => {
    const uhr = setInterval(() => setSekunden((s) => s + 1), 1000);
    return () => clearInterval(uhr);
  }, []);
  return <>{sekunden} s</>;
}
