"use client";

import Fortschritt from "@/app/ui/fortschritt";
import Fuss, { HauptAktion } from "@/app/ui/fuss";
import Meldung from "@/app/ui/meldung";
import Musikspur from "@/app/ui/musikspur";
import Siegerkarte from "@/app/ui/siegerkarte";
import { Dahinter, type SpielerZeile } from "@/app/ui/spielstand";
import Studio from "@/app/ui/studio";
import Tafel, {
  Rueckblick,
  Sieg,
  useTafel,
  type KiMeldung,
} from "@/app/ui/tafel";
import type { TonTeilenStand } from "@/app/ui/ton-teilen";
import { BUZZER_SPIELZEIT_MS, type BuzzerStand } from "@/lib/buzzer";
import type { Karte } from "@/lib/karte";
import type { Notiz } from "@/lib/raum/notizen";
import type { Runde } from "@/lib/spiel";

export type Musik = {
  laeuft: boolean;
  // Der Ausschnitt ist zu Ende oder der DJ hat angehalten, der Song pausiert.
  vorbei: boolean;
  dauerMs: number | null;
  // Neuer Wert: Musikspur beginnt von vorn.
  start: number;
  // Der Start ist gescheitert: Nur "Nochmal" startet den Song neu.
  fehler: boolean;
  onNochmal: () => void;
  onAnhalten: () => void;
  onWeiterhoeren: () => void;
};

