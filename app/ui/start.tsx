"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Frage,
  HauptKnopf,
  Inhalt,
  NebenKnopf,
  Rahmen,
  Satz,
  Spalte,
  TextKnopf,
} from "@/app/ui/aktionsspalte";
import Meldung from "@/app/ui/meldung";
import PlaylistAuswahl from "@/app/ui/playlist-auswahl";
import RaumKopf from "@/app/ui/raum-kopf";
import SpielAnsicht from "@/app/ui/spiel-ansicht";
import Startseite from "@/app/ui/startseite";
import ThemenlisteAnsicht from "@/app/ui/themenliste-ansicht";
import TonTeilen from "@/app/ui/ton-teilen";
import VorbereitenAnsicht, { ZURUECK_LINK } from "@/app/ui/vorbereiten-ansicht";
import { neuerRaumCode } from "@/lib/raum/code";
import { supabaseRaumKanal, type KanalOeffnen } from "@/lib/raum/kanal";
import type { TischStand } from "@/lib/raum/stand";
import {
  tabSchluessel,
  tischRaumLaden,
  tischRaumModus,
  tischRaumSpeichern,
  type TischRaum,
} from "@/lib/raum/speicher";
import {
  eroeffnenAbholen,
  eroeffnenVormerken,
  spielartLaden,
  spielartSpeichern,
  STANDARD_SPIELART,
  type Spielart,
} from "@/lib/raum/spielart";
import { SpotifyFehler } from "@/lib/spotify/abruf";
import { clientId } from "@/lib/spotify/konfig";
import { eigenePlaylists, type Playlist } from "@/lib/spotify/playlists";
import {
  abmelden,
  anmeldungStarten,
  gueltigesToken,
} from "@/lib/spotify/sitzung";
import { darfPlaylistAnlegen, type Token } from "@/lib/spotify/token";
import type { SpielModus } from "@/lib/spiel";
import { SONGLISTE } from "@/lib/songliste";
import { supabaseKonfiguriert } from "@/lib/supabase";
import { themenlisteVerfuegbar } from "@/lib/themenliste/verfuegbar";

const UNERREICHBAR =
  "Spotify ist gerade nicht erreichbar. Verbindung prüfen und die Seite neu laden.";
const OHNE_CLIENT_ID =
  "Spotify ist hier nicht eingerichtet, nur die Demo. Lokal: NEXT_PUBLIC_SPOTIFY_CLIENT_ID in .env.local eintragen.";

const MODUS_NAME: Record<SpielModus, string> = {
  normal: "Klassisch",
  buzzer: "Buzzer",
};

// So heißt der DJ im Online-Raum, bis er sich umbenennt.
const DJ_NAME = "DJ";

// Legt einen neuen Raum an und speichert ihn, damit er ein Neuladen übersteht. Mit dj ist er online (ADR 0008).
function raumAnlegen({ modus, online }: Spielart): TischRaum {
  const raum: TischRaum = {
    code: neuerRaumCode(),
    bekannt: [],
    modus,
    ...(online && { dj: DJ_NAME }),
  };
  tischRaumSpeichern(raum);
  return raum;
}

