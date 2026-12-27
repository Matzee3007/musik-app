"use client";

import { useEffect, useRef, useState } from "react";
import Fortschritt from "@/app/ui/fortschritt";
import Fuss, { HauptAktion } from "@/app/ui/fuss";
import { GrosseFrage, GrosseLoesung, GrosserName } from "@/app/ui/gross";
import Meldung from "@/app/ui/meldung";
import Musikspur from "@/app/ui/musikspur";
import NotizenListe from "@/app/ui/notizen-liste";
import RadAnsicht, { RAD_FELDER } from "@/app/ui/rad-ansicht";
import Siegerkarte, { VolleReihe } from "@/app/ui/siegerkarte";
import { nachFeldern, type SpielerZeile } from "@/app/ui/spielstand";
import Studio from "@/app/ui/studio";
import { BUZZER_SPIELZEIT_MS, type BuzzerStand } from "@/lib/buzzer";
import { gueltigesJahr } from "@/lib/erscheinungsjahr";
import type { KategorieId } from "@/lib/kategorien";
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

// Was die Prüfung der gesprochenen Antwort meldet.
export type KiMeldung = { text: string; fehler: boolean };

// Beim Drehen folgt das Licht der Kategorie am Zeiger. Gelesen wird der Winkel, den der Browser gerade zeigt.
function useLichtDesRads(dreht: boolean) {
  const huelle = useRef<HTMLDivElement>(null);
  const [licht, setLicht] = useState<KategorieId | null>(null);
  useEffect(() => {
    if (
      !dreht ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    )
      return;
    let bild = requestAnimationFrame(function lesen() {
      const scheibe = huelle.current?.querySelector(".scheibe");
      const matrix = scheibe && getComputedStyle(scheibe).transform;
      const zahlen = matrix?.match(/^matrix\(([^,]+), ([^,]+)/);
      if (zahlen) {
        const grad =
          (Math.atan2(Number(zahlen[2]), Number(zahlen[1])) * 180) / Math.PI;
        const feld = (Math.round(-grad / 72) + 5) % 5;
        setLicht(RAD_FELDER[feld]);
      }
      bild = requestAnimationFrame(lesen);
    });
    return () => cancelAnimationFrame(bild);
  }, [dreht]);
  return { huelle, licht };
}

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
  // Bausteine für den Ton der Antwort im Buzzer-Modus.
  ton: React.ReactNode;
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
  // Kategorie und Knöpfe erst zeigen, wenn das Rad steht.
  const [dreht, setDreht] = useState(false);
  const nummer = runde?.nummer ?? null;
  const [gesehen, setGesehen] = useState(nummer);
  if (nummer !== gesehen) {
    setGesehen(nummer);
    setDreht(nummer !== null);
  }
  const { huelle, licht } = useLichtDesRads(dreht);

  const online = dj !== undefined;
  const bingo = gewinner !== null;
  const aufgeloest = runde?.aufgeloest ?? false;
  const antwortet =
    buzzer?.phase === "antwort" ||
    buzzer?.phase === "strittig" ||
    buzzer?.phase === "beendet";
  const phase = bingo
    ? "bingo"
    : !runde || dreht
      ? "drehen"
      : aufgeloest || antwortet
        ? "loesung"
        : "raten";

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
  const sieger = gewinner
    ?.map((name) => spieler.find((s) => s.name === name))
    .find((s) => s?.stand?.karte);

  const links = (
    <>
      {meldung ? (
        <Meldung>{meldung}</Meldung>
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
        <>
          <button type="button" className="neben" onClick={onBuzzer}>
            Buzzern
          </button>
          <p>oder Esc drücken</p>
        </>
      )}
      {ton}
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
    <Studio
      licht={
        bingo
          ? "bingo"
          : phase === "drehen"
            ? (dreht && licht) || "neutral"
            : runde!.kategorie.id
      }
    >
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
          <section className="buehne" aria-label="Tisch">
            <div className="schirm" aria-hidden>
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <i key={i} style={{ "--i": i } as React.CSSProperties} />
              ))}
            </div>
            {/* Das Rad bleibt immer eingehängt: Ein neu eingehängtes Rad hat keinen alten Winkel, der Browser spielt
                dann keinen Übergang ab, und "Rad steht" (transitionend) käme nie. */}
            <div className="lage drehen" ref={huelle}>
              <RadAnsicht
                runde={runde}
                onStillstand={() => {
                  setDreht(false);
                  onRadSteht();
                }}
              />
            </div>
            {phase === "raten" && (
              <div className="lage raten">
                <GrosseFrage text={runde!.kategorie.name} />
                <div>
                  <p>{runde!.kategorie.frage}</p>
                  {buzzer ? (
                    <p>
                      {kiMeldung
                        ? kiMeldung.text
                        : online
                          ? "Wer zuerst buzzert, antwortet laut."
                          : "Wer zuerst am Handy buzzert, antwortet laut."}
                    </p>
                  ) : (
                    runde!.kategorie.hinweis && (
                      <p>{runde!.kategorie.hinweis}</p>
                    )
                  )}
                </div>
              </div>
            )}
            {phase === "loesung" && !aufgeloest && (
              <div className="lage loesung">
                <p className="kat d">{runde!.kategorie.name}</p>
                <Antwort buzzer={buzzer!} kiMeldung={kiMeldung} />
              </div>
            )}
            {phase === "loesung" && aufgeloest && (
              <Loesung
                key={runde!.nummer}
                runde={runde!}
                onJahrKorrigieren={onJahrKorrigieren}
              >
                {buzzer ? (
                  <p className="tu">{gewonnen(buzzer.gewinner, dj)}</p>
                ) : notizen ? (
                  <NotizenListe notizen={notizen} />
                ) : (
                  <p className="tu">
                    {mitRaum
                      ? "Richtig? Hake am Handy ein Feld ab."
                      : "Richtig? Hake ein Feld ab."}
                  </p>
                )}
              </Loesung>
            )}
            {gewinner && (
              <div className="lage sieg anim">
                <Sieg gewinner={gewinner} />
                {sieger?.stand?.karte && (
                  <VolleReihe name={sieger.name} karte={sieger.stand.karte} />
                )}
              </div>
            )}
          </section>
          {spalteOffen || spalte}
        </main>
        <footer className="fuss raster">
          <Fuss links={links} aktion={aktion} />
        </footer>
      </div>
    </Studio>
  );
}

