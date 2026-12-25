import type { RaumKanal } from "@/lib/raum/kanal";
import { ICE, type Verbindung } from "@/lib/raum/ton";

export type AntwortTonSignal =
  | {
      art: "angebot" | "antwort";
      an: string;
      von: string;
      spieler: string;
      versuch: string;
      sdp: RTCSessionDescriptionInit;
    }
  | {
      art: "kandidat";
      an: string;
      von: string;
      spieler: string;
      versuch: string;
      kandidat: RTCIceCandidateInit;
    }
  | { art: "ende"; von: string; spieler: string; versuch: string };

function istBeschreibung(wert: unknown): wert is RTCSessionDescriptionInit {
  const b = wert as RTCSessionDescriptionInit | null;
  return (
    (b?.type === "offer" || b?.type === "answer") && typeof b.sdp === "string"
  );
}

export function istAntwortTonSignal(wert: unknown): wert is AntwortTonSignal {
  const s = wert as Record<string, unknown> | null;
  if (
    typeof s?.von !== "string" ||
    typeof s.spieler !== "string" ||
    typeof s.versuch !== "string"
  )
    return false;
  if (s.art === "ende") return true;
  if (typeof s.an !== "string") return false;
  if (s.art === "angebot" || s.art === "antwort") return istBeschreibung(s.sdp);
  return (
    s.art === "kandidat" &&
    typeof s.kandidat === "object" &&
    s.kandidat !== null
  );
}

function senden(kanal: RaumKanal, signal: AntwortTonSignal) {
  return kanal.senden({ art: "buzzer-ton", signal });
}

type VerbindungNeu = () => Verbindung;

export function antwortTonEmpfangen(
  kanal: RaumKanal,
  ich: string,
  antworter: () => string | null,
  beiStrom: (spieler: string, strom: MediaStream | null) => void,
  neu: VerbindungNeu = () => new RTCPeerConnection(ICE),
  beiFehler: (fehler: unknown) => void = console.error,
  // ontrack kommt schon mit dem Angebot. Ob wirklich Ton ankommt, zeigt erst der Zustand der Verbindung.
  beiZustand: (zustand: RTCPeerConnectionState) => void = () => {},
): () => void {
  const verbindungen = new Map<
    string,
    { verbindung: Verbindung; versuch: string; spieler: string }
  >();
  const kandidatenWartend = new Map<string, RTCIceCandidateInit[]>();
  const kandidatSchluessel = (von: string, versuch: string) =>
    `${von}:${versuch}`;
  let kette = Promise.resolve();
  const abmelden = kanal.beiNachricht((nachricht) => {
    if (nachricht.art !== "buzzer-ton") return;
    kette = kette
      .then(async () => {
        const signal = nachricht.signal;
        if (signal.spieler !== antworter()) return;
        if (signal.art === "ende") {
          const eintrag = verbindungen.get(signal.von);
          if (eintrag?.versuch === signal.versuch) {
            eintrag.verbindung.close();
            verbindungen.delete(signal.von);
            beiStrom(signal.spieler, null);
          }
          return;
        }
        if (signal.an !== ich) return;
        if (signal.art === "angebot") {
          if (verbindungen.has(signal.von)) return;
          const verbindung = neu();
          verbindungen.set(signal.von, {
            verbindung,
            versuch: signal.versuch,
            spieler: signal.spieler,
          });
          verbindung.ontrack = (event) =>
            beiStrom(signal.spieler, event.streams[0]);
          verbindung.onconnectionstatechange = () =>
            beiZustand(verbindung.connectionState);
          verbindung.onicecandidate = (event) => {
            if (!event.candidate) return;
            senden(kanal, {
              art: "kandidat",
              an: signal.von,
              von: ich,
              spieler: signal.spieler,
              versuch: signal.versuch,
              kandidat: event.candidate.toJSON(),
            }).catch(beiFehler);
          };
          await verbindung.setRemoteDescription(signal.sdp);
          const schluessel = kandidatSchluessel(signal.von, signal.versuch);
          for (const kandidat of kandidatenWartend.get(schluessel) ?? [])
            await verbindung.addIceCandidate(kandidat);
          kandidatenWartend.delete(schluessel);
          await verbindung.setLocalDescription(await verbindung.createAnswer());
          await senden(kanal, {
            art: "antwort",
            an: signal.von,
            von: ich,
            spieler: signal.spieler,
            versuch: signal.versuch,
            sdp: verbindung.localDescription!,
          });
          return;
        }
        const eintrag = verbindungen.get(signal.von);
        if (signal.art === "kandidat" && !eintrag) {
          const schluessel = kandidatSchluessel(signal.von, signal.versuch);
          kandidatenWartend.set(schluessel, [
            ...(kandidatenWartend.get(schluessel) ?? []),
            signal.kandidat,
          ]);
          return;
        }
        if (eintrag?.versuch !== signal.versuch) return;
        if (signal.art === "antwort")
          await eintrag.verbindung.setRemoteDescription(signal.sdp);
        else if (signal.art === "kandidat")
          await eintrag.verbindung.addIceCandidate(signal.kandidat);
      })
      .catch(beiFehler);
  });
  return () => {
    abmelden();
    for (const { verbindung, spieler } of verbindungen.values()) {
      verbindung.close();
      beiStrom(spieler, null);
    }
    verbindungen.clear();
    kandidatenWartend.clear();
  };
}