export default function Start({
  kanalOeffnen = supabaseRaumKanal,
}: {
  kanalOeffnen?: KanalOeffnen;
}) {
  const router = useRouter();
  const [demo, setDemo] = useState(false);
  // undefined: noch nicht gelesen. Erst ein Effekt liest den Speicher, sonst gäbe es auf Server
  // und Browser verschiedenes HTML (Hydration-Fehler).
  const [token, setToken] = useState<Token | null | undefined>(undefined);
  // Ohne Netz ließ sich das Token nicht erneuern, es bleibt aber gespeichert.
  const [unerreichbar, setUnerreichbar] = useState(false);
  // null: Spotify hat die Playlists noch nicht geliefert.
  const [playlists, setPlaylists] = useState<Playlist[] | null>(null);
  const [gewaehlt, setGewaehlt] = useState<Playlist | null>(null);
  // Themenlisten gehen nur auf dem Rechner mit Songkatalog und Ollama (ADR 0017).
  const [themenlisteGeht, setThemenlisteGeht] = useState(false);
  const [themenlisteOffen, setThemenlisteOffen] = useState(false);
  // Eben erstellte Themenlisten: Bei Spotify stehen sie verzögert in der Liste, hier sofort und vorn.
  const [erstellt, setErstellt] = useState<Playlist[]>([]);
  // Die Wahl auf der Startseite (ADR 0019).
  const [spielart, setSpielart] = useState<Spielart>(STANDARD_SPIELART);
  // Der DJ ändert die Wahl, während sein Raum offen bleibt.
  const [aufStartseite, setAufStartseite] = useState(false);
  // Im Raum: false zeigt die Lobby, true Playlist oder Spiel.
  const [weiter, setWeiter] = useState(false);
  // Wie das Token erst im Effekt gelesen: undefined heißt noch nicht gelesen.
  const [tischRaum, setTischRaum] = useState<TischRaum | null | undefined>(
    undefined,
  );
  // Spielstand für die Handys, die Spielansicht meldet ihn, der Raum-Kopf trägt ihn in Presence.
  const [stand, setStand] = useState<TischStand | null>(null);
  const id = clientId();
  const supabase = supabaseKonfiguriert();

  useEffect(() => {
    // Den Raum unabhängig vom Token lesen: Die Bühne braucht keins und soll nicht auf Spotify warten. Wie das Token
    // über ein Promise, denn direkt im Effekt Zustand setzen verbietet react-hooks/set-state-in-effect.
    // Ein gespeicherter Raum bringt seinen Modus mit und öffnet die Lobby.
    Promise.resolve([tischRaumLaden(), spielartLaden()] as const).then(
      ([raum, wahl]) => {
        setTischRaum(raum);
        setSpielart(wahl);
      },
    );
    (id ? gueltigesToken(id) : Promise.resolve(null))
      .catch((fehler) => {
        console.error(fehler);
        setUnerreichbar(true);
        return null;
      })
      .then((neu) => {
        setToken(neu);
        // Zurück von Spotify: Der Raum, den der DJ vor der Anmeldung eröffnen wollte. Ein offener Raum geht vor.
        if (eroeffnenAbholen() && neu && !tischRaumLaden()) {
          setTischRaum(raumAnlegen(spielartLaden()));
        }
      });
  }, [id]);

  useEffect(() => {
    if (!id) return;
    themenlisteVerfuegbar(window.location.hostname).then(setThemenlisteGeht);
  }, [id]);

  // Ein Kanal je Raum, sonst bräche bei jedem Neuzeichnen die Verbindung ab.
  const code = tischRaum?.code;
  const kanal = useMemo(
    () => (code && supabase ? kanalOeffnen(code, tabSchluessel()) : null),
    [code, supabase, kanalOeffnen],
  );

  useEffect(() => {
    if (!token) return;
    eigenePlaylists(token.accessToken)
      .then(setPlaylists)
      .catch((fehler) => {
        // 401: Spotify nimmt das Token nicht mehr an, also neu anmelden lassen.
        if (fehler instanceof SpotifyFehler && fehler.status === 401) {
          abmelden();
          setToken(null);
        } else {
          console.error(fehler);
          setUnerreichbar(true);
        }
      });
  }, [token]);

  if (tischRaum === undefined) return null;

  function waehlen(neu: Spielart) {
    setSpielart(neu);
    spielartSpeichern(neu);
  }

  function eroeffnen() {
    setTischRaum(raumAnlegen(spielart));
    setWeiter(false);
  }

  function eroeffnenKlick() {
    if (token) return eroeffnen();
    if (supabase) eroeffnenVormerken();
    anmelden();
  }

  // Im offenen Raum beginnt die Startseite mit Modus und Ort des Raums.
  function wahlAendern(raum: TischRaum) {
    waehlen({ modus: tischRaumModus(raum), online: raum.dj !== undefined });
    setAufStartseite(true);
  }

  // Modus und Ort können sich ändern, Code und Spieler bleiben. Die Spieler ergänzt der RaumKopf im Speicher.
  function zurueckInRaum(raum: TischRaum) {
    const { dj = DJ_NAME, ...rest } = tischRaumLaden() ?? raum;
    const neu: TischRaum = {
      ...rest,
      modus: spielart.modus,
      ...(spielart.online && { dj }),
    };
    tischRaumSpeichern(neu);
    setTischRaum(neu);
    setAufStartseite(false);
  }

  async function anmelden() {
    window.location.assign(await anmeldungStarten(id!));
  }

  // Eine Themenliste dauert länger, deshalb holt sie das Token vor jeder Anfrage frisch.
  async function tokenHolen(): Promise<string> {
    const neu = await gueltigesToken(id!);
    if (!neu) {
      setToken(null);
      throw new Error("Die Anmeldung bei Spotify gilt nicht mehr.");
    }
    // Nur ein erneuertes Token übernehmen, sonst lüde jede Anfrage die Playlists neu.
    setToken((alt) => (alt?.accessToken === neu.accessToken ? alt : neu));
    return neu.accessToken;
  }

  function abmeldenKlick() {
    abmelden();
    setToken(null);
    setPlaylists(null);
    setErstellt([]);
    setThemenlisteOffen(false);
    setWeiter(false);
  }

  // Angemeldet führt Demo beenden zur Playlist, sonst zurück in die Lobby oder ohne Raum auf die Startseite.
  function demoBeenden() {
    setDemo(false);
    if (token) return;
    setWeiter(false);
  }

  const unerreichbarHinweis = unerreichbar && (
    <p className="max-w-sm text-sm text-licht/70">{UNERREICHBAR}</p>
  );

  const ohneClientIdHinweis = !id && (
    <p className="max-w-sm text-sm text-licht/70">{OHNE_CLIENT_ID}</p>
  );

  const startseite = (raum?: TischRaum) => (
    <Startseite
      spielart={supabase ? spielart : null}
      onSpielart={waehlen}
      offenerRaum={raum?.code}
      angemeldet={!!token}
      anmeldenAus={!id}
      themenlisteGeht={themenlisteGeht}
      onEroeffnen={eroeffnenKlick}
      onZurueckInRaum={() => raum && zurueckInRaum(raum)}
      onDemo={() => {
        setDemo(true);
        if (supabase) eroeffnen();
      }}
      onBeitreten={(c) => router.push(`/raum/${c}`)}
      hinweis={
        !id ? (
          <Meldung>{OHNE_CLIENT_ID}</Meldung>
        ) : (
          unerreichbar && <Meldung>{UNERREICHBAR}</Meldung>
        )
      }
    />
  );

  if (!tischRaum || !kanal) {
    if (supabase) return startseite();
    // Ohne Supabase gibt es keinen Raum: nach dem Anmelden gleich die Playlists, sonst die Demo. Die Startseite wartet
    // auf das Token, sonst blitzte sie vor den Playlists auf.
    if (token || demo) return <Rahmen>{ablauf()}</Rahmen>;
    return token === undefined ? null : startseite();
  }

  if (token === undefined) return null;
  const raumOffen = tischRaum;
  const modus = tischRaumModus(raumOffen);

  // Die Lobby, bis der DJ angemeldet ist oder die Demo läuft und weiter wählt.
  const inLobby = !weiter || (!token && !demo);

  const lobbyAktion = inLobby && (
    <>
      {token ? (
        <HauptKnopf onClick={() => setWeiter(true)}>Playlist wählen</HauptKnopf>
      ) : demo ? (
        <HauptKnopf onClick={() => setWeiter(true)}>Spiel starten</HauptKnopf>
      ) : (
        <>
          <HauptKnopf disabled={!id} onClick={anmelden}>
            Mit Spotify anmelden
          </HauptKnopf>
          <NebenKnopf
            onClick={() => {
              setDemo(true);
              setWeiter(true);
            }}
          >
            Demo starten
          </NebenKnopf>
        </>
      )}
      {ohneClientIdHinweis}
      {unerreichbarHinweis}
    </>
  );

  // Im Raum setzt der Rahmen die Kopfzeile, die Screens liefern Spalte und Inhalt. Der RaumKopf steht immer als
  // zweites Kind an derselben Stelle, damit der Kanal beim Wechsel von Lobby, Playlist und Spiel verbunden bleibt.
  const ort = raumOffen.dj !== undefined ? "Online" : "Am Tisch";
  // Auf der Startseite bleibt der Raum versteckt eingehängt, sonst verlören die Handys den Tisch.
  return (
    <>
      {aufStartseite && startseite(raumOffen)}
      <div
        hidden={aufStartseite}
        className={aufStartseite ? undefined : "contents"}
      >
        <Rahmen
          kontext={`Raum ${raumOffen.code} · ${MODUS_NAME[modus]} · ${ort}`}
        >
          {!inLobby && ablauf(modus)}
          <RaumKopf
            key="raum"
            code={raumOffen.code}
            kanal={kanal}
            stand={stand}
            dj={raumOffen.dj}
            ansicht={inLobby ? "lobby" : "schublade"}
            aktion={lobbyAktion}
            onGeschlossen={() => {
              setTischRaum(null);
              setStand(null);
              setWeiter(false);
              setGewaehlt(null);
              setThemenlisteOffen(false);
            }}
          />
          {/* Online hört jeder den Song im eigenen Browser (ADR 0008). In der Lobby gibt es noch keinen Ton. */}
          {!inLobby && raumOffen.dj !== undefined && (
            <div className="px-5 pb-6 md:col-start-1 md:px-7">
              <TonTeilen kanal={kanal} />
            </div>
          )}
        </Rahmen>
      </div>
    </>
  );

  // Playlist, Vorbereiten und Demo, im Raum nach der Lobby, ohne Supabase gleich nach dem Anmelden.
  function ablauf(modus?: SpielModus) {
    const raum = kanal
      ? { kanal, onStand: setStand, dj: tischRaum?.dj }
      : undefined;

    if (demo) {
      // Im Raum startet die Demo gleich, ohne Raum mit „Spiel starten“.
      return (
        <Inhalt>
          <button
            className={ZURUECK_LINK}
            onClick={() => window.confirm("Spiel beenden?") && demoBeenden()}
          >
            Demo beenden
          </button>
          <SpielAnsicht
            songs={SONGLISTE}
            raum={raum}
            sofort={raum !== undefined}
            modus={modus}
          />
        </Inhalt>
      );
    }
    if (token && gewaehlt) {
      return (
        <VorbereitenAnsicht
          playlist={gewaehlt}
          accessToken={token.accessToken}
          onZurueck={() => setGewaehlt(null)}
          raum={raum}
          modus={modus}
        />
      );
    }
    const themenlisteZu = () => setThemenlisteOffen(false);
    if (token && themenlisteOffen) {
      // Wer sich vor den Themenlisten angemeldet hat, hat das Recht dazu noch nicht gegeben.
      if (!darfPlaylistAnlegen(token)) {
        return (
          <>
            <Spalte>
              <Satz>
                Die App braucht einmalig dein Okay, Playlists anzulegen.
              </Satz>
              <HauptKnopf onClick={anmelden}>Neu anmelden</HauptKnopf>
              <TextKnopf onClick={themenlisteZu}>
                ← Zurück zu den Playlists
              </TextKnopf>
            </Spalte>
            <Inhalt>
              <Frage>Themenliste erstellen</Frage>
              <p className="max-w-md text-gedaempft">
                Nach dem Anmelden wählst du „Themenliste erstellen“ noch einmal.
              </p>
            </Inhalt>
          </>
        );
      }
      return (
        <ThemenlisteAnsicht
          tokenHolen={tokenHolen}
          onGespeichert={(neue) => setErstellt((alte) => [neue, ...alte])}
          onFertig={(neue) => {
            setGewaehlt(neue);
            themenlisteZu();
          }}
          onAbgelehnt={abmeldenKlick}
          onZurueck={themenlisteZu}
        />
      );
    }
    const erstellteIds = new Set(erstellt.map((p) => p.id));
    return (
      <PlaylistAuswahl
        playlists={
          playlists && [
            ...erstellt,
            ...playlists.filter((p) => !erstellteIds.has(p.id)),
          ]
        }
        hinweis={unerreichbarHinweis}
        onModusAendern={tischRaum ? () => wahlAendern(tischRaum) : undefined}
        onThemenliste={
          themenlisteGeht ? () => setThemenlisteOffen(true) : undefined
        }
        onWaehlen={setGewaehlt}
        onDemo={() => setDemo(true)}
        onAbmelden={abmeldenKlick}
      />
    );
  }
}
