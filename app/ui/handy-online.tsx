import EigeneKarte from "@/app/ui/eigene-karte";
import Fortschritt from "@/app/ui/fortschritt";
import Fuss, { HauptAktion } from "@/app/ui/fuss";
import Meldung from "@/app/ui/meldung";
import Musikspur from "@/app/ui/musikspur";
import { Menue } from "@/app/ui/raum-menue";
import { Dahinter, type SpielerZeile } from "@/app/ui/spielstand";
import Studio from "@/app/ui/studio";
import Tafel, { useTafel } from "@/app/ui/tafel";
import type { TonEmpfangStand } from "@/app/ui/ton-empfang";
import { BUZZER_SPIELZEIT_MS, type BuzzerStand } from "@/lib/buzzer";
import type { Notiz } from "@/lib/raum/notizen";
import type { Runde } from "@/lib/spiel";

// Das Spiel eines Online-Spielers (ADR 0008): dieselbe Tafel wie beim DJ, daneben die eigene Karte. Drehen und Auflösen
// macht der DJ.
export default function HandyOnline({
  code,
  name,
  dj,
  runde,
  buzzer,
  gewinner,
  spieler,
  notizen,
  karte,
  meldung,
  buzzerAus,
  antwort,
  ton,
  onBuzzer,
  onVerlassen,
}: {
  code: string;
  name: string;
  // Name des DJs, sobald er bekannt ist.
  dj?: string;
  runde: Runde | null;
  buzzer: BuzzerStand | null;
  gewinner: readonly string[];
  // Alle im Raum, auch der DJ und man selbst.
  spieler: readonly SpielerZeile[];
  // Nur im klassischen Bingo.
  notizen?: readonly Notiz[];
  karte: Parameters<typeof EigeneKarte>[0];
  meldung: string | null;
  // Schon gebuzzert, der DJ hat noch nicht geantwortet.
  buzzerAus: boolean;
  // Der Knopf „Antwort beenden“, solange das Mikrofon offen ist.
  antwort: React.ReactNode;
  ton: TonEmpfangStand;
  onBuzzer: () => void;
  onVerlassen: () => void;
}) {
  const bingo = gewinner.length > 0;
  const tafel = useTafel(runde, buzzer, bingo);
  const { dreht, phase } = tafel;
  const buzzerOffen = !bingo && buzzer?.phase === "laeuft";

  const warten = bingo
    ? "Der DJ startet das nächste Spiel."
    : !runde
      ? "Gleich dreht der DJ das Rad."
      : dreht
        ? "Das Rad dreht sich."
        : runde.aufgeloest
          ? "Gleich startet der DJ die nächste Runde."
          : buzzer?.phase === "antwort"
            ? buzzer.antworter === name
              ? "Du bist dran."
              : `${buzzer.antworter} ist dran.`
            : buzzer?.phase === "strittig"
              ? "Die Gruppe entscheidet über die Antwort."
              : "Der DJ zeigt gleich die Lösung.";

  const aktion = buzzerOffen ? (
    <HauptAktion disabled={buzzerAus} onClick={onBuzzer}>
      Buzzern <small>oder Esc drücken</small>
    </HauptAktion>
  ) : antwort ? (
    antwort
  ) : ton.knopf ? (
    ton.knopf.haupt
  ) : (
    <p className="stand-text" aria-live="polite">
      {warten}
    </p>
  );

  return (
    <Studio licht={tafel.licht}>
      <div
        className="seite spiel on"
        data-s={phase}
        style={
          runde && !dreht
            ? ({ "--k": runde.kategorie.farbe } as React.CSSProperties)
            : undefined
        }
      >
        <header className="kopf raster">
          <div className="marke d">Musik-Bingo</div>
          <div className="runde">
            {runde ? `Runde ${runde.nummer}` : "Neues Spiel"}
            {/* Ohne eigenen Namen heißt er „DJ“, „DJ ist DJ“ sagt nichts. */}
            {dj && dj !== "DJ" && <span className="rolle">{dj} ist DJ</span>}
          </div>
          <Menue code={code}>
            {(waehlen) => (
              <button
                type="button"
                className="klein"
                onClick={waehlen(onVerlassen)}
              >
                Raum verlassen
              </button>
            )}
          </Menue>
        </header>
        <main className="raster">
          <Tafel
            tafel={tafel}
            runde={runde}
            buzzer={buzzer}
            online
            ich={name}
            gewinner={bingo ? gewinner : null}
            spieler={spieler}
            notizen={notizen}
          />
          <EigeneKarte {...karte} />
        </main>
        <footer className="fuss raster">
          <Fuss
            links={
              <>
                {meldung ? (
                  <Meldung>{meldung}</Meldung>
                ) : bingo ? (
                  <Dahinter spieler={spieler} gewinner={gewinner} ich={name} />
                ) : (
                  buzzer &&
                  runde &&
                  !runde.aufgeloest &&
                  (buzzer.phase === "rad" ? (
                    <Fortschritt
                      text="Song startet gleich"
                      wert=""
                      stand={{ fertig: 0, gesamt: 1 }}
                    />
                  ) : (
                    <Musikspur
                      laeuft={buzzer.phase === "laeuft"}
                      dauerMs={BUZZER_SPIELZEIT_MS}
                      vergangenMs={buzzer.spielzeitMs}
                    />
                  ))
                )}
                {!bingo && ton.regler}
                {/* Neben „Buzzern“ gibt es keine zweite Hauptaktion. */}
                {buzzerOffen && ton.knopf?.neben}
              </>
            }
            aktion={aktion}
          />
        </footer>
      </div>
    </Studio>
  );
}
