"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import DjName from "@/app/ui/dj-name";
import Fuss, { HauptAktion } from "@/app/ui/fuss";
import KiAnleitung from "@/app/ui/ki-anleitung";
import Meldung from "@/app/ui/meldung";
import PlaylistAuswahl, { type Wahl } from "@/app/ui/playlist-auswahl";
import RaumMenue from "@/app/ui/raum-menue";
import RaumSeite from "@/app/ui/raum-seite";
import SpielAnsicht from "@/app/ui/spiel-ansicht";
import Startseite from "@/app/ui/startseite";
import ThemenlisteAnsicht from "@/app/ui/themenliste-ansicht";
import TonTeilen, { type TonTeilenStand } from "@/app/ui/ton-teilen";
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
import { geraetAbmelden, type Abspieler } from "@/lib/spotify/player";
import { eigenePlaylists, type Playlist } from "@/lib/spotify/playlists";
import {
  abmelden,
  anmeldungStarten,
  gueltigesToken,
} from "@/lib/spotify/sitzung";
import { darfPlaylistAnlegen, type Token } from "@/lib/spotify/token";
import type { Song } from "@/lib/song";
import { SONGLISTE } from "@/lib/songliste";
import { supabaseKonfiguriert } from "@/lib/supabase";
import {
  kiPruefen,
  modellGemerkt,
  modellWaehlen,
  type KiStand,
} from "@/lib/themenliste/ki";
import { korrekturSpeichern } from "@/lib/vorbereiten";

const UNERREICHBAR =
  "Spotify ist gerade nicht erreichbar. Verbindung prüfen und die Seite neu laden.";
const OHNE_CLIENT_ID =
  "Spotify ist hier nicht eingerichtet, nur die Demo. Lokal: NEXT_PUBLIC_SPOTIFY_CLIENT_ID in .env.local eintragen.";

// So heißt der DJ im Online-Raum, bis er sich umbenennt.
const DJ_NAME = "DJ";
// So lange wartet der Klick auf Ollama, bevor die Anleitung erscheint.
const KI_FRIST_MS = 2_000;

