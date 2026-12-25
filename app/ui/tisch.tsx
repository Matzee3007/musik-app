import { useState } from "react";
import Knopf from "@/app/ui/knopf";
import { HauptKnopf, ImSpalte, NebenKnopf, Satz } from "@/app/ui/aktionsspalte";
import BuzzerKnopf from "@/app/ui/buzzer-knopf";
import Musikspur from "@/app/ui/musikspur";
import NotizenListe from "@/app/ui/notizen-liste";
import RadAnsicht from "@/app/ui/rad-ansicht";
import Zeitleiste from "@/app/ui/zeitleiste";
import { gueltigesJahr } from "@/lib/erscheinungsjahr";
import { KATEGORIEN } from "@/lib/kategorien";
import type { Runde } from "@/lib/spiel";
import type { BuzzerStand } from "@/lib/buzzer";
import type { SpielModus } from "@/lib/spiel";
import type { Notiz } from "@/lib/raum/notizen";

const jahrzehnt = KATEGORIEN.find((k) => k.id === "jahrzehnt")!;

export default function Tisch({
  runde,
  stapelLeer,
  bingo,
  gewinner,
  onRadDrehen,
  onLoesungAnzeigen,
  onVonVorn,
  onNeuesSpiel,
  onRadSteht,
  musik,
  onJahrKorrigieren,
  meldung,
  zuschauer = false,
  modus = "normal",
  buzzer,
  onlineBuzzer = false,
  onBuzzer,
  onGruppeEntscheidet,
  gespielt,
  notizen,
}: {
  runde: Runde | null;
  stapelLeer: boolean;
  bingo: boolean;
  // Nur im Raum: die Spieler mit Bingo.
  gewinner?: string[];
  onRadDrehen: () => void;
  onLoesungAnzeigen: () => void;
  onVonVorn: () => void;
  onNeuesSpiel: () => void;
  // Nur mit Spotify: Das Rad steht, jetzt soll der Song laufen.
  onRadSteht?: () => void;
  // Nur mit Spotify, sonst steht dort wie in der Demo "Song läuft".
  musik?: {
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
  // Nur mit Spotify: Der DJ korrigiert in der Auflösung das Jahr.
  onJahrKorrigieren?: (jahr: number) => void;
  // Nur mit Spotify: Ein Befehl an Spotify ist gescheitert.
  meldung?: string | null;
  // Der Tisch eines Spielers im Online-Modus: dieselbe Ansicht ohne Knöpfe, gesteuert vom DJ.
  zuschauer?: boolean;
  modus?: SpielModus;
  buzzer?: BuzzerStand | null;
  onlineBuzzer?: boolean;
  onBuzzer?: () => void;
  onGruppeEntscheidet?: (richtig: boolean) => void;
  // Aufgelöste Runden für die Zeitleiste, neueste zuerst (gespieltMitAktueller). Ohne Angabe keine Zeitleiste.
  gespielt?: Runde[];
  // Online im Modus normal: die Notizen aller, sichtbar ab der Auflösung (Plan 2026-12-25-notizen-in-der-aufloesung).
  notizen?: readonly Notiz[];
}) {
  // Kategorie und Knöpfe erst zeigen, wenn das Rad steht.
  const [dreht, setDreht] = useState(false);
  // Eingabe für "Jahr korrigieren", null: geschlossen.
  const [jahrFeld, setJahrFeld] = useState<string | null>(null);
  // Eine neue Runde dreht das Rad, auch ohne Klick (Zuschauer). Beim ersten Rendern nicht: Wer mitten in einer Runde
  // beitritt, sieht ihre Kategorie gleich.
  const nummer = runde?.nummer ?? null;
  const [gesehen, setGesehen] = useState(nummer);
  if (nummer !== gesehen) {
    setGesehen(nummer);
    if (nummer !== null) setDreht(true);
  }

  function drehen() {
    setDreht(true);
    setJahrFeld(null);
    onRadDrehen();
  }

  const etikett = "text-licht/60";
  // Die Runde ist offen: Das Rad steht, die Lösung ist noch nicht da.
  const offen = runde !== null && !dreht && !runde.aufgeloest;
  const aufgeloest = runde?.aufgeloest ?? false;
  const loesung = runde ? runde.kategorie.loesung(runde.song) : "";
  const leise = "font-schild text-[2.4rem] text-licht/60";

  // Der Satz der Spalte sagt, was jetzt zu tun ist (Plan 2026-12-22-redesign-aktionsspalte, Screen „Spiel“).
  const satz = bingo
    ? "Das Spiel ist vorbei. Startet ein neues, wenn alle bereit sind."
    : !runde
      ? "Dreh das Rad. Dann startet der Song."
      : dreht
        ? "Gleich steht das Rad."
        : aufgeloest && buzzer
          ? buzzer.gewinner
            ? `${buzzer.gewinner} hakt ein Feld ${runde.kategorie.name} ab.`
            : "Niemand lag richtig."
          : aufgeloest
            ? `Wer richtig lag, hakt ein Feld ${runde.kategorie.name} ab.`
            : `Alle raten: ${runde.kategorie.name}. Zeig die Lösung, wenn alle so weit sind.`;

  // Der Song: verdeckt bis zur Auflösung, danach mit Cover, Titel, Interpret, Jahr und Jahrzehnt.
  const song = runde && !dreht && (
    <div className="grid grid-cols-[72px_minmax(0,1fr)] items-center gap-x-3.5 gap-y-2 border-t border-linie pt-3.5">
      <div className="grid aspect-square w-[72px] place-items-center overflow-hidden rounded-md border border-rand/60 bg-ebene font-schild text-[28px] text-licht/80">
        {aufgeloest && runde.song.cover ? (
          // Ein Bild von Spotify am Tisch: next/image bräuchte eine Freigabe der Adresse und spart hier nichts.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={runde.song.cover}
            alt={`Cover von ${runde.song.titel}`}
            className="size-full object-cover"
          />
        ) : (
          <span aria-hidden>{aufgeloest ? "♪" : "?"}</span>
        )}
      </div>
      {aufgeloest ? (
        <div className="min-w-0">
          <h3 className="line-clamp-2 text-xl leading-tight font-bold break-words">
            {runde.song.titel}
          </h3>
          <p className="text-[15px] text-licht/75">
            <span>{runde.song.interpret}</span> ·{" "}
            <span>{String(runde.song.jahr)}</span> ·{" "}
            <span>{jahrzehnt.loesung(runde.song)}</span>
          </p>
        </div>
      ) : (
        <div className="min-w-0">
          <h3 className="text-xl leading-tight font-bold">
            Song {runde.nummer} läuft
          </h3>
          <p className="text-[15px] text-licht/75">
            Titel und Interpret noch verdeckt
          </p>
        </div>
      )}
      {aufgeloest && runde.song.jahrUnsicher && (
        <p className="col-span-2 font-semibold text-signal">Jahr unsicher</p>
      )}
      {aufgeloest &&
        onJahrKorrigieren &&
        (jahrFeld === null ? (
          <button
            className="col-span-2 inline-flex min-h-11 items-center justify-self-start underline underline-offset-4 outline-fokus focus-visible:outline-3 focus-visible:outline-offset-3"
            onClick={() => setJahrFeld("")}
          >
            Jahr korrigieren
          </button>
        ) : (
          <div className="col-span-2 flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2">
              Jahr
              <input
                type="number"
                className="h-11 w-24 rounded-lg border-2 border-rand bg-grund px-2 text-licht outline-fokus focus-visible:outline-3"
                value={jahrFeld}
                onChange={(e) => setJahrFeld(e.target.value)}
              />
            </label>
            <Knopf
              art="neben"
              onClick={() => {
                // Nur ganze Jahre bis heute, sonst bleibt das Feld offen.
                const jahr = gueltigesJahr(jahrFeld, new Date().getFullYear());
                if (jahr === null) return;
                onJahrKorrigieren(jahr);
                setJahrFeld(null);
              }}
            >
              Speichern
            </Knopf>
          </div>
        ))}
    </div>
  );

  return (
    <section aria-label="Tisch" className="@container grid w-full gap-6">
      {meldung && (
        <p role="alert" className="text-signal">
          {meldung}
        </p>
      )}

      {!zuschauer && (
        <ImSpalte>
          <Satz>{satz}</Satz>
          {bingo ? (
            <HauptKnopf onClick={onNeuesSpiel}>Neues Spiel</HauptKnopf>
          ) : !runde ? (
            <HauptKnopf onClick={drehen}>Rad drehen</HauptKnopf>
          ) : offen ? (
            <HauptKnopf onClick={onLoesungAnzeigen}>Lösung anzeigen</HauptKnopf>
          ) : aufgeloest ? (
            stapelLeer ? (
              <HauptKnopf onClick={onVonVorn}>Von vorn</HauptKnopf>
            ) : (
              <HauptKnopf onClick={drehen}>Nächste Runde</HauptKnopf>
            )
          ) : null}
          {!bingo && offen && (
            <div className="grid gap-2.5">
              {/* Mit Buzzer nur, solange er offen ist: nicht in eine Antwort hinein, nicht nach 30 Sekunden. */}
              {musik?.vorbei && (!buzzer || buzzer.phase === "laeuft") && (
                <>
                  <NebenKnopf onClick={musik.onNochmal}>Nochmal</NebenKnopf>
                  {!musik.fehler && (
                    <NebenKnopf onClick={musik.onWeiterhoeren}>
                      Weiterhören
                    </NebenKnopf>
                  )}
                </>
              )}
              {musik?.laeuft && (
                <NebenKnopf onClick={musik.onAnhalten}>Anhalten</NebenKnopf>
              )}
            </div>
          )}
          {!bingo && aufgeloest && musik && (
            // Läuft der Song, "Anhalten", steht er, "Weiterhören".
            <NebenKnopf
              onClick={musik.laeuft ? musik.onAnhalten : musik.onWeiterhoeren}
            >
              {musik.laeuft ? "Anhalten" : "Weiterhören"}
            </NebenKnopf>
          )}
          {song}
        </ImSpalte>
      )}

      {/* Breit: Rad links, rechts Runde und Zeitleiste. Das Rad bleibt immer eingehängt: Ein neu eingehängtes Rad hat
          keinen alten Winkel, der Browser spielt dann keinen Übergang ab, und "Rad steht" (transitionend) käme nie. */}
      <div className="grid items-start justify-items-center gap-8 @3xl:grid-cols-[minmax(0,420px)_minmax(0,1fr)] @3xl:justify-items-stretch @3xl:gap-10">
        <div className="relative w-80 max-w-full shrink-0 rounded-full p-1.5 ring-2 ring-linie @3xl:w-full">
          <RadAnsicht
            runde={runde}
            onStillstand={() => {
              setDreht(false);
              onRadSteht?.();
            }}
          />
        </div>

        <div className="grid w-full max-w-xl content-start gap-6 @3xl:max-w-none">
          <section
            aria-label="Runde"
            className="relative grid gap-4 rounded-2xl border border-linie bg-flaeche p-5"
          >
            {bingo && (
              <div className="pointer-events-none absolute inset-0 rounded-2xl ring-[3px] ring-akzent ring-inset" />
            )}

            {/* Kopf: Runde und Kategorie. Ohne Kategorie ein leeres Schild gleicher Höhe. */}
            <div className="flex min-h-11 items-center justify-between gap-3">
              <p className={`text-sm tracking-wider uppercase ${etikett}`}>
                {runde ? `Runde ${runde.nummer}` : "Noch keine Runde"}
              </p>
              {runde && !dreht ? (
                <p
                  role="status"
                  style={{ backgroundColor: runde.kategorie.farbe }}
                  className="rounded-lg px-4 py-1.5 font-schild text-[1.9rem] leading-none tracking-[0.5px] text-grund uppercase"
                >
                  {runde.kategorie.name}
                </p>
              ) : (
                <span className="rounded-lg bg-grund px-4 py-1.5 font-schild text-[1.9rem] leading-none text-licht/60">
                  –
                </span>
              )}
            </div>

            {/* Großer Platz: immer zwei Zeilen hoch. */}
            <div className="flex h-[8.4rem] flex-col items-center justify-center rounded-xl bg-grund px-4 py-2 text-center">
              {bingo ? (
                <h2 className="line-clamp-2 font-schild text-[3.6rem] leading-none text-balance uppercase">
                  {gewinner ? `Bingo! ${gewinner.join(", ")}` : "Bingo!"}
                </h2>
              ) : !runde ? (
                <p className={leise}>Bereit?</p>
              ) : dreht ? (
                <p className={leise}>Das Rad dreht …</p>
              ) : aufgeloest ? (
                <>
                  <p className={`text-xs tracking-widest uppercase ${etikett}`}>
                    Lösung · {runde.kategorie.name}
                  </p>
                  <h2
                    style={{ color: runde.kategorie.farbe }}
                    className={`line-clamp-2 font-schild leading-none text-balance ${loesung.length > 16 ? "text-[2.7rem]" : "text-[3.6rem]"}`}
                  >
                    {loesung}
                  </h2>
                </>
              ) : musik ? (
                <Musikspur
                  key={musik.start}
                  farbe={runde.kategorie.farbe}
                  laeuft={musik.laeuft}
                  dauerMs={musik.dauerMs}
                />
              ) : (
                <p className="text-lg">Song läuft</p>
              )}
            </div>

            {/* Online wächst der Abschnitt hier in der Auflösung (Mock A1). */}
            {aufgeloest && notizen && <NotizenListe notizen={notizen} />}

            {modus === "buzzer" && buzzer && (
              <div className="grid gap-3 rounded-xl border border-linie bg-grund p-4 text-center">
                <p className="font-mono text-2xl">
                  {String(Math.floor(buzzer.spielzeitMs / 60_000)).padStart(
                    2,
                    "0",
                  )}
                  :
                  {String(Math.floor(buzzer.spielzeitMs / 1000) % 60).padStart(
                    2,
                    "0",
                  )}
                  <span className="text-base text-licht/60"> / 00:30</span>
                </p>
                {buzzer.phase === "antwort" && (
                  <p role="status">{buzzer.antworter} buzzert und spricht.</p>
                )}
                {buzzer.phase === "strittig" && (
                  <div className="grid gap-2">
                    <p role="status">
                      Die Gruppe entscheidet: War die Antwort richtig?
                    </p>
                    {onGruppeEntscheidet && (
                      <div className="flex flex-wrap justify-center gap-2">
                        <Knopf onClick={() => onGruppeEntscheidet(true)}>
                          Richtig
                        </Knopf>
                        <Knopf
                          art="neben"
                          onClick={() => onGruppeEntscheidet(false)}
                        >
                          Falsch
                        </Knopf>
                      </div>
                    )}
                  </div>
                )}
                {buzzer.phase === "beendet" && (
                  <p role="status">
                    30 Sekunden sind vorbei. Lösung manuell anzeigen.
                  </p>
                )}
                {onlineBuzzer && buzzer.phase === "laeuft" && onBuzzer && (
                  <BuzzerKnopf onClick={onBuzzer} hinweis="oder Esc drücken" />
                )}
                {buzzer.phase === "aufgeloest" && buzzer.gewinner && (
                  <p role="status">{buzzer.gewinner} lag richtig.</p>
                )}
              </div>
            )}

            {/* Fuß: feste Mindesthöhe, damit der Abschnitt in jedem Zustand gleich groß bleibt. */}
            <div className="flex min-h-6 flex-wrap items-center gap-x-4 gap-y-1 text-sm text-licht/70">
              {/* Mit Buzzer hakt nur der Gewinner ab (ADR 0011), das steht im Satz. */}
              {aufgeloest && !bingo && !buzzer && (
                <p>Richtig? Hake ein Feld {runde!.kategorie.name} ab.</p>
              )}
              {aufgeloest && stapelLeer && !bingo && (
                <p className="font-semibold text-licht">Alle Songs gespielt</p>
              )}
            </div>
          </section>

          {/* Am Handy des Zuschauers steht der Song im Inhalt, am Tisch in der Spalte. */}
          {zuschauer && song}
          {gespielt && <Zeitleiste runden={gespielt} />}
        </div>
      </div>
    </section>
  );
}
