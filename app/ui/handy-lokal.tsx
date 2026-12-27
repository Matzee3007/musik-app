import BuzzerKnopf from "@/app/ui/buzzer-knopf";
import { AUCH_RICHTIG, kartenSatz } from "@/app/ui/eigene-karte";
import Fortschritt from "@/app/ui/fortschritt";
import Handy, { HandyFeld } from "@/app/ui/handy";
import Meldung from "@/app/ui/meldung";
import Musikspur from "@/app/ui/musikspur";
import Notizflaeche from "@/app/ui/notizflaeche";
import Spielkarte from "@/app/ui/spielkarte";
import { bingoLinie } from "@/lib/bingo";
import { BUZZER_SPIELZEIT_MS, type BuzzerStand } from "@/lib/buzzer";
import { KATEGORIEN } from "@/lib/kategorien";
import type { TischStand } from "@/lib/raum/stand";

// Buzzer am Handy: der Satz oben und was unter dem Wort „Buzzern“ steht.
function buzzerText(
  buzzer: BuzzerStand,
  ich: string,
  ohneMikrofon: boolean,
): [satz: string, hinweis: string] {
  switch (buzzer.phase) {
    case "rad":
      return ["", "Gleich geht es los"];
    case "laeuft":
      return [
        "Hör zu. Wer zuerst buzzert, antwortet.",
        "Antwort ins Mikrofon sagen",
      ];
    case "antwort":
      if (buzzer.antworter !== ich)
        return [
          `Hör zu, was ${buzzer.antworter} sagt.`,
          `${buzzer.antworter} ist dran`,
        ];
      return ohneMikrofon
        ? ["Du bist dran.", "Buzzer geschlossen"]
        : ["Du bist dran. Sag deine Antwort.", "Mikrofon wird geöffnet …"];
    case "strittig":
      return ["Die Gruppe entscheidet über die Antwort.", "Buzzer geschlossen"];
    default:
      return [
        "Song beendet. Der DJ kann die Lösung zeigen.",
        "Buzzer geschlossen",
      ];
  }
}

// Das Spiel am Handy, wenn der Tisch im selben Raum steht: Kategorie, eigene Karte und Notiz oder Buzzer. Auch die
// Ansicht vor dem ersten Spiel, dann ohne Stand.
export default function HandyLokal({
  code,
  name,
  stand,
  karte,
  meldung,
  ohneMikrofon,
  buzzerAus,
  antwort,
  ton,
  notiz,
  onNotiz,
  onNotizenAnAus,
  onBuzzer,
}: {
  code: string;
  name: string;
  stand: TischStand | null;
  // null: Das Spiel hat noch nicht begonnen.
  karte: Parameters<typeof Spielkarte>[0] | null;
  meldung: string | null;
  // Der Browser gibt das Mikrofon nicht frei.
  ohneMikrofon: boolean;
  // Schon gebuzzert, der Tisch hat noch nicht geantwortet.
  buzzerAus: boolean;
  // Der Knopf „Antwort beenden“, solange das Mikrofon offen ist.
  antwort: React.ReactNode;
  // Im Online-Raum zwischen zwei Spielen: der Regler für den Ton vom DJ.
  ton?: React.ReactNode;
  // null: Notizen sind ausgeschaltet.
  notiz: string | null;
  onNotiz: (text: string) => void;
  onNotizenAnAus: () => void;
  onBuzzer: () => void;
}) {
  if (!stand || !karte) {
    return (
      <Handy name={name} code={code}>
        <HandyFeld titel="Warte auf das Spiel" art="aus">
          Du bist im Raum {code} als {name}. Deine Karte kommt, sobald das Spiel
          beginnt.
        </HandyFeld>
        {meldung && <Meldung>{meldung}</Meldung>}
        <div className="karte leerkarte" aria-hidden>
          {Array.from({ length: 25 }, (_, i) => (
            <div key={i} className="zelle" />
          ))}
        </div>
        {ton && <div className="handyton">{ton}</div>}
      </Handy>
    );
  }

  const { runde } = stand;
  const buzzer = stand.buzzer;
  const eigenes = bingoLinie(karte.karte) !== null;
  const bingo = eigenes || stand.bingo.length > 0;
  // Die Kategorie kommt erst, wenn das Rad am Tisch steht.
  const kategorie =
    runde && !stand.dreht && buzzer?.phase !== "rad"
      ? KATEGORIEN.find((k) => k.id === runde.kategorie)!
      : null;
  const buzzerOffen = !bingo && buzzer && runde && !runde.aufgeloest;
  const [satz, hinweis] = buzzerOffen
    ? buzzerText(buzzer, name, ohneMikrofon)
    : ["", ""];
  const mitNotizen = !bingo && !buzzer;

  const feld = bingo ? (
    <HandyFeld
      titel="Bingo!"
      name={eigenes ? "Bingo!" : `Bingo! ${stand.bingo.join(", ")}`}
      art="sieg"
    >
      {eigenes
        ? "Fünf in einer Reihe."
        : `${new Intl.ListFormat("de").format(stand.bingo)} ${stand.bingo.length > 1 ? "haben" : "hat"} fünf in einer Reihe.`}{" "}
      {karte.karte.some((_, i) => karte.frei(i))
        ? AUCH_RICHTIG
        : "Der DJ startet das nächste Spiel."}
    </HandyFeld>
  ) : !runde ? (
    <HandyFeld titel="Gleich geht es los" art="aus">
      Das ist deine Karte. Am Tisch dreht sich gleich das Rad.
    </HandyFeld>
  ) : !kategorie ? (
    <HandyFeld titel="Das Rad dreht sich" art="aus">
      Schau auf den Tisch.
    </HandyFeld>
  ) : (
    <HandyFeld titel={kategorie.name}>
      {runde.aufgeloest
        ? kartenSatz({
            abgehakt: karte.zuletzt !== null,
            buzzer,
            ich: name,
          })
        : satz || "Hör zu und rate."}
    </HandyFeld>
  );

  return (
    <Handy
      name={name}
      code={code}
      licht={bingo ? "bingo" : (kategorie?.id ?? "neutral")}
      farbe={kategorie?.farbe}
      grosseKarte={!mitNotizen || notiz === null}
    >
      {feld}
      {meldung && <Meldung>{meldung}</Meldung>}
      <Spielkarte {...karte} />
      {buzzerOffen && (
        <>
          <div className="zeit">
            {buzzer.phase === "rad" ? (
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
            )}
          </div>
          {antwort ?? (
            <BuzzerKnopf
              hinweis={hinweis}
              disabled={buzzer.phase !== "laeuft" || buzzerAus}
              onClick={onBuzzer}
            />
          )}
        </>
      )}
      {mitNotizen && (
        <Notizflaeche text={notiz} onText={onNotiz} onAnAus={onNotizenAnAus} />
      )}
    </Handy>
  );
}
