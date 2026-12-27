"use client";

import { useEffect, useRef, useState } from "react";
import Fortschritt from "@/app/ui/fortschritt";
import Fuss, { HauptAktion } from "@/app/ui/fuss";
import Meldung from "@/app/ui/meldung";
import type { Song } from "@/lib/song";
import { SpotifyFehler } from "@/lib/spotify/abruf";
import { clientId } from "@/lib/spotify/konfig";
import {
  playerVerbinden,
  PlayerFehler,
  type Abspieler,
} from "@/lib/spotify/player";
import { playlistSongs, type PlaylistSong } from "@/lib/spotify/playlist-songs";
import type { Playlist } from "@/lib/spotify/playlists";
import { gueltigesToken } from "@/lib/spotify/sitzung";
import {
  gespeicherteJahre,
  spielSongs as songsFuersSpiel,
  unsichereJahre,
  vorbereiten,
} from "@/lib/vorbereiten";

// So lange wartet der Start auf Spotify. Danach geht es auch ohne Musik.
const MUSIK_FRIST_MS = 10_000;

type Geladen = {
  songs: PlaylistSong[];
  uebersprungen: number;
  unsicher: number;
};

// Verbindet den Browser als Spotify-Gerät, das Token holt es bei Bedarf frisch.
function standardVerbinden(): Promise<Abspieler> {
  return playerVerbinden({
    tokenHolen: async () => {
      const token = await gueltigesToken(clientId()!);
      if (!token) throw new PlayerFehler("Spotify-Anmeldung abgelaufen.");
      return token.accessToken;
    },
  });
}

