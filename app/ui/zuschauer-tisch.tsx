import { useState } from "react";
import NotizenListe from "@/app/ui/notizen-liste";
import RadAnsicht from "@/app/ui/rad-ansicht";
import type { BuzzerStand } from "@/lib/buzzer";
import { KATEGORIEN } from "@/lib/kategorien";
import type { Notiz } from "@/lib/raum/notizen";
import type { Runde } from "@/lib/spiel";

const jahrzehnt = KATEGORIEN.find((k) => k.id === "jahrzehnt")!;

// Der Tisch eines Online-Spielers, gesteuert vom DJ. Noch die alte Gestaltung, Aufgabe 8 des Plans ersetzt ihn.
export default function ZuschauerTisch({
  runde,
  buzzer,
  gewinner,
  notizen,
}: {
  runde: Runde | null;
  buzzer: BuzzerStand | null;
  // Die Spieler mit Bingo, leer: noch keins.
  gewinner: readonly string[];
  // Online im Modus normal: die Notizen aller, sichtbar ab der Auflösung (Plan 2026-12-25-notizen-in-der-aufloesung).
  notizen?: readonly Notiz[];
}) {
  // Kategorie und Knöpfe erst zeigen, wenn das Rad steht.
  const [dreht, setDreht] = useState(false);
  // Eine neue Runde dreht das Rad, auch ohne Klick (Zuschauer). Beim ersten Rendern nicht: Wer mitten in einer Runde
  // beitritt, sieht ihre Kategorie gleich.
  const nummer = runde?.nummer ?? null;
  const [gesehen, setGesehen] = useState(nummer);
  if (nummer !== gesehen) {
    setGesehen(nummer);
    if (nummer !== null) setDreht(true);
  }

  const etikett = "text-licht/60";
  const bingo = gewinner.length > 0;
  const aufgeloest = runde?.aufgeloest ?? false;
  const loesung = runde ? runde.kategorie.loesung(runde.song) : "";
  const leise = "font-schild text-[2.4rem] text-licht/60";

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
    </div>
  );

  return (
    <section aria-label="Tisch" className="@container grid w-full gap-6">
      {/* Breit: Rad links, rechts Runde und Zeitleiste. Das Rad bleibt immer eingehängt: Ein neu eingehängtes Rad hat
          keinen alten Winkel, der Browser spielt dann keinen Übergang ab, und "Rad steht" (transitionend) käme nie. */}
      <div className="grid items-start justify-items-center gap-8 @3xl:grid-cols-[minmax(0,420px)_minmax(0,1fr)] @3xl:justify-items-stretch @3xl:gap-10">
        <div className="w-80 max-w-full shrink-0 @3xl:w-full">
          <RadAnsicht
            runde={runde}
            onStillstand={() => {
              setDreht(false);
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
                  Bingo! {gewinner.join(", ")}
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
              ) : (
                <p className="text-lg">Song läuft</p>
              )}
            </div>

            {/* Online wächst der Abschnitt hier in der Auflösung (Mock A1). */}
            {aufgeloest && notizen && <NotizenListe notizen={notizen} />}

            {buzzer && (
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
                  <p role="status">
                    Die Gruppe entscheidet: War die Antwort richtig?
                  </p>
                )}
                {buzzer.phase === "beendet" && (
                  <p role="status">
                    30 Sekunden sind vorbei. Lösung manuell anzeigen.
                  </p>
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
            </div>
          </section>

          {song}
        </div>
      </div>
    </section>
  );
}
