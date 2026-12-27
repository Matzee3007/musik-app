"use client";

import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import BuzzerKnopf from "@/app/ui/buzzer-knopf";
import BuzzerTonEmpfang from "@/app/ui/buzzer-ton-empfang";
import BuzzerTonSenden from "@/app/ui/buzzer-ton-senden";
import KarteAnsicht from "@/app/ui/karte-ansicht";
import { useNotizenDerRunde } from "@/app/ui/notizen-der-runde";
import Notizflaeche from "@/app/ui/notizflaeche";
import Tisch from "@/app/ui/tisch";
import TonEmpfang from "@/app/ui/ton-empfang";
import { bingoLinie } from "@/lib/bingo";
import type { BuzzerStand } from "@/lib/buzzer";
import { KATEGORIEN } from "@/lib/kategorien";
import {
  abhaken,
  darfZuruecknehmen,
  feldFrei,
  karteFuer,
  spielerStand,
  zuruecknehmen,
  type HandyKarte,
} from "@/lib/raum/handy-karte";
import type { RaumKanal } from "@/lib/raum/kanal";
import {
  handyKarteLaden,
  handyKarteSpeichern,
  notizenAn,
  notizenSpeichern,
  tabSchluessel,
} from "@/lib/raum/speicher";
import { tischDa, type Anwesend } from "@/lib/raum/spieler";
import {
  rundeAusStand,
  type SpielerStand,
  type TischStand,
} from "@/lib/raum/stand";
import type { Zufall } from "@/lib/zufall";

// Wer nach der Auflösung abhaken darf. Mit Buzzer nur der Gewinner (ADR 0011).
function abhakSatz(buzzer: BuzzerStand | undefined, name: string): string {
  if (!buzzer) return "Lagst du richtig? Tippe ein farbiges Feld.";
  if (buzzer.gewinner === null) return "Niemand lag richtig.";
  return buzzer.gewinner === name
    ? "Du lagst richtig! Tippe ein farbiges Feld."
    : `${buzzer.gewinner} lag richtig und hakt ein Feld ab.`;
}

