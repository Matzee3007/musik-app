"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Inhalt, Rahmen } from "@/app/ui/aktionsspalte";
import DjName from "@/app/ui/dj-name";
import Fuss, { HauptAktion } from "@/app/ui/fuss";
import Meldung from "@/app/ui/meldung";
import PlaylistAuswahl, { type Wahl } from "@/app/ui/playlist-auswahl";
import RaumKopf from "@/app/ui/raum-kopf";
import RaumMenue from "@/app/ui/raum-menue";
import RaumSeite from "@/app/ui/raum-seite";
import SpielAnsicht from "@/app/ui/spiel-ansicht";
import Startseite from "@/app/ui/startseite";
import ThemenlisteAnsicht from "@/app/ui/themenliste-ansicht";
import TonTeilen from "@/app/ui/ton-teilen";
import { useTischRaum, type TischRaumStand } from "@/app/ui/use-tisch-raum";
import Vorbereiten from "@/app/ui/vorbereiten";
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
import type { Abspieler } from "@/lib/spotify/player";
import { eigenePlaylists, type Playlist } from "@/lib/spotify/playlists";
import {
  abmelden,
  anmeldungStarten,
  gueltigesToken,
} from "@/lib/spotify/sitzung";
import { darfPlaylistAnlegen, type Token } from "@/lib/spotify/token";
import type { SpielModus } from "@/lib/spiel";
import type { Song } from "@/lib/song";
import { SONGLISTE } from "@/lib/songliste";
import { supabaseKonfiguriert } from "@/lib/supabase";
import { themenlisteVerfuegbar } from "@/lib/themenliste/verfuegbar";
import { korrekturSpeichern } from "@/lib/vorbereiten";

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

// Hält die Verbindung zum Raum, egal welche Ansicht der DJ gerade sieht.
function ImRaum({
  children,
  ...raum
}: Parameters<typeof useTischRaum>[0] & {
  children: (stand: TischRaumStand) => React.ReactNode;
}) {
  return children(useTischRaum(raum));
}

type LaufendesSpiel = { songs: Song[]; abspieler?: Abspieler; demo: boolean };

