"use client";

import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import BuzzerTonEmpfang from "@/app/ui/buzzer-ton-empfang";
import BuzzerTonSenden from "@/app/ui/buzzer-ton-senden";
import { AUCH_RICHTIG, kartenSatz } from "@/app/ui/eigene-karte";
import HandyLokal from "@/app/ui/handy-lokal";
import HandyOnline from "@/app/ui/handy-online";
import { useNotizenDerRunde } from "@/app/ui/notizen-der-runde";
import type { SpielerZeile } from "@/app/ui/spielstand";
import TonEmpfang, { type TonEmpfangStand } from "@/app/ui/ton-empfang";
import { useStandMelden } from "@/app/ui/use-stand-melden";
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
import { spielerleiste, tischDa, type Anwesend } from "@/lib/raum/spieler";
import {
  rundeAusStand,
  type SpielerStaende,
  type SpielerStand,
  type TischStand,
} from "@/lib/raum/stand";
import type { Zufall } from "@/lib/zufall";

const OHNE_MIKROFON = "Mikrofon nicht verfügbar. Die Gruppe entscheidet.";

// Das Spiel eines Spielers: Karte zum Spiel des Tischs, abhaken nach der Auflösung, den eigenen Stand melden. Lokal
// zeigt das Handy die Karte, im Online-Modus (ADR 0008) steht daneben die Tafel des DJs.
export default function HandySpiel({
  code,
  name,
  kanal,
  anwesende,
  onVerlassen,
  zufall = Math.random,
}: {
  code: string;
  name: string;
  kanal: RaumKanal;
  anwesende: Anwesend[];
  // Nur online, dort steht es im Menü.
  onVerlassen: () => void;
  zufall?: Zufall;
}) {
  // Stand des Tischs aus seiner letzten Nachricht (ADR 0006).
  const [stand, setStand] = useState<TischStand | null>(null);
  // Erst nach dem Beitritt gerendert, also nur im Browser: localStorage ist da.
  const [handy, setHandy] = useState<HandyKarte | null>(handyKarteLaden);
  const [fehler, setFehler] = useState<string | null>(null);
  const [notizen, setNotizen] = useState(notizenAn);
  const [antwortStream, setAntwortStream] = useState<MediaStream | null>(null);
  const [ohneMikrofon, setOhneMikrofon] = useState(false);
  const [buzzerAusstehend, setBuzzerAusstehend] = useState(false);
  // Online sieht jeder den Spielstand aller.
  const [staende, setStaende] = useState<SpielerStaende>({});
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
  // Notizen in der Auflösung nur online und nicht im Buzzer-Modus (Plan 2026-12-25-notizen-in-der-aufloesung).
  const notizenTeilen = stand?.online === true && stand.buzzer === undefined;
  const { notizen: notizenDerRunde, fehler: notizFehler } = useNotizenDerRunde({
    kanal,
    name,
    spiel: stand?.spiel ?? "",
    runde: stand?.runde ?? null,
    text: notizText,
    an: notizenTeilen,
  });
  const notiertIn =
    notizenTeilen &&
    stand.runde &&
    !stand.runde.aufgeloest &&
    notizText.trim() !== ""
      ? stand.runde.nummer
      : undefined;

  function buzzerKlick() {
    if (!stand?.runde || stand.buzzer?.phase !== "laeuft" || buzzerAusstehend)
      return;
    setBuzzerAusstehend(true);
    setOhneMikrofon(false);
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
        .catch(() => setOhneMikrofon(true));
    } catch {
      setOhneMikrofon(true);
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
      if (nachricht.art === "spieler")
        setStaende((alt) => ({ ...alt, [nachricht.name]: nachricht.stand }));
    });
    const verbundenAb = kanal.beiVerbunden(fragen);
    fragen();
    return () => {
      nachrichtAb();
      verbundenAb();
    };
  }, [kanal]);

  const eigenerStand: SpielerStand | null = karte && {
    ...spielerStand(karte),
    ...(notiertIn !== undefined && { notiert: notiertIn }),
  };
  useStandMelden({ kanal, name, stand: eigenerStand, onErgebnis: setFehler });

  const online = stand?.online === true;
  // Einmal online, bleibt der Ton, auch zwischen zwei Spielen (Stand null), sonst bräche er jedes Mal ab.
  const [tonAn, setTonAn] = useState(false);
  if (online && !tonAn) setTonAn(true);

  // Der DJ behält seinen Namen, auch wenn seine Verbindung kurz weg ist.
  const verbunden = tischDa(anwesende);
  const djJetzt = anwesende.find((a) => a.rolle === "tisch")?.name;
  const [dj, setDj] = useState(djJetzt);
  if (djJetzt !== undefined && djJetzt !== dj) setDj(djJetzt);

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

  const binDran =
    stand?.buzzer?.antworter === name &&
    (stand.buzzer.phase === "antwort" || stand.buzzer.phase === "strittig");
  const meldung =
    binDran && ohneMikrofon
      ? OHNE_MIKROFON
      : !verbunden
        ? `Der ${online ? "DJ" : "Tisch"} ist gerade nicht verbunden.`
        : fehler;

  const spielkarte = stand &&
    karte && {
      karte: karte.karte,
      frei: (index: number) => feldFrei(karte, stand, index, name),
      zuletzt:
        karte.abgehakt && karte.abgehakt.runde === stand.runde?.nummer
          ? karte.abgehakt.feld
          : null,
      onFeldKlick: feldKlick,
    };

  // Das offene Mikrofon mit dem Knopf „Antwort beenden“.
  const antwort = stand?.buzzer?.phase === "antwort" &&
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
        art={online ? "haupt" : "handy"}
      />
    );

  function ansicht(ton?: TonEmpfangStand) {
    if (online && stand && spielkarte && ton) {
      return (
        <HandyOnline
          code={code}
          name={name}
          dj={dj}
          runde={rundeAusStand(stand)}
          buzzer={stand.buzzer ?? null}
          gewinner={stand.bingo}
          spieler={mitspieler(stand)}
          notizen={notizenTeilen ? notizenDerRunde : undefined}
          karte={{
            ...spielkarte,
            spielstand: { spieler: mitspieler(stand), ich: name },
            satz:
              stand.runde?.aufgeloest &&
              stand.bingo.length === 0 &&
              !eigenerStand?.bingo
                ? kartenSatz({
                    abgehakt: spielkarte.zuletzt !== null,
                    buzzer: stand.buzzer,
                    ich: name,
                  })
                : spielkarte.karte.some((_, i) => spielkarte.frei(i))
                  ? AUCH_RICHTIG
                  : "Deine Karte",
            notiz: notizenTeilen
              ? {
                  text: notizText,
                  gesperrt: stand.runde?.aufgeloest === true,
                  fehler: notizFehler,
                  onText: (text) => setNotiz({ runde: notizRunde, text }),
                }
              : undefined,
          }}
          meldung={meldung}
          buzzerAus={buzzerAusstehend}
          antwort={antwort}
          ton={ton}
          onBuzzer={buzzerKlick}
          onVerlassen={onVerlassen}
        />
      );
    }
    return (
      <HandyLokal
        code={code}
        name={name}
        stand={stand}
        karte={spielkarte}
        meldung={meldung}
        ohneMikrofon={ohneMikrofon}
        buzzerAus={buzzerAusstehend}
        antwort={antwort || null}
        ton={ton?.regler}
        notiz={notizen ? notizText : null}
        onNotiz={(text) => setNotiz({ runde: notizRunde, text })}
        onNotizenAnAus={() => {
          notizenSpeichern(!notizen);
          setNotizen(!notizen);
        }}
        onBuzzer={buzzerKlick}
      />
    );
  }

  // Alle im Online-Raum. Wer in diesem Spiel schon einen Stand gemeldet hat, bleibt stehen, auch wenn er gerade weg ist.
  function mitspieler(stand: TischStand): SpielerZeile[] {
    const andere = Object.keys(staende).filter(
      (n) => n !== name && n !== dj && staende[n].spiel === stand.spiel,
    );
    const standVon = (n: string) =>
      staende[n]?.spiel === stand.spiel ? staende[n] : undefined;
    return [
      ...(dj !== undefined
        ? [
            {
              name: dj,
              verbunden,
              stand: standVon(dj),
              notiert:
                stand.runde !== null &&
                standVon(dj)?.notiert === stand.runde.nummer,
            },
          ]
        : []),
      { name, stand: eigenerStand ?? undefined },
      ...spielerleiste(
        andere,
        anwesende,
        staende,
        stand.spiel,
        stand.runde?.nummer ?? null,
      )
        .filter((s) => s.name !== name)
        .map((s) => ({
          name: s.name,
          verbunden: s.verbunden,
          notiert: s.notiert,
          stand: standVon(s.name),
        })),
    ];
  }

  return (
    <>
      {tonAn ? <TonEmpfang kanal={kanal}>{ansicht}</TonEmpfang> : ansicht()}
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
    </>
  );
}