// Wird ein lokaler Raum online, heißt dort vielleicht schon ein Spieler „DJ“.
function freierDjName(vergeben: readonly string[]): string {
  const klein = vergeben.map((n) => n.toLowerCase());
  let name = DJ_NAME;
  for (let i = 2; klein.includes(name.toLowerCase()); i++)
    name = `${DJ_NAME} ${i}`;
  return name;
}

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
  // Themenliste erstellen (ADR 0017) oder die Anleitung für die lokale KI, die sie braucht.
  const [themenliste, setThemenliste] = useState<
    // wartet: Ollama ist gefragt, die Playlist-Auswahl steht noch da.
    | { modell: string }
    | { anleitung: true; start?: KiStand }
    | { wartet: true }
    | null
  >(null);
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
    setThemenliste(null);
    setAufStartseite(true);
  }

  // Modus und Ort können sich ändern, Code und Spieler bleiben. Die Spieler ergänzt useTischRaum im Speicher.
  function zurueckInRaum(raum: TischRaum) {
    const aktuell = tischRaumLaden() ?? raum;
    const { dj = freierDjName(aktuell.bekannt), ...rest } = aktuell;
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

  // Erst jetzt Ollama fragen, nicht beim Laden: Im Internet fragt Chrome dabei nach Zugriff aufs lokale Netz. Beim
  // ersten Mal erklärt das vorher die Anleitung.
  async function themenlisteKlick() {
    if (window.location.protocol === "https:" && !modellGemerkt()) {
      setThemenliste({ anleitung: true });
      return;
    }
    const wartet = { wartet: true } as const;
    setThemenliste(wartet);
    const ki = await kiPruefen(KI_FRIST_MS);
    // Hat der DJ inzwischen etwas anderes gewählt, kommt die Antwort zu spät.
    setThemenliste((aktuell) =>
      aktuell !== wartet
        ? aktuell
        : ki.art === "bereit"
          ? { modell: modellWaehlen(ki.modelle) }
          : { anleitung: true, start: ki },
    );
  }

  function abmeldenKlick() {
    abmelden();
    geraetAbmelden();
    setToken(null);
    setPlaylists(null);
    setErstellt([]);
    setThemenliste(null);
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
    setThemenliste(null);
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
      {(raum) => {
        const ansicht = (ton?: TonTeilenStand) =>
          aufStartseite
            ? startseite(
                raumOffen,
                raum.spieler.filter((s) => s.verbunden).length +
                  (raumOffen.dj !== undefined ? 1 : 0),
              )
            : (spielAnsicht(raum, ton) ?? raumSeite(raum));
        // Online hört jeder den Song im eigenen Browser (ADR 0008). Zwischen zwei Spielen läuft das Teilen weiter, zu
        // sehen ist es nur im Spiel.
        return raumOffen.dj !== undefined ? (
          <TonTeilen kanal={kanal}>{ansicht}</TonTeilen>
        ) : (
          ansicht()
        );
      }}
    </ImRaum>
  );

  // Raum-Seite: Playlist wählen oder Themenliste erstellen, in der Fußleiste vorbereiten und starten.
  function raumSeite(raum?: TischRaumStand) {
    const menue = (code?: string) =>
      (token || raum) && (
        <RaumMenue
          code={code}
          onAbmelden={token ? abmeldenKlick : undefined}
          onSchliessen={raum && (() => raumSchliessen(raum))}
        />
      );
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
      menue: menue(),
    };

    const themenlisteZu = () => setThemenliste(null);
    if (token && themenliste && "anleitung" in themenliste) {
      return (
        <KiAnleitung
          start={themenliste.start}
          onWeiter={(modell) => setThemenliste({ modell })}
          onZurueck={themenlisteZu}
          zeigen={(teile) => (
            <RaumSeite {...seite} menue={menue(tischRaum?.code)} {...teile} />
          )}
        />
      );
    }
    if (token && themenliste && "modell" in themenliste) {
      // Wer sich vor den Themenlisten angemeldet hat, hat das Recht dazu noch nicht gegeben.
      if (!darfPlaylistAnlegen(token)) {
        return (
          <RaumSeite
            {...seite}
            themaseite
            regie={
              <>
                <h2>KI-generierte Playlist erstellen</h2>
                <p>Die App braucht einmalig dein Okay, Playlists anzulegen.</p>
                <p>
                  Nach dem Anmelden wählst du „KI-generierte Playlist erstellen“
                  noch einmal.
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
          modell={themenliste.modell}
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
              onThemenliste={token ? themenlisteKlick : undefined}
              onKiInfo={() => setThemenliste({ anleitung: true })}
              kiWartet={themenliste !== null && "wartet" in themenliste}
              onWaehlen={(wahl) => {
                setThemenliste(null);
                setGewaehlt(wahl);
              }}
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
              onClick={() => {
                setThemenliste(null);
                setSpiel({ songs: [...SONGLISTE], demo: true });
              }}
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
        onStarten={(songs, abspieler) => {
          setThemenliste(null);
          setSpiel({ songs, abspieler, demo: false });
        }}
      />
    );
  }

  // null: Es läuft kein Spiel.
  function spielAnsicht(raum?: TischRaumStand, ton?: TonTeilenStand) {
    if (!spiel) return null;
    return (
      <SpielAnsicht
        ton={ton}
        songs={spiel.songs}
        abspieler={spiel.abspieler}
        onJahrKorrigiert={spiel.demo ? undefined : korrekturSpeichern}
        modus={tischRaum ? tischRaumModus(tischRaum) : undefined}
        raum={
          raum && kanal && tischRaum
            ? {
                kanal,
                onStand: setStand,
                dj: tischRaum.dj,
                code: tischRaum.code,
                spieler: raum.spieler,
                staende: raum.staende,
                fehler: raum.fehler,
              }
            : undefined
        }
        beenden={{
          text: spiel.demo ? "Demo beenden" : "Andere Playlist",
          onKlick: () => window.confirm("Spiel beenden?") && spielBeenden(),
        }}
        onSchliessen={raum && (() => raumSchliessen(raum))}
      />
    );
  }
}