// Der Tisch im Spiel (ADR 0019): links die Tafel mit Rad, Kategorie, Lösung und Bingo, rechts die Spalte, unten Musik
// und die eine Hauptaktion.
export default function Tisch({
  runde,
  buzzer,
  dj,
  mitRaum,
  gewinner,
  spieler,
  stapelLeer,
  mitMusik,
  musik,
  meldung,
  kiMeldung,
  notizen,
  menue,
  spalte,
  spalteOffen,
  ton,
  antwortTon,
  onRadDrehen,
  onLoesungAnzeigen,
  onVonVorn,
  onNeuesSpiel,
  onRadSteht,
  onJahrKorrigieren,
  onBuzzer,
  onGruppeEntscheidet,
}: {
  runde: Runde | null;
  buzzer: BuzzerStand | null;
  // Name des DJs, wenn er online mitspielt.
  dj?: string;
  mitRaum: boolean;
  // null: noch kein Bingo. Ohne Raum bleibt die Liste bei Bingo leer.
  gewinner: readonly string[] | null;
  // Alle Mitspieler, online auch der DJ.
  spieler: readonly SpielerZeile[];
  stapelLeer: boolean;
  // Mit Spotify läuft zu jeder Runde der Song.
  mitMusik: boolean;
  // Fehlt, solange kein Song gestartet ist.
  musik?: Musik;
  meldung: string | null;
  kiMeldung: KiMeldung | null;
  // Online im klassischen Bingo: die Notizen aller, sichtbar ab der Auflösung.
  notizen?: readonly Notiz[];
  menue: React.ReactNode;
  // Rechte Spalte: Spielstand oder eigene Karte.
  spalte: React.ReactNode;
  // Vom Menü geöffnet, liegt dann statt der Spalte dort, auch bei Bingo.
  spalteOffen: React.ReactNode;
  // Nur online: Der DJ teilt den Ton mit den Spielern.
  ton?: TonTeilenStand;
  // Bausteine für den Ton der Antwort im Buzzer-Modus.
  antwortTon: React.ReactNode;
  onRadDrehen: () => void;
  onLoesungAnzeigen: () => void;
  // Mischt neu und dreht gleich.
  onVonVorn: () => void;
  onNeuesSpiel: () => void;
  onRadSteht: () => void;
  // Nur mit Spotify: Der DJ korrigiert in der Auflösung das Jahr.
  onJahrKorrigieren?: (jahr: number) => void;
  onBuzzer: () => void;
  onGruppeEntscheidet: (richtig: boolean) => void;
}) {
  const online = dj !== undefined;
  const bingo = gewinner !== null;
  const tafel = useTafel(runde, buzzer, bingo);
  const { dreht, phase } = tafel;
  const aufgeloest = runde?.aufgeloest ?? false;
  const kopf = (
    <header className="kopf raster">
      <div className="marke d">Musik-Bingo</div>
      <div className="runde">
        {runde ? `Runde ${runde.nummer}` : "Neues Spiel"}
        {online && <span className="rolle">Du bist DJ</span>}
      </div>
      {menue}
    </header>
  );

  if (gewinner && !online) {
    const karten = gewinner.flatMap((name) => {
      const karte = spieler.find((s) => s.name === name)?.stand?.karte;
      return karte ? [{ name, karte }] : [];
    });
    return (
      <Studio licht="bingo">
        <div className="seite">
          {kopf}
          <main className="raster">
            <section className="sieg anim" aria-label="Bingo">
              <Sieg gewinner={gewinner} />
              {runde && <p>Fünf in einer Reihe in Runde {runde.nummer}.</p>}
              {aufgeloest && (
                <Rueckblick
                  runde={runde!}
                  onJahrKorrigieren={onJahrKorrigieren}
                >
                  {/* Mit Buzzer hakt nur der Gewinner ab. */}
                  {mitRaum && !buzzer && (
                    <p>Auch richtig? Hake am Handy noch ein Feld ab.</p>
                  )}
                </Rueckblick>
              )}
            </section>
            {spalteOffen ||
              (mitRaum ? <Siegerkarten karten={karten} /> : spalte)}
          </main>
          <footer className="fuss raster">
            <Fuss
              links={
                meldung ? (
                  <Meldung>{meldung}</Meldung>
                ) : (
                  <Dahinter spieler={spieler} gewinner={gewinner} />
                )
              }
              aktion={
                <HauptAktion onClick={onNeuesSpiel}>Neues Spiel</HauptAktion>
              }
            />
          </footer>
        </div>
      </Studio>
    );
  }

  const offen = runde !== null && !dreht && !runde.aufgeloest;
  const strittig = offen && buzzer?.phase === "strittig";

  // Der Hinweis zum Ton steht beim Raten auf der Tafel, sonst hier.
  const hinweis = meldung ?? (phase !== "raten" ? ton?.hinweis : undefined);
  const links = (
    <>
      {hinweis ? (
        <Meldung>{hinweis}</Meldung>
      ) : bingo ? (
        <Dahinter spieler={spieler} gewinner={gewinner} ich={dj} />
      ) : !runde ? (
        <p>
          {mitMusik
            ? "Dreh das Rad. Dann startet der Song."
            : "Dreh das Rad für die erste Runde."}
        </p>
      ) : !mitMusik ? (
        !stapelLeer || !aufgeloest ? (
          <p>Demo ohne Musik</p>
        ) : null
      ) : dreht ? (
        <Fortschritt
          text="Song startet gleich"
          wert=""
          stand={{ fertig: 0, gesamt: 1 }}
        />
      ) : (
        musik &&
        !(stapelLeer && aufgeloest) && (
          <Musikspur
            key={musik.start}
            laeuft={musik.laeuft}
            {...(buzzer && !aufgeloest
              ? {
                  dauerMs: BUZZER_SPIELZEIT_MS,
                  vergangenMs: buzzer.spielzeitMs,
                }
              : { dauerMs: musik.dauerMs })}
          />
        )
      )}
      {!bingo && !dreht && musik && runde && (
        <Musikknoepfe
          musik={musik}
          aufgeloest={aufgeloest}
          // Mit Buzzer nur, solange er offen ist: nicht in eine Antwort hinein, nicht nach 30 Sekunden.
          gesperrt={!aufgeloest && buzzer !== null && buzzer.phase !== "laeuft"}
        />
      )}
      {!bingo && aufgeloest && !dreht && stapelLeer && (
        <p>
          <b>Alle Songs gespielt.</b> Von vorn mischt sie neu, die Karten
          bleiben.
        </p>
      )}
      {strittig && (
        <button type="button" className="neben" onClick={onLoesungAnzeigen}>
          Lösung anzeigen
        </button>
      )}
      {online && offen && buzzer?.phase === "laeuft" && (
        <button type="button" className="neben" onClick={onBuzzer}>
          Buzzern <small>Esc</small>
        </button>
      )}
      {!bingo && ton && (
        <>
          {ton.knopf}
          {/* Mit Buzzer oder „Nochmal“ stehen hier schon genug Knöpfe. */}
          {!buzzer && (aufgeloest || !musik || musik.laeuft) && (
            <p>{ton.text}</p>
          )}
        </>
      )}
      {antwortTon}
    </>
  );

  const aktion = bingo ? (
    <HauptAktion onClick={onNeuesSpiel}>Neues Spiel</HauptAktion>
  ) : !runde ? (
    <HauptAktion onClick={onRadDrehen}>Rad drehen</HauptAktion>
  ) : dreht ? (
    <HauptAktion disabled>Rad dreht sich</HauptAktion>
  ) : strittig ? (
    <div className="paar">
      <HauptAktion onClick={() => onGruppeEntscheidet(true)}>
        Richtig
      </HauptAktion>
      <button
        type="button"
        className="neben"
        onClick={() => onGruppeEntscheidet(false)}
      >
        Falsch
      </button>
    </div>
  ) : !aufgeloest ? (
    <HauptAktion onClick={onLoesungAnzeigen}>Lösung anzeigen</HauptAktion>
  ) : stapelLeer ? (
    <HauptAktion onClick={onVonVorn}>Von vorn</HauptAktion>
  ) : (
    <HauptAktion onClick={onRadDrehen}>Nächste Runde</HauptAktion>
  );

  return (
    <Studio licht={tafel.licht}>
      <div
        className={online ? "seite spiel on" : "seite spiel"}
        data-s={phase}
        style={
          runde && !dreht
            ? ({ "--k": runde.kategorie.farbe } as React.CSSProperties)
            : undefined
        }
      >
        {kopf}
        <main className="raster">
          <Tafel
            tafel={tafel}
            runde={runde}
            buzzer={buzzer}
            kiMeldung={kiMeldung}
            hinweis={ton?.hinweis}
            dj
            online={online}
            mitRaum={mitRaum}
            ich={dj}
            gewinner={gewinner}
            spieler={spieler}
            notizen={notizen}
            onRadSteht={onRadSteht}
            onJahrKorrigieren={onJahrKorrigieren}
          />
          {spalteOffen || spalte}
        </main>
        <footer className="fuss raster">
          <Fuss links={links} aktion={aktion} />
        </footer>
      </div>
    </Studio>
  );
}

