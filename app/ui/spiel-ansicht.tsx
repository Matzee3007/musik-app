"use client";

import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import EigeneKarte, { AUCH_RICHTIG, kartenSatz } from "@/app/ui/eigene-karte";
import { useNotizenDerRunde } from "@/app/ui/notizen-der-runde";
import SpalteOffen from "@/app/ui/spalte-offen";
import SpielMenue from "@/app/ui/spiel-menue";
import Spielstand, { type SpielerZeile } from "@/app/ui/spielstand";
import type { KiMeldung } from "@/app/ui/tafel";
import Tisch from "@/app/ui/tisch";
import type { TonTeilenStand } from "@/app/ui/ton-teilen";
import { useStandMelden } from "@/app/ui/use-stand-melden";
import type { TischRaumStand } from "@/app/ui/use-tisch-raum";
import Zeitleiste from "@/app/ui/zeitleiste";
import BuzzerTonEmpfang from "@/app/ui/buzzer-ton-empfang";
import BuzzerTonSenden from "@/app/ui/buzzer-ton-senden";
import {
  STANDARD_AUSSCHNITT,
  ausschnittMs,
  type Ausschnitt,
} from "@/lib/ausschnitt";
import { hatBingo } from "@/lib/bingo";
import {
  antwortBewerten,
  buzzerDruecken,
  buzzerOeffnen,
  gruppeEntscheidet,
  spielzeitFortschreiben,
  BUZZER_SPIELZEIT_MS,
  type BuzzerUrteil,
} from "@/lib/buzzer";
import type { RaumKanal } from "@/lib/raum/kanal";
import type { Anwesend } from "@/lib/raum/spieler";
import {
  bingoNamen,
  tischStand,
  type SpielerStand,
  type TischStand,
} from "@/lib/raum/stand";
import type { Song } from "@/lib/song";
import { antwortPruefen } from "@/lib/ki/antwort-pruefen";
import { tabSchluessel } from "@/lib/raum/speicher";
import {
  abhakenZuruecknehmen,
  feldAbhaken,
  jahrKorrigieren,
  loesungAnzeigen,
  rundeStarten,
  spielStarten,
  stapelNeuMischen,
  type SpielModus,
  type Spiel,
  gespieltMitAktueller,
} from "@/lib/spiel";
import { abspielMeldung } from "@/lib/spotify/abspielen";
import { PlayerFehler, type Abspieler } from "@/lib/spotify/player";
import type { Zufall } from "@/lib/zufall";

// Länger wartet das Spiel nicht auf die KI, auch nicht auf den ersten Download des Modells (rund 150 MB).
const KI_FRIST_MS = 60_000;