// Das Spiel am Handy: Karte zum Spiel des Tischs, abhaken nach der Auflösung, den eigenen Stand melden. Im
// Online-Modus (ADR 0008) steht daneben der Tisch des DJs ohne Knöpfe.
export default function HandySpiel({
  code,
  name,
  kanal,
  anwesende,
  zufall = Math.random,
}: {
  code: string;
  name: string;
  kanal: RaumKanal;
  anwesende: Anwesend[];
  zufall?: Zufall;
}) {
  // Stand des Tischs aus seiner letzten Nachricht (ADR 0006).
  const [stand, setStand] = useState<TischStand | null>(null);
  // Erst nach dem Beitritt gerendert, also nur im Browser: localStorage ist da.
  const [handy, setHandy] = useState<HandyKarte | null>(handyKarteLaden);
  const [fehler, setFehler] = useState<string | null>(null);
  const [notizen, setNotizen] = useState(notizenAn);
  const [antwortStream, setAntwortStream] = useState<MediaStream | null>(null);
  const [mikrofonFehler, setMikrofonFehler] = useState<string | null>(null);
  const [buzzerAusstehend, setBuzzerAusstehend] = useState(false);
  const standRef = useRef<TischStand | null>(null);
  const [eigenerTab] = useState<string | null>(() =>
    typeof window === "undefined" ? null : tabSchluessel(),
  );
  const antwortEmpfaenger = useMemo(
    () =>
      eigenerTab
        ? anwesende.map((a) => a.schluessel).filter((key) => key !== eigenerTab)
        : [],
    [anwesende, eigenerTab],
  );

  // Neues Spiel oder Beitritt mitten im Spiel: gleich beim Rendern die passende Karte, ohne Effekt.
  if (stand && handy?.spiel !== stand.spiel) {
    setHandy(karteFuer(handy, stand.spiel, zufall));
  }
  const karte = stand && handy?.spiel === stand.spiel ? handy : null;

  // Der Text der Notizfläche gehört zur Runde: Eine neue Runde oder ein neues Spiel beginnt leer.
  const notizRunde = `${stand?.spiel}-${stand?.runde?.nummer}`;
  const [notiz, setNotiz] = useState({ runde: notizRunde, text: "" });
  const notizText = notiz.runde === notizRunde ? notiz.text : "";
  // Notizen in der Auflösung nur online und nicht im Buzzer-Modus (Plan 2026-12-25-notizen-in-der-aufloesung). Wer
  // „Notizen aus“ gewählt hat, schickt nichts, sieht aber die Notizen der anderen.
  const notizenTeilen = stand?.online === true && stand.buzzer === undefined;
  const { notizen: notizenDerRunde, fehler: notizFehler } = useNotizenDerRunde({
    kanal,
    name,
    spiel: stand?.spiel ?? "",
    runde: stand?.runde ?? null,
    text: notizen ? notizText : "",
    an: notizenTeilen,
  });
  const notiertIn =
    notizenTeilen &&
    notizen &&
    stand.runde &&
    !stand.runde.aufgeloest &&
    notizText.trim() !== ""
      ? stand.runde.nummer
      : undefined;

  function buzzerKlick() {
    if (!stand?.runde || stand.buzzer?.phase !== "laeuft" || buzzerAusstehend)
      return;
    setBuzzerAusstehend(true);
    setMikrofonFehler(null);
    antwortStream?.getTracks().forEach((spur) => spur.stop());
    setAntwortStream(null);
    kanal
      .senden({ art: "buzzer", spieler: name, runde: stand.runde.nummer })
      .catch((e: Error) => {
        setBuzzerAusstehend(false);
        setFehler(e.message);
        setAntwortStream((strom) => {
          strom?.getTracks().forEach((spur) => spur.stop());
          return null;
        });
      });
    try {
      navigator.mediaDevices
        .getUserMedia({ audio: true })
        .then(setAntwortStream)
        .catch(() =>
          setMikrofonFehler(
            "Mikrofon nicht verfügbar. Der DJ kann die Lösung zeigen.",
          ),
        );
    } catch {
      setMikrofonFehler(
        "Mikrofon nicht verfügbar. Der DJ kann die Lösung zeigen.",
      );
    }
  }

  const buzzerTaste = useEffectEvent(buzzerKlick);
  useEffect(() => {
    if (stand?.online !== true || stand.buzzer?.phase !== "laeuft") return;
    function tastatur(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      buzzerTaste();
    }
    window.addEventListener("keydown", tastatur);
    return () => window.removeEventListener("keydown", tastatur);
  }, [stand?.online, stand?.buzzer?.phase]);

  useEffect(() => {
    if (!antwortStream) return;
    if (stand?.buzzer?.phase === "laeuft") {
      const zeitgeber = window.setTimeout(() => {
        setAntwortStream((strom) => {
          if (strom !== antwortStream) return strom;
          strom.getTracks().forEach((spur) => spur.stop());
          return null;
        });
      }, 5_000);
      return () => window.clearTimeout(zeitgeber);
    }
    if (stand?.buzzer?.phase === "antwort" && stand.buzzer.antworter === name)
      return () => antwortStream.getTracks().forEach((spur) => spur.stop());
    antwortStream.getTracks().forEach((spur) => spur.stop());
  }, [antwortStream, stand?.buzzer?.phase, stand?.buzzer?.antworter, name]);

  useEffect(() => {
    if (handy) handyKarteSpeichern(handy);
  }, [handy]);

  // Beim Erscheinen und nach jedem Wiederbeitritt nach dem Stand fragen: Broadcast speichert nichts.
  useEffect(() => {
    function fragen() {
      kanal
        .senden({ art: "anfrage" })
        .catch((e: Error) => setFehler(e.message));
    }
    const nachrichtAb = kanal.beiNachricht((nachricht) => {
      if (nachricht.art === "tisch") {
        if (
          nachricht.stand?.buzzer?.phase === "laeuft" &&
          nachricht.stand.runde &&
          standRef.current?.buzzer?.phase !== "laeuft"
        )
          setBuzzerAusstehend(false);
        standRef.current = nachricht.stand;
        setStand(nachricht.stand);
      }
    });
    const verbundenAb = kanal.beiVerbunden(fragen);
    fragen();
    return () => {
      nachrichtAb();
      verbundenAb();
    };
  }, [kanal]);

  // Der Tisch zählt mit: einmal, sobald die Karte da ist, danach bei jeder Änderung und auf Anfrage.
  const eigenerSpielerstand = karte && spielerStand(karte);
  const meldeSpiel = eigenerSpielerstand?.spiel;
  const meldeZahl = eigenerSpielerstand?.abgehakt ?? 0;
  const meldeBingo = eigenerSpielerstand?.bingo ?? false;
  const meldeKarte = eigenerSpielerstand?.karte;
  useEffect(() => {
    if (meldeSpiel === undefined) return;
    const meinStand: SpielerStand = {
      spiel: meldeSpiel,
      abgehakt: meldeZahl,
      bingo: meldeBingo,
      karte: meldeKarte,
      ...(notiertIn !== undefined && { notiert: notiertIn }),
    };
    function melden() {
      kanal
        .senden({ art: "spieler", name, stand: meinStand })
        .then(() => setFehler(null))
        .catch((e: Error) => setFehler(e.message));
    }
    melden();
    return kanal.beiNachricht((nachricht) => {
      if (nachricht.art === "anfrage") melden();
    });
  }, [kanal, name, meldeSpiel, meldeZahl, meldeBingo, meldeKarte, notiertIn]);

  const linie = karte && bingoLinie(karte.karte);
  const online = stand?.online === true;
  // Einmal online, bleibt der Ton, auch zwischen zwei Spielen (Stand null), sonst bräche er jedes Mal ab.
  const [tonAn, setTonAn] = useState(false);
  if (online && !tonAn) setTonAn(true);

  function feldKlick(index: number) {
    if (!stand || !karte) return;
    if (!karte.karte[index].abgehakt) {
      setHandy(abhaken(karte, stand, index, name));
    } else if (
      darfZuruecknehmen(karte, stand) &&
      window.confirm("Abhaken zurücknehmen?")
    ) {
      setHandy(zuruecknehmen(karte, stand, index));
    }
  }

  return (
    <div className="flex w-full flex-col items-center gap-4">
      <p className="text-sm text-licht/70">
        Du bist im Raum {code} als {name}.
      </p>
      {/* Was jetzt? (Plan 2026-12-22-redesign-aktionsspalte, Screen „Karte“): kompakt, damit Karte und Notizen
          ohne Scrollen passen. */}
      {karte && stand?.runde && (
        <section
          aria-label="Was jetzt?"
          className="w-full max-w-lg rounded-xl border border-linie bg-flaeche px-4 py-3 text-left"
        >
          {(() => {
            const kategorie = KATEGORIEN.find(
              (k) => k.id === stand.runde!.kategorie,
            )!;
            const zeichen = (
              <i
                aria-hidden
                className="mr-1.5 inline-block size-3.5 rounded-[3px] align-[-1px]"
                style={{ backgroundColor: kategorie.farbe }}
              />
            );
            return stand.runde.aufgeloest ? (
              <>
                <p className="font-schild text-[26px] leading-tight tracking-[0.5px] uppercase">
                  {zeichen}
                  {kategorie.name} ist dran
                </p>
                <p>{abhakSatz(stand.buzzer, name)}</p>
              </>
            ) : (
              <p className="text-lg">
                {zeichen}Hör zu und rate: {kategorie.name}
              </p>
            );
          })()}
        </section>
      )}
      {fehler && (
        <p role="alert" className="text-signal">
          {fehler}
        </p>
      )}
      {!tischDa(anwesende) ? (
        <p className="text-signal">
          {online
            ? "Der DJ ist gerade nicht verbunden."
            : "Der Tisch ist gerade nicht verbunden."}
        </p>
      ) : (
        !karte && <p>Warte auf das Spiel …</p>
      )}
      {tonAn && <TonEmpfang kanal={kanal} />}
      {stand?.buzzer && (
        <section
          aria-label="Buzzer"
          className="grid w-full max-w-sm justify-items-center gap-3 rounded-2xl bg-flaeche p-4"
        >
          <p className="font-schild text-2xl text-akzent">
            {KATEGORIEN.find((k) => k.id === stand.runde?.kategorie)?.name}
          </p>
          <p className="font-schild text-3xl text-akzent">
            {String(Math.floor(stand.buzzer.spielzeitMs / 60_000)).padStart(
              2,
              "0",
            )}
            :
            {String(Math.floor(stand.buzzer.spielzeitMs / 1000) % 60).padStart(
              2,
              "0",
            )}{" "}
            <span className="text-base text-licht/60">/ 00:30</span>
          </p>
          <BuzzerKnopf
            onClick={buzzerKlick}
            disabled={stand.buzzer.phase !== "laeuft" || buzzerAusstehend}
            hinweis={
              stand.buzzer.phase === "laeuft"
                ? "Antwort ins Mikrofon sagen"
                : stand.buzzer.phase === "antwort"
                  ? `${stand.buzzer.antworter} ist dran`
                  : stand.buzzer.phase === "rad"
                    ? "Das Rad dreht …"
                    : "Buzzer geschlossen"
            }
          />
          {stand.online && stand.buzzer.phase === "laeuft" && (
            <p className="text-sm text-licht/60">oder Esc drücken</p>
          )}
          {stand.buzzer.phase === "antwort" &&
            stand.buzzer.antworter === name &&
            !antwortStream && <p role="status">Mikrofon wird geöffnet …</p>}
          {mikrofonFehler && (
            <p role="alert" className="text-signal">
              {mikrofonFehler}
            </p>
          )}
          {stand.buzzer.phase === "strittig" && (
            <p role="status">Die Gruppe entscheidet über die Antwort.</p>
          )}
          {stand.buzzer.phase === "beendet" && (
            <p role="status">Song beendet · der DJ kann die Lösung zeigen.</p>
          )}
          {stand.buzzer.phase === "aufgeloest" &&
            (stand.buzzer.gewinner === name ? (
              <p role="status">Richtig! Du darfst ein Feld abhaken.</p>
            ) : (
              <p role="status">Runde aufgelöst.</p>
            ))}
        </section>
      )}
      {stand?.buzzer?.phase === "antwort" &&
        stand.buzzer.antworter === name &&
        antwortStream &&
        eigenerTab && (
          <BuzzerTonSenden
            key={`${stand.runde?.nummer}-${name}`}
            kanal={kanal}
            ich={eigenerTab}
            spieler={name}
            strom={antwortStream}
            empfaenger={antwortEmpfaenger}
          />
        )}
      {stand?.buzzer?.phase === "antwort" &&
        stand.buzzer.antworter &&
        stand.buzzer.antworter !== name &&
        eigenerTab && (
          <BuzzerTonEmpfang
            key={`${stand.runde?.nummer}-${stand.buzzer.antworter}`}
            kanal={kanal}
            ich={eigenerTab}
            antworter={stand.buzzer.antworter}
          />
        )}
      {linie ? (
        <h2 className="font-schild text-5xl text-akzent">Bingo!</h2>
      ) : (
        // Online nennt der Tisch daneben die Gewinner.
        !online &&
        stand &&
        stand.bingo.length > 0 && (
          <h2 className="font-schild text-2xl text-akzent">
            Bingo! {stand.bingo.join(", ")}
          </h2>
        )
      )}
      {stand &&
        karte &&
        (online ? (
          <div className="grid w-full max-w-5xl gap-8 md:grid-cols-2">
            <Tisch
              zuschauer
              runde={rundeAusStand(stand)}
              buzzer={stand.buzzer}
              stapelLeer={false}
              bingo={stand.bingo.length > 0}
              gewinner={stand.bingo}
              onRadDrehen={() => {}}
              onLoesungAnzeigen={() => {}}
              onVonVorn={() => {}}
              onNeuesSpiel={() => {}}
              notizen={notizenTeilen ? notizenDerRunde : undefined}
            />
            <div className="flex flex-col items-center gap-4">
              {kartenteil(stand, karte)}
            </div>
          </div>
        ) : (
          kartenteil(stand, karte)
        ))}
    </div>
  );

  function kartenteil(stand: TischStand, karte: HandyKarte) {
    return (
      <>
        {/* Ohne Notizfläche wird die Karte größer. */}
        <div className={`w-full ${notizen ? "max-w-sm" : "max-w-lg"}`}>
          <KarteAnsicht
            karte={karte.karte}
            onFeldKlick={feldKlick}
            ausgegraut={(i) =>
              !karte.karte[i].abgehakt && !feldFrei(karte, stand, i, name)
            }
            hervorgehoben={linie ?? undefined}
            felder={notizen ? "hoch" : "hoeher"}
          />
          <ul
            aria-label="Kategorien"
            className="mt-2 flex flex-wrap justify-center gap-x-3 gap-y-1 text-[13px] text-licht/75"
          >
            {KATEGORIEN.map((k) => (
              <li key={k.id} className="flex items-center gap-1.5">
                <i
                  aria-hidden
                  className="inline-block size-2.5 rounded-[2px]"
                  style={{ backgroundColor: k.farbe }}
                />
                {k.name}
              </li>
            ))}
          </ul>
        </div>
        {notizen && (
          <div className="w-full max-w-sm">
            <Notizflaeche
              text={notizText}
              onText={(text) => setNotiz({ runde: notizRunde, text })}
              gesperrt={notizenTeilen && stand.runde?.aufgeloest === true}
              fehler={notizFehler}
            />
          </div>
        )}
        <button
          className="text-akzent underline outline-fokus focus-visible:outline-3 focus-visible:outline-offset-2"
          onClick={() => {
            notizenSpeichern(!notizen);
            setNotizen(!notizen);
          }}
        >
          {notizen ? "Notizen aus" : "Notizen an"}
        </button>
      </>
    );
  }
}
