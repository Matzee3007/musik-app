"use client";

import { useEffect, useRef, useState } from "react";
import { GrosseFrage, GrosseLoesung, GrosserName } from "@/app/ui/gross";
import Meldung from "@/app/ui/meldung";
import NotizenListe from "@/app/ui/notizen-liste";
import RadAnsicht, { RAD_FELDER } from "@/app/ui/rad-ansicht";
import { VolleReihe } from "@/app/ui/siegerkarte";
import type { SpielerZeile } from "@/app/ui/spielstand";
import type { Licht } from "@/app/ui/studio";
import type { BuzzerStand } from "@/lib/buzzer";
import { gueltigesJahr } from "@/lib/erscheinungsjahr";
import type { KategorieId } from "@/lib/kategorien";
import type { Notiz } from "@/lib/raum/notizen";
import type { Runde } from "@/lib/spiel";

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

// Was die Tafel gerade zeigt, mit dem passenden Licht. Kategorie und Knöpfe erst zeigen, wenn das Rad steht. Eine neue
// Runde dreht das Rad, auch ohne Klick (Online-Spieler). Beim ersten Rendern nicht: Wer mitten in einer Runde beitritt,
// sieht ihre Kategorie gleich.
export function useTafel(
  runde: Runde | null,
  buzzer: BuzzerStand | null,
  bingo: boolean,
) {
  const [dreht, setDreht] = useState(false);
  const nummer = runde?.nummer ?? null;
  const [gesehen, setGesehen] = useState(nummer);
  if (nummer !== gesehen) {
    setGesehen(nummer);
    setDreht(nummer !== null);
  }
  const { huelle, licht: radLicht } = useLichtDesRads(dreht);

  const antwortet =
    buzzer?.phase === "antwort" ||
    buzzer?.phase === "strittig" ||
    buzzer?.phase === "beendet";
  const phase = bingo
    ? "bingo"
    : !runde || dreht
      ? "drehen"
      : runde.aufgeloest || antwortet
        ? "loesung"
        : "raten";
  const licht: Licht =
    phase === "bingo"
      ? "bingo"
      : phase === "drehen"
        ? (dreht && radLicht) || "neutral"
        : runde!.kategorie.id;
  return { dreht, phase, licht, huelle, radSteht: () => setDreht(false) };
}

// Die Tafel mit Rad, Kategorie, Lösung und Bingo: am Tisch und online bei jedem Spieler gleich (ADR 0019).
export default function Tafel({
  tafel,
  runde,
  buzzer,
  kiMeldung = null,
  hinweis,
  dj = false,
  online,
  mitRaum = true,
  ich,
  gewinner,
  spieler,
  notizen,
  onRadSteht,
  onJahrKorrigieren,
}: {
  tafel: ReturnType<typeof useTafel>;
  runde: Runde | null;
  buzzer: BuzzerStand | null;
  kiMeldung?: KiMeldung | null;
  // Fehler, der beim Raten unter der Frage steht.
  hinweis?: string;
  // Er zeigt die Lösung, die anderen warten auf ihn.
  dj?: boolean;
  online: boolean;
  mitRaum?: boolean;
  // Eigener Name, wenn hier jemand online mitspielt.
  ich?: string;
  // null: noch kein Bingo.
  gewinner: readonly string[] | null;
  spieler: readonly SpielerZeile[];
  // Online im klassischen Bingo: die Notizen aller, sichtbar ab der Auflösung.
  notizen?: readonly Notiz[];
  onRadSteht?: () => void;
  onJahrKorrigieren?: (jahr: number) => void;
}) {
  const { phase, huelle, radSteht } = tafel;
  const aufgeloest = runde?.aufgeloest ?? false;
  const sieger = gewinner
    ?.map((name) => spieler.find((s) => s.name === name))
    .find((s) => s?.stand?.karte);

  function stillstand() {
    radSteht();
    onRadSteht?.();
  }

  return (
    <section className="buehne" aria-label="Tisch">
      <div className="schirm" aria-hidden>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <i key={i} style={{ "--i": i } as React.CSSProperties} />
        ))}
      </div>
      {/* Das Rad bleibt immer eingehängt: Ein neu eingehängtes Rad hat keinen alten Winkel, der Browser spielt
                dann keinen Übergang ab, und "Rad steht" (transitionend) käme nie. */}
      <div className="lage drehen" ref={huelle}>
        <RadAnsicht runde={runde} onStillstand={stillstand} />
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
              runde!.kategorie.hinweis && <p>{runde!.kategorie.hinweis}</p>
            )}
          </div>
          {hinweis && <Meldung>{hinweis}</Meldung>}
        </div>
      )}
      {phase === "loesung" && !aufgeloest && (
        <div className="lage loesung">
          <p className="kat d">{runde!.kategorie.name}</p>
          <Antwort buzzer={buzzer!} kiMeldung={kiMeldung} dj={dj} />
        </div>
      )}
      {phase === "loesung" && aufgeloest && (
        <Loesung
          key={runde!.nummer}
          runde={runde!}
          onJahrKorrigieren={onJahrKorrigieren}
        >
          {buzzer ? (
            <p className="tu">{gewonnen(buzzer.gewinner, ich)}</p>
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
          {aufgeloest && (
            <Rueckblick runde={runde!}>
              {notizen && notizen.length > 0 && (
                <NotizenListe notizen={notizen} />
              )}
            </Rueckblick>
          )}
        </div>
      )}
    </section>
  );
}

function gewonnen(name: string | null, ich?: string): string {
  if (name === null) return "Niemand lag richtig.";
  return name === ich
    ? "Du hast zuerst gebuzzert und lagst richtig."
    : `${name} hat zuerst gebuzzert und lag richtig.`;
}

export function Sieg({ gewinner }: { gewinner: readonly string[] }) {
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

// Die Lösung klein unter dem Sieger: Andere dürfen in dieser Runde noch abhaken und prüfen dafür ihre Antwort (ADR 0002).
export function Rueckblick({
  runde: { song, kategorie },
  children,
}: {
  runde: Runde;
  children?: React.ReactNode;
}) {
  return (
    <div className="rueckblick" role="group" aria-label="Lösung der Runde">
      <div
        className="antwort"
        style={{ "--k": kategorie.farbe } as React.CSSProperties}
      >
        <span>{kategorie.name}</span>
        <p>
          <b>
            {/* Bei Titel und Interpret steht die Lösung schon in der Zeile. */}
            {["titel", "interpret"].includes(kategorie.id)
              ? song.titel
              : kategorie.loesung(song)}
          </b>{" "}
          {["titel", "interpret"].includes(kategorie.id)
            ? `${song.interpret}, ${song.jahr}`
            : `${song.titel} von ${song.interpret}, ${song.jahr}`}
        </p>
      </div>
      {children}
    </div>
  );
}

// Buzzer-Modus: Jemand antwortet, die Gruppe entscheidet oder die Zeit ist um. Die Lösung bleibt verborgen.
function Antwort({
  buzzer,
  kiMeldung,
  dj,
}: {
  buzzer: BuzzerStand;
  kiMeldung: KiMeldung | null;
  dj: boolean;
}) {
  const vorbei = buzzer.phase === "beendet";
  return (
    <div>
      <GrosserName text={vorbei ? "30 Sekunden" : (buzzer.antworter ?? "")} />
      <div className="buzz" aria-live="polite">
        <p className="zeile">
          {vorbei
            ? dj
              ? "sind vorbei. Zeig jetzt die Lösung."
              : "sind vorbei. Der DJ zeigt die Lösung."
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