export function antwortTonSenden(
  kanal: RaumKanal,
  ich: string,
  spieler: string,
  strom: MediaStream,
  empfaenger: readonly string[],
  neu: VerbindungNeu = () => new RTCPeerConnection(ICE),
  beiFehler: (fehler: unknown) => void = console.error,
): () => void {
  const versuch = Math.random().toString(36).slice(2);
  const verbindungen = new Map<string, Verbindung>();
  const kandidaten = new Map<string, RTCIceCandidateInit[]>();
  function signal(s: AntwortTonSignal) {
    senden(kanal, s).catch(beiFehler);
  }
  for (const an of empfaenger) {
    const verbindung = neu();
    verbindungen.set(an, verbindung);
    for (const spur of strom.getAudioTracks()) verbindung.addTrack(spur, strom);
    verbindung.onicecandidate = (event) => {
      if (!event.candidate) return;
      signal({
        art: "kandidat",
        an,
        von: ich,
        spieler,
        versuch,
        kandidat: event.candidate.toJSON(),
      });
    };
    verbindung.onconnectionstatechange = () => {
      if (
        verbindung.connectionState === "failed" ||
        verbindung.connectionState === "closed"
      ) {
        verbindung.close();
        verbindungen.delete(an);
      }
    };
    verbindung
      .createOffer()
      .then((angebot) => verbindung.setLocalDescription(angebot))
      .then(() => {
        signal({
          art: "angebot",
          an,
          von: ich,
          spieler,
          versuch,
          sdp: verbindung.localDescription!,
        });
      })
      .catch(beiFehler);
  }
  const abmelden = kanal.beiNachricht((nachricht) => {
    if (nachricht.art !== "buzzer-ton") return;
    const signal = nachricht.signal;
    if (
      signal.spieler !== spieler ||
      signal.art === "ende" ||
      signal.an !== ich ||
      signal.versuch !== versuch
    )
      return;
    const verbindung = verbindungen.get(signal.von);
    if (!verbindung) return;
    if (signal.art === "antwort") {
      verbindung
        .setRemoteDescription(signal.sdp)
        .then(async () => {
          for (const kandidat of kandidaten.get(signal.von) ?? [])
            await verbindung.addIceCandidate(kandidat);
          kandidaten.delete(signal.von);
        })
        .catch(beiFehler);
    }
    if (signal.art === "kandidat") {
      if (verbindung.remoteDescription) {
        verbindung.addIceCandidate(signal.kandidat).catch(beiFehler);
      } else {
        kandidaten.set(signal.von, [
          ...(kandidaten.get(signal.von) ?? []),
          signal.kandidat,
        ]);
      }
    }
  });
  return () => {
    abmelden();
    for (const [an, verbindung] of verbindungen) {
      signal({ art: "ende", von: ich, spieler, versuch });
      verbindung.close();
      verbindungen.delete(an);
    }
    kandidaten.clear();
  };
}