function gewonnen(name: string | null, dj?: string): string {
  if (name === null) return "Niemand lag richtig.";
  return name === dj
    ? "Du hast zuerst gebuzzert und lagst richtig."
    : `${name} hat zuerst gebuzzert und lag richtig.`;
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

function Sieg({ gewinner }: { gewinner: readonly string[] }) {
  const namen = gewinner.join(", ");
  return (
    <>
      <h1 className="d" aria-label={namen ? `Bingo! ${namen}` : "Bingo!"}>
        Bingo!
      </h1>
      {namen && (
        <div className={gewinner.length > 2 ? "wer viele d" : "wer d"}>
          {namen}
        </div>
      )}
    </>
  );
}

// Die drei Nächsten hinter dem Bingo.
function Dahinter({
  spieler,
  gewinner,
  ich,
}: {
  spieler: readonly SpielerZeile[];
  gewinner: readonly string[];
  ich?: string;
}) {
  const teile = nachFeldern(spieler)
    .filter((s) => s.stand && !gewinner.includes(s.name))
    .slice(0, 3)
    .map((s) => `${s.name === ich ? "du" : s.name} mit ${s.stand!.abgehakt}`);
  if (teile.length === 0) return null;
  return (
    <p className="gleich">
      Dahinter:{" "}
      {new Intl.ListFormat("de", { type: "conjunction" }).format(teile)}{" "}
      {teile.length === 1 && teile[0].endsWith(" 1") ? "Feld" : "Feldern"}
    </p>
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

// Buzzer-Modus: Jemand antwortet, die Gruppe entscheidet oder die Zeit ist um. Die Lösung bleibt verborgen.
function Antwort({
  buzzer,
  kiMeldung,
}: {
  buzzer: BuzzerStand;
  kiMeldung: KiMeldung | null;
}) {
  const vorbei = buzzer.phase === "beendet";
  return (
    <div>
      <GrosserName text={vorbei ? "30 Sekunden" : (buzzer.antworter ?? "")} />
      <div className="buzz" aria-live="polite">
        <p className="zeile">
          {vorbei
            ? "sind vorbei. Zeig jetzt die Lösung."
            : buzzer.phase === "antwort"
              ? "buzzert und spricht."
              : "War die Antwort richtig?"}
        </p>
        {!vorbei &&
          (kiMeldung?.fehler ? (
            <Meldung>{kiMeldung.text}</Meldung>
          ) : (
            <p>
              {buzzer.phase === "strittig" && "Die Gruppe entscheidet. "}
              {kiMeldung?.text}
            </p>
          ))}
      </div>
    </div>
  );
}

function Loesung({
  runde,
  onJahrKorrigieren,
  children,
}: {
  runde: Runde;
  onJahrKorrigieren?: (jahr: number) => void;
  children: React.ReactNode;
}) {
  // Eingabe für "Jahr korrigieren", null: geschlossen.
  const [jahrFeld, setJahrFeld] = useState<string | null>(null);
  const { song, kategorie } = runde;
  const loesung = kategorie.loesung(song);

  function speichern(e: React.FormEvent) {
    e.preventDefault();
    // Nur ganze Jahre bis heute, sonst bleibt das Feld offen.
    const jahr = gueltigesJahr(jahrFeld!, new Date().getFullYear());
    if (jahr === null) return;
    onJahrKorrigieren!(jahr);
    setJahrFeld(null);
  }

  return (
    <div className="lage loesung anim">
      <p className="kat d" role="status">
        {kategorie.name}
      </p>
      <div>
        <GrosseLoesung key={loesung} text={loesung} />
        <div>
          <div className="song">
            {song.cover && (
              // Ein Bild von Spotify: next/image bräuchte eine Freigabe der Adresse und spart hier nichts.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                className="cover"
                src={song.cover}
                alt={`Cover von ${song.titel}`}
              />
            )}
            <p>
              <b>{song.titel}</b>
              {song.interpret}, {song.jahr}
            </p>
            {(song.jahrUnsicher || onJahrKorrigieren) && (
              <div className="pruefen">
                {jahrFeld === null ? (
                  <>
                    {song.jahrUnsicher && (
                      <span className="unsicher">
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden
                        >
                          <path d="M12 3.5 22 20.5H2zM12 10v4.5M12 17.6v.1" />
                        </svg>
                        <span>Jahr unsicher</span>
                      </span>
                    )}
                    {onJahrKorrigieren && (
                      <button
                        type="button"
                        className="link"
                        onClick={() => setJahrFeld("")}
                      >
                        Jahr korrigieren
                      </button>
                    )}
                  </>
                ) : (
                  <form onSubmit={speichern}>
                    <label htmlFor="jahr">Jahr</label>
                    <input
                      id="jahr"
                      type="number"
                      inputMode="numeric"
                      autoFocus
                      value={jahrFeld}
                      onChange={(e) => setJahrFeld(e.target.value)}
                    />
                    <button type="submit" className="neben">
                      Speichern
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