export default function Start({
  kanalOeffnen = supabaseRaumKanal,
}: {
  kanalOeffnen?: KanalOeffnen;
}) {
  const router = useRouter();
  // undefined: noch nicht gelesen. Erst ein Effekt liest den Speicher, sonst gäbe es auf Server
  // und Browser verschiedenes HTML (Hydration-Fehler).
  const [token, setToken] = useState<Token | null | undefined>(undefined);
  // Ohne Netz ließ sich das Token nicht erneuern, es bleibt aber gespeichert.
  const [unerreichbar, setUnerreichbar] = useState(false);
  // null: Spotify hat die Playlists noch nicht geliefert.
  const [playlists, setPlaylists] = useState<Playlist[] | null>(null);
  const [gewaehlt, setGewaehlt] = useState<Wahl>(null);
  // null: Der DJ ist auf der Raum-Seite.
  const [spiel, setSpiel] = useState<LaufendesSpiel | null>(null);
  // Themenlisten gehen nur auf dem Rechner mit Songkatalog und Ollama (ADR 0017).
  const [themenlisteGeht, setThemenlisteGeht] = useState(false);
  const [themenlisteOffen, setThemenlisteOffen] = useState(false);
  // Eben erstellte Themenlisten: Bei Spotify stehen sie verzögert in der Liste, hier sofort und vorn.
  const [erstellt, setErstellt] = useState<Playlist[]>([]);
  // Die Wahl auf der Startseite (ADR 0019).
  const [spielart, setSpielart] = useState<Spielart>(STANDARD_SPIELART);
  // Der DJ ändert die Wahl, während sein Raum offen bleibt.
  const [aufStartseite, setAufStartseite] = useState(false);
  // Wie das Token erst im Effekt gelesen: undefined heißt noch nicht gelesen.
  const [tischRaum, setTischRaum] = useState<TischRaum | null | undefined>(
    undefined,
  );
  // Spielstand für die Handys, die Spielansicht meldet ihn, useTischRaum schickt ihn.
  const [stand, setStand] = useState<TischStand | null>(null);
  const id = clientId();
  const supabase = supabaseKonfiguriert();

  useEffect(() => {
    // Den Raum unabhängig vom Token lesen: Die Bühne braucht keins und soll nicht auf Spotify warten. Wie das Token
    // über ein Promise, denn direkt im Effekt Zustand setzen verbietet react-hooks/set-state-in-effect.
    // Ein gespeicherter Raum bringt seinen Modus mit und öffnet die Raum-Seite.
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

  // Modus und Ort können sich ändern, Code und Spieler bleiben. Die Spieler ergänzt useTischRaum im Speicher.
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
    setGewaehlt((alt) => (alt === "demo" ? alt : null));
  }

  function djUmbenennen(dj: string) {
    const raum = tischRaumLaden();
    if (!raum) return;
    tischRaumSpeichern({ ...raum, dj });
    setTischRaum({ ...raum, dj });
  }

  function spielBeenden() {
    spiel?.abspieler?.trennen();
    setSpiel(null);
    setGewaehlt(null);
  }

  async function raumSchliessen(raum: TischRaumStand) {
    if (!(await raum.schliessen())) return;
    spielBeenden();
    setTischRaum(null);
    setStand(null);
    setThemenlisteOffen(false);
  }

  const hinweis = !id ? (
    <Meldung>{OHNE_CLIENT_ID}</Meldung>
  ) : (
    unerreichbar && <Meldung>{UNERREICHBAR}</Meldung>
  );

  const startseite = (raum?: TischRaum, da = 0) => (
    <Startseite
      spielart={supabase ? spielart : null}
      onSpielart={waehlen}
      offenerRaum={raum && { code: raum.code, da }}
      angemeldet={!!token}
      anmeldenAus={!id}
      themenlisteGeht={themenlisteGeht}
      onEroeffnen={eroeffnenKlick}
      onZurueckInRaum={() => raum && zurueckInRaum(raum)}
      onDemo={() => {
        setGewaehlt("demo");
        if (supabase) eroeffnen();
      }}
      onBeitreten={(c) => router.push(`/raum/${c}`)}
      hinweis={hinweis}
    />
  );

  if (!tischRaum || !kanal) {
    if (supabase) return startseite();
    // Ohne Supabase gibt es keinen Raum. Die Startseite wartet auf das Token, sonst blitzte sie vor den Playlists auf.
    if (token || gewaehlt === "demo") return spielAnsicht() ?? raumSeite();
    return token === undefined ? null : startseite();
  }

  if (token === undefined) return null;
  const raumOffen = tischRaum;

  return (
    <ImRaum
      key={raumOffen.code}
      code={raumOffen.code}
      kanal={kanal}
      stand={stand}
      dj={raumOffen.dj}
    >
      {(raum) => (
        <>
          {aufStartseite
            ? startseite(
                raumOffen,
                raum.spieler.filter((s) => s.verbunden).length +
                  (raumOffen.dj !== undefined ? 1 : 0),
              )
            : (spielAnsicht(raum) ?? raumSeite(raum))}
          {/* Online hört jeder den Song im eigenen Browser (ADR 0008). Zwischen zwei Spielen läuft das Teilen weiter,
              zu sehen ist es nur im Spiel. */}
          {raumOffen.dj !== undefined && (
            <div hidden={!spiel} className="px-5 pb-6 md:px-7">
              <TonTeilen kanal={kanal} />
            </div>
          )}
        </>
      )}
    </ImRaum>
  );

  // Raum-Seite: Playlist wählen oder Themenliste erstellen, in der Fußleiste vorbereiten und starten.
  function raumSeite(raum?: TischRaumStand) {
    const seite = {
      raum:
        raum && tischRaum
          ? {
              code: tischRaum.code,
              dj: tischRaum.dj,
              spieler: raum.spieler,
              fehler: raum.fehler,
            }
          : undefined,
      menue: (token || raum) && (
        <RaumMenue
          onAbmelden={token ? abmeldenKlick : undefined}
          onSchliessen={raum && (() => raumSchliessen(raum))}
        />
      ),
    };

    const themenlisteZu = () => setThemenlisteOffen(false);
    if (token && themenlisteOffen) {
      // Wer sich vor den Themenlisten angemeldet hat, hat das Recht dazu noch nicht gegeben.
      if (!darfPlaylistAnlegen(token)) {
        return (
          <RaumSeite
            {...seite}
            themaseite
            regie={
              <>
                <h2>Themenliste erstellen</h2>
                <p>Die App braucht einmalig dein Okay, Playlists anzulegen.</p>
                <p>
                  Nach dem Anmelden wählst du „Themenliste erstellen“ noch
                  einmal.
                </p>
                <div className="wege">
                  <button
                    type="button"
                    className="link"
                    onClick={themenlisteZu}
                  >
                    Zurück zu den Playlists
                  </button>
                </div>
              </>
            }
            fuss={
              <Fuss
                aktion={
                  <HauptAktion onClick={anmelden}>Neu anmelden</HauptAktion>
                }
              />
            }
          />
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
          zeigen={(teile) => <RaumSeite {...seite} themaseite {...teile} />}
        />
      );
    }

    const erstellteIds = new Set(erstellt.map((p) => p.id));
    return (
      <RaumSeite
        {...seite}
        regie={
          <>
            {tischRaum && (
              <div className="modus">
                <h2>Modus</h2>{" "}
                <p className="art">
                  <span>
                    {tischRaum.dj !== undefined ? "Online" : "Lokal"},{" "}
                    {tischRaumModus(tischRaum) === "buzzer"
                      ? "Buzzer-Modus"
                      : "klassisches Bingo"}
                  </span>
                  <button
                    type="button"
                    className="link"
                    aria-label="Modus und Ort ändern"
                    onClick={() => wahlAendern(tischRaum)}
                  >
                    Ändern
                  </button>
                </p>
              </div>
            )}
            {raum && tischRaum?.dj !== undefined && (
              <DjName
                name={tischRaum.dj}
                vergeben={raum.spieler.map((s) => s.name)}
                onName={djUmbenennen}
              />
            )}
            {hinweis}
            <PlaylistAuswahl
              playlists={
                playlists && [
                  ...erstellt,
                  ...playlists.filter((p) => !erstellteIds.has(p.id)),
                ]
              }
              gewaehlt={gewaehlt}
              demoSongs={SONGLISTE.length}
              onThemenliste={
                token && themenlisteGeht
                  ? () => setThemenlisteOffen(true)
                  : undefined
              }
              onWaehlen={setGewaehlt}
            />
            {!raum && !token && (
              <button
                type="button"
                className="link"
                onClick={() => setGewaehlt(null)}
              >
                Zur Startseite
              </button>
            )}
          </>
        }
        fuss={fussleiste()}
      />
    );
  }

  function fussleiste() {
    if (gewaehlt === "demo") {
      return (
        <Fuss
          links={
            <>
              <p>
                <b>Demo ohne Musik.</b> Ihr lest den Song nach der Runde nur
                vor.
              </p>
              {!token && id && (
                <button type="button" className="link" onClick={anmelden}>
                  Mit Spotify anmelden
                </button>
              )}
            </>
          }
          aktion={
            <HauptAktion
              onClick={() => setSpiel({ songs: [...SONGLISTE], demo: true })}
            >
              Spiel starten
            </HauptAktion>
          }
        />
      );
    }
    if (!token) {
      return (
        <Fuss
          links={<p>Melde dich für deine Playlists an oder wähle die Demo.</p>}
          aktion={
            <HauptAktion disabled={!id} onClick={anmelden}>
              Mit Spotify anmelden
            </HauptAktion>
          }
        />
      );
    }
    if (!gewaehlt) {
      return (
        <Fuss
          links={
            <p>Wähle eine Playlist. Dann werden ihre Songs vorbereitet.</p>
          }
          aktion={<HauptAktion disabled>Spiel starten</HauptAktion>}
        />
      );
    }
    return (
      <Vorbereiten
        key={gewaehlt.id}
        playlist={gewaehlt}
        accessToken={token.accessToken}
        onStarten={(songs, abspieler) =>
          setSpiel({ songs, abspieler, demo: false })
        }
      />
    );
  }

  // null: Es läuft kein Spiel. Noch die alte Ansicht, der neue Tisch folgt in Aufgabe 7 des Plans.
  function spielAnsicht(raum?: TischRaumStand) {
    if (!spiel) return null;
    const modus = tischRaum ? tischRaumModus(tischRaum) : undefined;
    return (
      <Rahmen
        kontext={
          tischRaum &&
          modus &&
          `Raum ${tischRaum.code} · ${MODUS_NAME[modus]} · ${tischRaum.dj !== undefined ? "Online" : "Am Tisch"}`
        }
      >
        <Inhalt>
          <button
            className="self-end text-akzent underline outline-fokus focus-visible:outline-3 focus-visible:outline-offset-2"
            onClick={() => window.confirm("Spiel beenden?") && spielBeenden()}
          >
            {spiel.demo ? "Demo beenden" : "Andere Playlist"}
          </button>
          <SpielAnsicht
            songs={spiel.songs}
            sofort
            abspieler={spiel.abspieler}
            onJahrKorrigiert={spiel.demo ? undefined : korrekturSpeichern}
            raum={
              kanal
                ? { kanal, onStand: setStand, dj: tischRaum?.dj }
                : undefined
            }
            modus={modus}
          />
        </Inhalt>
        {raum && tischRaum && (
          <RaumKopf
            code={tischRaum.code}
            spieler={raum.spieler}
            fehler={raum.fehler}
            onSchliessen={() => raumSchliessen(raum)}
          />
        )}
      </Rahmen>
    );
  }
}