// Vorbereiten einer Playlist (siehe Glossar) in der Fußleiste der Raum-Seite. Keine Songliste, sie verriete dem
// mitspielenden DJ die Lösungen (ADR 0007). Eine andere Playlist braucht einen neuen key, dann hört das alte auf.
export default function Vorbereiten({
  playlist,
  accessToken,
  onStarten,
  warten,
  verbinden = standardVerbinden,
}: {
  playlist: Playlist;
  accessToken: string;
  // Ohne Abspieler (z. B. kein Premium) läuft das Spiel ohne Musik. Wer ihn bekommt, trennt ihn am Ende.
  onStarten: (songs: Song[], abspieler?: Abspieler) => void;
  // Tests setzen eine Pause ohne Wartezeit ein.
  warten?: (ms: number) => Promise<void>;
  // Tests setzen einen nachgebauten Player ein.
  verbinden?: () => Promise<Abspieler>;
}) {
  const [geladen, setGeladen] = useState<Geladen | null>(null);

  const [fehler, setFehler] = useState<{
    meldung: string;
    nochmal: boolean;
  } | null>(null);
  const [fortschritt, setFortschritt] = useState<{
    fertig: number;
    gesamt: number;
  } | null>(null);
  // "Nochmal versuchen" zählt hoch und startet das Vorbereiten neu, es setzt beim ersten offenen Song fort.
  const [versuch, setVersuch] = useState(0);

  // React führt Effekte im Dev-Modus doppelt aus. Zweimal gleichzeitig vorbereiten hieße doppelt so
  // viele Anfragen an MusicBrainz wie erlaubt, deshalb startet jeder Versuch nur einmal.
  const gestartet = useRef<number | null>(null);

  // Eine andere Wahl hängt die Ansicht aus, dann soll das Vorbereiten aufhören. Im Effekt gesetzt, damit der
  // doppelte Durchlauf im StrictMode (ein-, aus-, wieder einhängen) am Ende "sichtbar" ergibt.
  const sichtbar = useRef(true);
  useEffect(() => {
    sichtbar.current = true;
    return () => {
      sichtbar.current = false;
    };
  }, []);

  useEffect(() => {
    if (gestartet.current === versuch) return;
    gestartet.current = versuch;
    playlistSongs(playlist.id, accessToken)
      .then(async (ergebnis) => {
        await vorbereiten(ergebnis.songs, {
          warten,
          onFortschritt: (fertig, gesamt) => setFortschritt({ fertig, gesamt }),
          abgebrochen: () => !sichtbar.current,
        });
        setGeladen({
          ...ergebnis,
          unsicher: unsichereJahre(ergebnis.songs, gespeicherteJahre()),
        });
      })
      .catch((e) => {
        // 403: Die Playlist gehört dem DJ nicht, Spotify gibt ihre Songs seit Februar 2026 nicht heraus.
        // Ein neuer Versuch hilft dann nicht.
        if (e instanceof SpotifyFehler && e.status === 403) {
          setFehler({
            meldung:
              "Spotify gibt die Songs dieser Playlist nicht heraus. Kopiere sie in eine eigene Playlist.",
            nochmal: false,
          });
          return;
        }
        // fetch meldet ein unterbrochenes Netz als TypeError.
        setFehler({
          meldung:
            e instanceof TypeError
              ? "Keine Verbindung. Prüfe das Internet und versuch es nochmal."
              : e.message,
          nochmal: true,
        });
      });
  }, [playlist.id, accessToken, warten, versuch]);

  // Musik: null während des Verbindens, sonst der Player oder der Grund, warum es keine Musik gibt.
  const [musik, setMusik] = useState<
    { abspieler: Abspieler } | { fehler: string } | null
  >(null);
  const verbunden = useRef(false);

  // Verbinden, sobald die Songs vorbereitet sind, damit "Spiel starten" den Player schon im Klick aktivieren kann.
  useEffect(() => {
    if (!geladen || verbunden.current) return;
    verbunden.current = true;
    verbinden()
      .then((abspieler) => {
        // Erst nach dem Verlassen verbunden: sonst bliebe "Musik-App Tisch" als Gerät in Spotify stehen.
        if (sichtbar.current) setMusik({ abspieler });
        else abspieler.trennen();
      })
      .catch((e: Error) => setMusik({ fehler: e.message }));
  }, [geladen, verbinden]);

  // Antwortet Spotify nicht, bliebe der Start sonst für immer gesperrt. Ein später Player kommt noch dazu.
  const verbindet = geladen !== null && musik === null;
  useEffect(() => {
    if (!verbindet) return;
    const frist = setTimeout(
      () => setMusik({ fehler: "Spotify antwortet nicht." }),
      MUSIK_FRIST_MS,
    );
    return () => clearTimeout(frist);
  }, [verbindet]);

  const abspieler = musik && "abspieler" in musik ? musik.abspieler : undefined;

  // Ohne Spielstart beim Verlassen trennen, sonst bleibt "Musik-App Tisch" als Gerät in Spotify stehen. Mit dem Start
  // gehört der Player dem Spiel.
  const uebergeben = useRef(false);
  useEffect(() => {
    if (!abspieler) return;
    return () => {
      if (!uebergeben.current) abspieler.trennen();
    };
  }, [abspieler]);

  const starten = (
    <HauptAktion
      // Erst mit verbundener Musik: Ein später Player käme nicht mehr ins Spiel.
      disabled={!geladen || geladen.songs.length === 0 || musik === null}
      onClick={() => {
        if (!geladen) return;
        // Im Klick, sonst lässt der Browser keinen Ton zu.
        abspieler?.aktivieren();
        uebergeben.current = true;
        onStarten(
          songsFuersSpiel(geladen.songs, gespeicherteJahre()),
          abspieler,
        );
      }}
    >
      Spiel starten
    </HauptAktion>
  );

  if (fehler) {
    return (
      <Fuss
        links={<Meldung>{fehler.meldung}</Meldung>}
        aktion={
          fehler.nochmal ? (
            <HauptAktion
              onClick={() => {
                setFehler(null);
                setFortschritt(null);
                setVersuch((v) => v + 1);
              }}
            >
              Nochmal versuchen
            </HauptAktion>
          ) : (
            starten
          )
        }
      />
    );
  }
  if (!geladen) {
    return (
      <Fuss
        links={
          <>
            {fortschritt ? (
              <Fortschritt text="Jahre gesucht" stand={fortschritt} />
            ) : (
              <Fortschritt text="Songs werden geladen" />
            )}
            <p>Das dauert etwas, beim nächsten Mal geht es schneller.</p>
          </>
        }
        aktion={starten}
      />
    );
  }
  if (geladen.songs.length === 0) {
    return (
      <Fuss
        links={
          <Meldung>Keine spielbaren Songs. Wähle eine andere Playlist.</Meldung>
        }
        aktion={starten}
      />
    );
  }
  const { songs, uebersprungen, unsicher } = geladen;
  return (
    <Fuss
      links={
        <>
          <p>
            <b>
              {songs.length} {songs.length === 1 ? "Song" : "Songs"} bereit.
            </b>{" "}
            {uebersprungen > 0 && <span>{uebersprungen} übersprungen. </span>}
            {musik === null && <span>Musik wird verbunden …</span>}
            {unsicher > 0 && (
              <>
                <br />
                <span>
                  {unsicher === 1
                    ? "1 Song mit unsicherem Jahr. Prüfe es bei der Auflösung."
                    : `${unsicher} Songs mit unsicherem Jahr. Prüfe sie bei der Auflösung.`}
                </span>
              </>
            )}
          </p>
          {musik && "fehler" in musik && (
            <Meldung>Musik nicht verfügbar: {musik.fehler}</Meldung>
          )}
        </>
      }
      aktion={starten}
    />
  );
}