export default function SpielAnsicht({
  songs,
  zufall = Math.random,
  modus = "normal",
  abspieler,
  onJahrKorrigiert,
  raum,
  ton,
  beenden,
  onSchliessen,
}: {
  songs: readonly Song[];
  zufall?: Zufall;
  // Der DJ wählt den Modus vor der Playlist bzw. der Demo (ADR 0012), „Neues Spiel“ behält ihn.
  modus?: SpielModus;
  // Mit Spotify läuft zu jeder Runde der Song, ohne (Demo) nicht.
  abspieler?: Abspieler;
  // Nur mit Spotify: Eine Korrektur aus der Auflösung wird dauerhaft gespeichert.
  onJahrKorrigiert?: (songId: string, jahr: number) => void;
  // Im Raum spielen die Spieler am Handy: Der Tisch meldet seinen Stand, statt der Karte zählen ihre Bingos.
  // onStand(null): Die Spielansicht ist weg, die Handys warten auf das nächste Spiel.
  // Mit dj ist es ein Online-Raum (ADR 0008): Der DJ spielt mit eigener Karte am Tisch mit.
  raum?: {
    kanal: RaumKanal;
    onStand: (stand: TischStand | null) => void;
    dj?: string;
    code: string;
  } & Pick<TischRaumStand, "spieler" | "staende" | "fehler">;
  // Nur online: Der DJ teilt den Ton mit den Spielern.
  ton?: TonTeilenStand;
  // Zurück zur Auswahl, mit dem Text für das Menü.
  beenden?: { text: string; onKlick: () => void };
  // Schließt den Raum.
  onSchliessen?: () => void;
}) {
  // Die Ansicht erscheint erst nach einem Klick, nie beim ersten Rendern auf dem Server: Zufall gäbe dort und im Browser
  // verschiedene Karten (Hydration-Fehler).
  // Eigene Liste für "Von vorn" und "Neues Spiel", damit Korrekturen aus der Auflösung erhalten bleiben.
  const [spielSongs, setSpielSongs] = useState(songs);
  const [spiel, setSpiel] = useState<Spiel>(() =>
    spielStarten(songs, zufall, modus),
  );
  const dj = raum?.dj;
  const [eigenerTab] = useState<string | null>(() =>
    typeof window === "undefined" || !raum ? null : tabSchluessel(),
  );
  const buzzerRef = useRef(spiel.buzzer);
  buzzerRef.current = spiel.buzzer;
  // Nur im Raum: Kennung des Spiels und die Spieler mit Bingo darin.
  // Ohne Raum keine Kennung: randomUUID gibt es nur auf sicheren Seiten, nicht unter http im Heimnetz.
  const [spielId, setSpielId] = useState(() =>
    raum ? crypto.randomUUID() : "",
  );
  const [bingo, setBingo] = useState<string[]>([]);
  const [anwesende, setAnwesende] = useState<Anwesend[]>([]);
  const [eigenesMikrofon, setEigenesMikrofon] = useState<MediaStream | null>(
    null,
  );
  useEffect(() => {
    if (!eigenesMikrofon) return;
    const stream = eigenesMikrofon;
    if (spiel.buzzer?.phase !== "antwort" || spiel.buzzer.antworter !== dj) {
      stream.getTracks().forEach((spur) => spur.stop());
      return;
    }
    return () => stream.getTracks().forEach((spur) => spur.stop());
  }, [eigenesMikrofon, spiel.buzzer?.phase, spiel.buzzer?.antworter, dj]);
  const djAntwortEmpfaenger = useMemo(
    () =>
      eigenerTab
        ? anwesende
            .map((anwesend) => anwesend.schluessel)
            .filter((schluessel) => schluessel !== eigenerTab)
        : [],
    [anwesende, eigenerTab],
  );

  const [musik, setMusik] = useState<{
    laeuft: boolean;
    vorbei: boolean;
    dauerMs: number | null;
    // Zählt jeden Start (Song, Nochmal, Weiterhören), damit die Musikspur neu beginnt.
    start: number;
    // Der Start ist gescheitert (z. B. kein Netz), die Musik steht.
    fehler: boolean;
  } | null>(null);
  // Ein Befehl an Spotify ist gescheitert, das Spiel geht weiter. Gilt bis zum nächsten Start.
  const [meldung, setMeldung] = useState<string | null>(null);
  const [kiMeldung, setKiMeldung] = useState<KiMeldung | null>(null);
  // Rechte Spalte, die der DJ über das Menü geöffnet hat.
  const [offen, setOffen] = useState<"songs" | "qr" | null>(null);
  const [kiLaedt, setKiLaedt] = useState(false);
  // Gilt ab dem nächsten Song, der laufende behält seine Länge.
  const [ausschnitt, setAusschnitt] = useState<Ausschnitt>(STANDARD_AUSSCHNITT);
  // Beendet den Ausschnitt: Song pausieren, Musikspur anhalten.
  const zeitgeber = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Das Rad dreht sich. Lokal zeigen die Handys die Kategorie erst, wenn es steht.
  const [dreht, setDreht] = useState(false);
  // Nummer des letzten Starts. Ein später Fehler eines Befehls von einem älteren Start zählt nicht mehr.
  const startNr = useRef(0);
  // Der DJ hat angehalten, oder die Musik hört auf. Kommt ein Befehl zum Abspielen erst danach bei Spotify an,
  // hat die Pause ihn überholt: dann noch einmal pausieren.
  const angehalten = useRef(false);
  // Bis wann die Spielzeit im Buzzer-Modus gezählt ist. null: Die Musik steht.
  const gezaehltBis = useRef<number | null>(null);
  // Nummer des letzten Antwortversuchs. Ein spätes KI-Urteil zu einem älteren Versuch zählt nicht mehr.
  const versuchNr = useRef(0);

  // Neuer Start oder neue Runde: Musikspur von vorn, eine alte Meldung verschwindet.
  function neuerStart(): number {
    startNr.current += 1;
    setMeldung(null);
    return startNr.current;
  }

  // Die Musikspur läuft, nach dauerMs pausiert der Song (null: läuft ganz).
  function ausschnittLaeuft(dauerMs: number | null): number {
    // Ein Zeitgeber vom vorigen Song darf den neuen nicht anhalten.
    if (zeitgeber.current) clearTimeout(zeitgeber.current);
    const nr = neuerStart();
    setMusik({
      laeuft: true,
      vorbei: false,
      dauerMs,
      start: nr,
      fehler: false,
    });
    if (dauerMs !== null) {
      zeitgeber.current = setTimeout(() => {
        pausieren(nr);
        setMusik((m) => m && { ...m, laeuft: false, vorbei: true });
        setSpiel((aktuell) =>
          aktuell.buzzer?.phase === "laeuft"
            ? {
                ...aktuell,
                buzzer: {
                  ...aktuell.buzzer,
                  phase: "beendet",
                  spielzeitMs: BUZZER_SPIELZEIT_MS,
                  antworter: null,
                },
              }
            : aktuell,
        );
      }, dauerMs);
    }
    return nr;
  }

  // Ein Befehl zum Abspielen. Ist inzwischen angehalten, pausiert der Song gleich wieder.
  function startBefehl(befehl: Promise<void>, nr: number) {
    angehalten.current = false;
    befehl.then(
      () => {
        if (angehalten.current) pausieren(nr);
      },
      spotifyFehler(nr, true),
    );
  }

  function pausieren(nr: number) {
    abspieler?.pausieren().catch(spotifyFehler(nr, false));
  }

  // Zählt die Zeit seit dem letzten Mal dazu. Auch beim Buzzern und Anhalten, sonst fehlt die angebrochene Sekunde.
  function spielzeitZaehlen() {
    if (gezaehltBis.current === null) return;
    const jetzt = Date.now();
    const vergangen = jetzt - gezaehltBis.current;
    gezaehltBis.current = jetzt;
    if (buzzerRef.current)
      buzzerRef.current = spielzeitFortschreiben(buzzerRef.current, vergangen);
    setSpiel((aktuell) => {
      if (!aktuell.buzzer) return aktuell;
      const buzzer = spielzeitFortschreiben(aktuell.buzzer, vergangen);
      return buzzer === aktuell.buzzer ? aktuell : { ...aktuell, buzzer };
    });
  }

  const sekundeVorbei = useEffectEvent(spielzeitZaehlen);
  useEffect(() => {
    if (
      !musik?.laeuft ||
      spiel.modus !== "buzzer" ||
      spiel.runde?.nummer === undefined
    )
      return;
    gezaehltBis.current = Date.now();
    const timer = setInterval(() => sekundeVorbei(), 1_000);
    return () => {
      clearInterval(timer);
      gezaehltBis.current = null;
    };
  }, [musik?.laeuft, spiel.modus, spiel.runde?.nummer]);

  // Das Ende des Ausschnitts entfällt, der Song pausiert.
  function stoppen() {
    if (zeitgeber.current) clearTimeout(zeitgeber.current);
    angehalten.current = true;
    pausieren(startNr.current);
  }

  // Fehlerbehandlung für einen Befehl, der zum Start nr gehört. Ist ein Start gescheitert, steht die Musik.
  function spotifyFehler(nr: number, start: boolean) {
    return (fehler: unknown) => {
      if (nr !== startNr.current) return;
      setMeldung(
        fehler instanceof PlayerFehler
          ? fehler.message
          : abspielMeldung(fehler),
      );
      if (!start) return;
      if (zeitgeber.current) clearTimeout(zeitgeber.current);
      setMusik((m) => m && { ...m, laeuft: false, vorbei: true, fehler: true });
    };
  }

  // Im Buzzer-Modus bis zur Auflösung: was von den 30 Sekunden übrig ist. Sonst null: kein festes Ende.
  function buzzerRestMs(): number | null {
    const buzzer = buzzerRef.current;
    if (!buzzer || buzzer.phase === "aufgeloest") return null;
    return Math.max(0, BUZZER_SPIELZEIT_MS - buzzer.spielzeitMs);
  }

  function radSteht() {
    setDreht(false);
    setSpiel((aktuell) =>
      aktuell.buzzer
        ? { ...aktuell, buzzer: buzzerOeffnen(aktuell.buzzer) }
        : aktuell,
    );
    if (!abspieler || !spiel.runde) return;
    const nr = ausschnittLaeuft(buzzerRestMs() ?? ausschnittMs(ausschnitt));
    startBefehl(abspieler.abspielen(spiel.runde.song.id), nr);
  }

  // Derselbe Song, derselbe Ausschnitt von vorn. Ist der Start gescheitert, lief vielleicht nie
  // ein Song, dann neu abspielen statt nur an den Anfang springen.
  function nochmal() {
    if (!abspieler || !spiel.runde) return;
    const nr = ausschnittLaeuft(buzzerRestMs() ?? musik?.dauerMs ?? null);
    const befehl = musik?.fehler
      ? abspieler.abspielen(spiel.runde.song.id)
      : abspieler.vonVorn();
    startBefehl(befehl, nr);
  }

  function jahrKorrigiert(jahr: number) {
    if (!spiel.runde) return;
    const songId = spiel.runde.song.id;
    setSpiel(jahrKorrigieren(spiel, songId, jahr));
    setSpielSongs((alt) =>
      alt.map((s) =>
        s.id === songId ? { ...s, jahr, jahrUnsicher: undefined } : s,
      ),
    );
    onJahrKorrigiert?.(songId, jahr);
  }

  // Beim Drehen hört ein noch laufender Song sofort auf, der nächste startet, wenn das Rad steht.
  function radDrehen(von = spiel) {
    kiVerwerfen();
    setKiMeldung(null);
    setSpiel(rundeStarten(von, zufall));
    setDreht(true);
    if (musik?.laeuft) musikAnhalten();
    neuerStart();
  }

  // Der Song steht, "Weiterhören" spielt ihn weiter. Das Ende des Ausschnitts entfällt.
  function anhalten() {
    if (!musik?.laeuft) return;
    spielzeitZaehlen();
    stoppen();
    setMusik({ ...musik, laeuft: false, vorbei: true });
  }

  // Beim Aufdecken hört die Musik auf, "Weiterhören" in der Auflösung spielt sie weiter.
  function loesungZeigen() {
    kiVerwerfen();
    setSpiel(loesungAnzeigen(spiel));
    anhalten();
  }

  // Eine noch laufende KI-Prüfung zählt nicht mehr.
  function kiVerwerfen() {
    versuchNr.current += 1;
    if (!kiLaedt) return;
    setKiLaedt(false);
    setKiMeldung(null);
  }

  function buzzerVersuch(spieler: string, nummer: number) {
    spielzeitZaehlen();
    const vorher = buzzerRef.current;
    if (!spiel.runde || spiel.runde.nummer !== nummer || !vorher) return;
    const buzzer = buzzerDruecken(vorher, spieler);
    if (buzzer === vorher) return;
    kiVerwerfen();
    buzzerRef.current = buzzer;
    setSpiel((aktuell) => ({ ...aktuell, buzzer }));
    setKiMeldung(null);
    anhalten();
  }

  function urteilUebernehmen(urteil: BuzzerUrteil) {
    const vorher = buzzerRef.current;
    if (!vorher) return;
    const buzzer = antwortBewerten(vorher, urteil);
    if (buzzer === vorher) return;
    buzzerRef.current = buzzer;
    setSpiel((aktuell) => {
      const bewertet = { ...aktuell, buzzer };
      return urteil === "richtig" ? loesungAnzeigen(bewertet) : bewertet;
    });
    if (urteil === "richtig") anhalten();
    else if (urteil === "falsch") weiterhoeren();
  }

  function gruppeEntscheidetUeberAntwort(richtig: boolean) {
    const vorher = buzzerRef.current;
    if (!vorher) return;
    const buzzer = gruppeEntscheidet(vorher, richtig);
    if (buzzer === vorher) return;
    buzzerRef.current = buzzer;
    setSpiel((aktuell) => {
      const bewertet = { ...aktuell, buzzer };
      return richtig ? loesungAnzeigen(bewertet) : bewertet;
    });
    if (richtig) anhalten();
    else weiterhoeren();
  }

  // Mikrofon verweigert oder keine Verbindung: Ohne Aufnahme kann die KI nichts prüfen.
  function keinTonEmpfangen() {
    const stand = buzzerRef.current;
    if (stand?.phase !== "antwort" || kiLaedt) return;
    setKiMeldung({
      text: `Von ${stand.antworter} kommt kein Ton an. Die Gruppe entscheidet.`,
      fehler: true,
    });
    urteilUebernehmen("strittig");
  }

  // Modell lädt nicht, Prüfung scheitert oder dauert zu lange. Was danach noch von ihr kommt, zählt nicht mehr.
  function kiGescheitert(nr: number) {
    if (nr !== versuchNr.current) return;
    versuchNr.current += 1;
    setKiLaedt(false);
    setKiMeldung({
      text: "Die KI konnte die Antwort nicht prüfen. Die Gruppe entscheidet oder der DJ zeigt die Lösung.",
      fehler: true,
    });
    urteilUebernehmen("strittig");
  }

  function antwortAudioEmpfangen(audio: Blob) {
    if (!spiel.runde || buzzerRef.current?.phase !== "antwort") return;
    const loesung = spiel.runde.kategorie.loesung(spiel.runde.song);
    const nr = versuchNr.current;
    setKiLaedt(true);
    setKiMeldung({
      text: "Lokale KI lädt oder prüft die Antwort …",
      fehler: false,
    });
    const frist = setTimeout(() => kiGescheitert(nr), KI_FRIST_MS);
    antwortPruefen(audio, loesung, spiel.runde.kategorie.id, (fortschritt) => {
      if (nr !== versuchNr.current) return;
      setKiMeldung({
        text:
          fortschritt === "modell"
            ? "Lokales Sprachmodell wird geladen …"
            : "Die Antwort wird lokal geprüft …",
        fehler: false,
      });
    })
      .then(({ urteil, transkript }) => {
        if (nr !== versuchNr.current) return;
        setKiMeldung({ text: `Erkannt: „${transkript}“`, fehler: false });
        urteilUebernehmen(urteil);
      })
      .catch(() => kiGescheitert(nr))
      .finally(() => {
        clearTimeout(frist);
        if (nr === versuchNr.current) setKiLaedt(false);
      });
  }

  // Bei Bingo ist das Spiel vorbei, die Musik hört auf.
  function musikAnhalten() {
    stoppen();
    setMusik(null);
  }

  // Ist der Start gescheitert, lief vielleicht nie ein Song, dann neu abspielen statt fortsetzen.
  function weiterhoeren() {
    if (!abspieler || !spiel.runde) return;
    const rest = buzzerRestMs();
    const nr = rest === null ? neuerStart() : ausschnittLaeuft(rest);
    const befehl = musik?.fehler
      ? abspieler.abspielen(spiel.runde.song.id)
      : abspieler.fortsetzen();
    startBefehl(befehl, nr);
    if (rest === null)
      setMusik({
        laeuft: true,
        vorbei: false,
        dauerMs: null,
        start: nr,
        fehler: false,
      });
  }

  const kanal = raum?.kanal;
  useEffect(() => {
    if (!kanal) return;
    const abmelden = kanal.beiAnwesenden(setAnwesende);
    kanal
      .verbinden()
      .then(setAnwesende)
      .catch(() => {});
    return abmelden;
  }, [kanal]);

  async function djBuzzerVersuch() {
    if (!dj || !spiel.runde || !kanal) return;
    setEigenesMikrofon((strom) => {
      strom?.getTracks().forEach((spur) => spur.stop());
      return null;
    });
    let mikrofon: Promise<MediaStream>;
    try {
      mikrofon = navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setKiMeldung({
        text: "Mikrofon nicht verfügbar. Lösung manuell anzeigen.",
        fehler: true,
      });
      return;
    }
    buzzerVersuch(dj, spiel.runde.nummer);
    const nr = versuchNr.current;
    mikrofon
      .then((strom) => {
        if (
          nr === versuchNr.current &&
          buzzerRef.current?.phase === "antwort" &&
          buzzerRef.current.antworter === dj
        )
          setEigenesMikrofon(strom);
        else strom.getTracks().forEach((spur) => spur.stop());
      })
      .catch(() => {
        if (nr !== versuchNr.current) return;
        setKiMeldung({
          text: "Mikrofon nicht verfügbar. Die Gruppe entscheidet.",
          fehler: true,
        });
        urteilUebernehmen("strittig");
      });
  }

  const buzzerEingang = useEffectEvent(buzzerVersuch);
  useEffect(() => {
    if (!kanal) return;
    return kanal.beiNachricht((nachricht) => {
      if (nachricht.art === "buzzer") {
        buzzerEingang(nachricht.spieler, nachricht.runde);
        return;
      }
      if (nachricht.art !== "spieler") return;
      // Dieselbe Liste, wenn niemand dazukommt: Sonst schickte jede Nachricht einen neuen Stand an alle.
      setBingo((alt) => {
        const neu = bingoNamen(
          alt,
          { [nachricht.name]: nachricht.stand },
          spielId,
        );
        return neu.length === alt.length ? alt : neu;
      });
    });
  }, [kanal, spielId]);

  // Online zählt auch das Bingo des DJs, seine Karte liegt hier am Tisch.
  const online = dj !== undefined;
  const djBuzzerTaste = useEffectEvent(() => void djBuzzerVersuch());
  useEffect(() => {
    if (
      !online ||
      spiel.modus !== "buzzer" ||
      spiel.buzzer?.phase !== "laeuft" ||
      spiel.runde?.nummer === undefined
    )
      return;
    function tastatur(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      djBuzzerTaste();
    }
    window.addEventListener("keydown", tastatur);
    return () => window.removeEventListener("keydown", tastatur);
  }, [online, spiel.modus, spiel.buzzer?.phase, spiel.runde?.nummer, dj]);
  const djBingo = online && hatBingo(spiel.karte);

  // Online notiert der DJ wie alle (ADR 0008), seine Notiz geht bei der Auflösung raus wie die der Spieler.
  const notizRunde = `${spielId}-${spiel.runde?.nummer}`;
  const [notiz, setNotiz] = useState({ runde: notizRunde, text: "" });
  const notizText = notiz.runde === notizRunde ? notiz.text : "";
  const notizenTeilen = online && spiel.modus === "normal";
  const { notizen: notizenDerRunde, fehler: notizFehler } = useNotizenDerRunde({
    kanal,
    name: dj ?? "",
    spiel: spielId,
    runde: spiel.runde,
    text: notizText,
    an: notizenTeilen,
  });
  const alleBingo = useMemo(
    () => (djBingo && !bingo.includes(dj!) ? [...bingo, dj!] : bingo),
    [djBingo, bingo, dj],
  );

  const standMelden = useEffectEvent((stand: TischStand | null) =>
    raum?.onStand(stand),
  );
  // Zuletzt gemeldeter Stand als Text, damit nur Änderungen, die die Handys sehen, eine Meldung auslösen.
  const gemeldet = useRef<string | null>(null);
  const runde = spiel.runde;
  useEffect(() => {
    // Lokal ändert eine Jahreskorrektur die Runde, aber nicht, was die Handys sehen: dann nichts melden. Online
    // sehen die Spieler das korrigierte Jahr, der Stand geht neu raus.
    const stand = tischStand(
      spielId,
      runde,
      alleBingo,
      online,
      spiel.buzzer,
      dreht && !online && !spiel.buzzer,
    );
    const text = JSON.stringify(stand);
    if (text === gemeldet.current) return;
    gemeldet.current = text;
    standMelden(stand);
  }, [spielId, runde, alleBingo, online, spiel.buzzer, dreht]);

  // Verschwindet die Spielansicht (z. B. Spotify-Anmeldung abgelaufen), gibt es für die Handys kein Spiel mehr.
  useEffect(
    () => () => {
      gemeldet.current = null;
      standMelden(null);
    },
    [],
  );

  // Bei Bingo ist das Spiel vorbei, die Musik hört auf.
  const imRaumBingo = alleBingo.length > 0;
  const beiBingoAnhalten = useEffectEvent(() => {
    if (musik) musikAnhalten();
  });
  useEffect(() => {
    if (imRaumBingo) beiBingoAnhalten();
  }, [imRaumBingo]);

  function neuesSpiel() {
    setSpiel(spielStarten(spielSongs, zufall, spiel.modus));
    if (raum) setSpielId(crypto.randomUUID());
    setBingo([]);
  }

  // Online spielt der DJ mit, seine Karte liegt hier. Ohne Raum gibt es nur sie.
  const djStand: SpielerStand | null = online
    ? {
        spiel: spielId,
        abgehakt: spiel.karte.filter((f) => f.abgehakt).length,
        bingo: djBingo,
        karte: spiel.karte,
        ...(notizenTeilen &&
          runde &&
          !runde.aufgeloest &&
          notizText.trim() !== "" && { notiert: runde.nummer }),
      }
    : null;
  // Die Online-Spieler sehen den DJ im Spielstand und bei Bingo seine volle Reihe.
  useStandMelden({ kanal, name: dj ?? "", stand: djStand });
  const spieler: SpielerZeile[] = raum
    ? [
        ...(online && djStand ? [{ name: dj, stand: djStand }] : []),
        ...raum.spieler.map((s) => {
          const stand = raum.staende[s.name];
          return {
            name: s.name,
            verbunden: s.verbunden,
            notiert: s.notiert,
            stand: stand?.spiel === spielId ? stand : undefined,
          };
        }),
      ]
    : [];

  const frei = (index: number) => feldAbhaken(spiel, index, dj) !== spiel;
  function feldKlick(index: number) {
    if (!spiel.karte[index].abgehakt) {
      const neu = feldAbhaken(spiel, index, dj);
      setSpiel(neu);
      if (hatBingo(neu.karte)) musikAnhalten();
    } else if (
      // Online bleibt ein Bingo wie bei den Spielern bestehen (darfZuruecknehmen).
      !(online && imRaumBingo) &&
      window.confirm("Abhaken zurücknehmen?")
    ) {
      setSpiel(abhakenZuruecknehmen(spiel, index));
    }
  }

  const mitKarte = !raum || online;
  const aufgeloest = spiel.runde?.aufgeloest === true;
  const abgehaktesFeld = spiel.runde?.abgehaktesFeld ?? null;
  const adresse = raum && `${window.location.origin}/raum/${raum.code}`;

  return (
    <Tisch
      runde={spiel.runde}
      buzzer={spiel.buzzer}
      dj={dj}
      mitRaum={raum !== undefined}
      gewinner={
        raum
          ? imRaumBingo
            ? alleBingo
            : null
          : hatBingo(spiel.karte)
            ? []
            : null
      }
      spieler={spieler}
      stapelLeer={spiel.stapel.length === 0}
      mitMusik={abspieler !== undefined}
      musik={
        musik
          ? {
              ...musik,
              onNochmal: nochmal,
              onWeiterhoeren: weiterhoeren,
              onAnhalten: anhalten,
            }
          : undefined
      }
      meldung={meldung ?? raum?.fehler ?? null}
      kiMeldung={kiMeldung}
      notizen={notizenTeilen ? notizenDerRunde : undefined}
      onRadDrehen={() => radDrehen()}
      onLoesungAnzeigen={loesungZeigen}
      onVonVorn={() => radDrehen(stapelNeuMischen(spiel, spielSongs, zufall))}
      onNeuesSpiel={neuesSpiel}
      onRadSteht={radSteht}
      onJahrKorrigieren={onJahrKorrigiert && jahrKorrigiert}
      onBuzzer={() => void djBuzzerVersuch()}
      onGruppeEntscheidet={gruppeEntscheidetUeberAntwort}
      menue={
        <SpielMenue
          code={raum?.code}
          link={online ? adresse : undefined}
          ausschnitt={ausschnitt}
          onAusschnitt={abspieler && setAusschnitt}
          onSongs={() => setOffen("songs")}
          onQrCode={raum && !online ? () => setOffen("qr") : undefined}
          beenden={beenden}
          onSchliessen={onSchliessen}
        />
      }
      spalteOffen={
        offen === "songs" ? (
          <SpalteOffen
            titel="Gespielte Songs"
            onSchliessen={() => setOffen(null)}
          >
            <Zeitleiste runden={gespieltMitAktueller(spiel)} />
          </SpalteOffen>
        ) : offen === "qr" && raum && adresse ? (
          <SpalteOffen titel="Mitspielen" onSchliessen={() => setOffen(null)}>
            <div className="grossqr">
              <QRCodeSVG
                value={adresse}
                title={`QR-Code für Raum ${raum.code}`}
                marginSize={2}
                className="qr"
              />
              <p>
                QR-Code mit dem Handy scannen oder auf {window.location.host}{" "}
                den Code {raum.code} eingeben.
              </p>
            </div>
          </SpalteOffen>
        ) : null
      }
      spalte={
        mitKarte ? (
          <EigeneKarte
            spielstand={online ? { spieler, ich: dj } : undefined}
            satz={
              aufgeloest && !imRaumBingo
                ? kartenSatz({
                    abgehakt: abgehaktesFeld !== null,
                    buzzer: spiel.buzzer,
                    ich: dj,
                  })
                : imRaumBingo && spiel.karte.some((_, i) => frei(i))
                  ? AUCH_RICHTIG
                  : "Deine Karte"
            }
            karte={spiel.karte}
            frei={frei}
            zuletzt={abgehaktesFeld}
            onFeldKlick={feldKlick}
            notiz={
              notizenTeilen
                ? {
                    text: notizText,
                    gesperrt: aufgeloest,
                    fehler: notizFehler,
                    onText: (text) => setNotiz({ runde: notizRunde, text }),
                  }
                : undefined
            }
          />
        ) : (
          <Spielstand spieler={spieler} />
        )
      }
      ton={ton}
      antwortTon={
        kanal &&
        eigenerTab &&
        spiel.buzzer?.phase === "antwort" &&
        spiel.buzzer.antworter &&
        (spiel.buzzer.antworter !== dj ? (
          <BuzzerTonEmpfang
            key={`${spiel.runde?.nummer}-${spiel.buzzer.antworter}`}
            kanal={kanal}
            ich={eigenerTab}
            antworter={spiel.buzzer.antworter}
            aufnehmen
            onAudio={antwortAudioEmpfangen}
            onKeinTon={keinTonEmpfangen}
          />
        ) : (
          eigenesMikrofon && (
            <BuzzerTonSenden
              key={`${spiel.runde?.nummer}-${dj}`}
              kanal={kanal}
              ich={eigenerTab}
              spieler={dj}
              strom={eigenesMikrofon}
              empfaenger={djAntwortEmpfaenger}
              art="neben"
              aufnehmen
              onAudio={antwortAudioEmpfangen}
            />
          )
        ))
      }
    />
  );
}
