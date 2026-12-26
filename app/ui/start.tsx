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
import Buehne from "@/app/ui/buehne";
import ModusWahl, { MODUS_NAME } from "@/app/ui/modus-wahl";
import OrtWahl from "@/app/ui/ort-wahl";
import PlaylistAuswahl from "@/app/ui/playlist-auswahl";
import RaumKopf from "@/app/ui/raum-kopf";
import SpielAnsicht from "@/app/ui/spiel-ansicht";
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
  // Erst der Modus, dann der Ort, dann entsteht der Raum (ADR 0013). null: noch nicht gewählt oder im offenen Raum
  // gerade beim Ändern.
  const [modus, setModus] = useState<SpielModus | null>(null);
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
    Promise.resolve(tischRaumLaden()).then((raum) => {
      setTischRaum(raum);
      if (raum) setModus(tischRaumModus(raum));
    });
    (id ? gueltigesToken(id) : Promise.resolve(null))
      .catch((fehler) => {
        console.error(fehler);
        setUnerreichbar(true);
        return null;
      })
      .then(setToken);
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

  // Mit dj ein Online-Raum (ADR 0008), ohne ein lokaler. Der Modus steht im Raum, damit er ein Neuladen übersteht.
  function eroeffnen(gewaehlt: SpielModus, dj?: string) {
    const raum: TischRaum = {
      code: neuerRaumCode(),
      bekannt: [],
      modus: gewaehlt,
      ...(dj !== undefined && { dj }),
    };
    tischRaumSpeichern(raum);
    setTischRaum(raum);
    setWeiter(false);
  }

  // Im offenen Raum ändert die Wahl nur den Modus, Raum und Code bleiben.
  function modusAendern(neu: SpielModus) {
    setModus(neu);
    if (!tischRaum) return;
    const raum = { ...tischRaum, modus: neu };
    tischRaumSpeichern(raum);
    setTischRaum(raum);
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
    if (!tischRaum) setModus(null);
  }

  // Angemeldet führt Demo beenden zur Playlist, sonst zurück in die Lobby oder ohne Raum auf die Startseite.
  function demoBeenden() {
    setDemo(false);
    if (token) return;
    setWeiter(false);
    if (!tischRaum) setModus(null);
  }

  const unerreichbarHinweis = unerreichbar && (
    <p className="max-w-sm text-sm text-licht/70">
      Spotify ist gerade nicht erreichbar. Verbindung prüfen und die Seite neu
      laden.
    </p>
  );

  const ohneClientIdHinweis = !id && (
    <p className="max-w-sm text-sm text-licht/70">
      Spotify ist hier nicht eingerichtet, nur die Demo. Lokal:
      NEXT_PUBLIC_SPOTIFY_CLIENT_ID in .env.local eintragen.
    </p>
  );

  // Ohne Raum: Startseite, dann Modus und Ort. Ohne Supabase gibt es keinen Raum, dann gleich Playlist oder Demo.
  if (!tischRaum || !kanal) {
    if (!token && !demo) {
      // Ohne Supabase wartet die Startseite auf das Token, sonst blitzte sie vor den Playlists auf.
      if (!supabase && token === undefined) return null;
      return (
        <Buehne
          supabase={supabase}
          anmeldenAus={!id}
          hinweis={ohneClientIdHinweis || unerreichbarHinweis}
          onAnmelden={anmelden}
          onDemo={() => setDemo(true)}
          onBeitreten={(c) => router.push(`/raum/${c}`)}
        />
      );
    }
    let inhalt: React.ReactNode;
    if (!supabase) inhalt = ablauf();
    else if (!modus)
      inhalt = (
        <ModusWahl
          zurueck={token ? "Abmelden" : "Demo beenden"}
          onWaehlen={setModus}
          onZurueck={token ? abmeldenKlick : demoBeenden}
        />
      );
    else
      inhalt = (
        <OrtWahl
          modus={modus}
          onTisch={() => eroeffnen(modus)}
          onOnline={(dj) => eroeffnen(modus, dj)}
          onModusAendern={() => setModus(null)}
        />
      );
    if (!supabase) return <Rahmen>{inhalt}</Rahmen>;
    return (
      <Rahmen
        kontext={modus ? `Neuer Raum · ${MODUS_NAME[modus]}` : "Neuer Raum"}
      >
        {inhalt}
      </Rahmen>
    );
  }

  if (token === undefined) return null;
  const raumOffen = tischRaum;

  // Die Lobby, bis der DJ angemeldet ist oder die Demo läuft und weiter wählt. Beim Ändern des Modus (modus null)
  // steht die Modus-Wahl neben der Schublade.
  const inLobby = modus !== null && (!weiter || (!token && !demo));

  let inhalt: React.ReactNode = null;
  if (!modus) {
    inhalt = (
      <ModusWahl
        zurueck="Zurück"
        onWaehlen={modusAendern}
        onZurueck={() => setModus(tischRaumModus(raumOffen))}
      />
    );
  } else if (!inLobby) {
    inhalt = ablauf();
  }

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
  const aktuellerModus = modus ?? tischRaumModus(raumOffen);
  const ort = raumOffen.dj !== undefined ? "Online" : "Am Tisch";
  return (
    <Rahmen
      kontext={`Raum ${raumOffen.code} · ${MODUS_NAME[aktuellerModus]} · ${ort}`}
    >
      {inhalt}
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
          setModus(null);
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
  );

  // Playlist, Vorbereiten und Demo, im Raum nach der Lobby, ohne Supabase gleich nach dem Anmelden.
  function ablauf() {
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
            modus={modus ?? undefined}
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
          modus={modus ?? undefined}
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
        onModusAendern={raum ? () => setModus(null) : undefined}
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