// Eine Karte groß, mehrere nebeneinander mit dem Namen darunter.
function Siegerkarten({
  karten,
}: {
  karten: readonly { name: string; karte: Karte }[];
}) {
  if (karten.length < 2) {
    return karten.map((k) => <Siegerkarte key={k.name} {...k} />);
  }
  const spalten = karten.length > 4 ? 3 : 2;
  const zeilen = Math.ceil(karten.length / spalten);
  return (
    <div
      className="siegkarten"
      style={
        { "--spalten": spalten, "--zeilen": zeilen } as React.CSSProperties
      }
    >
      {karten.map((k) => (
        <figure key={k.name}>
          <Siegerkarte {...k} />
          <figcaption>{k.name}</figcaption>
        </figure>
      ))}
    </div>
  );
}

function Musikknoepfe({
  musik,
  aufgeloest,
  gesperrt,
}: {
  musik: Musik;
  aufgeloest: boolean;
  gesperrt: boolean;
}) {
  if (gesperrt) return null;
  if (musik.laeuft) {
    return (
      <button type="button" className="neben" onClick={musik.onAnhalten}>
        Pause
      </button>
    );
  }
  return (
    <>
      {(aufgeloest || !musik.fehler) && (
        <button type="button" className="neben" onClick={musik.onWeiterhoeren}>
          Weiterhören
        </button>
      )}
      {!aufgeloest && (
        <button type="button" className="neben" onClick={musik.onNochmal}>
          Nochmal
        </button>
      )}
    </>
  );
}
