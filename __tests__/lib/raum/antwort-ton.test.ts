import { expect, test, vi } from "vitest";
import { nachgebauterRaum } from "../../hilfen/raum-kanal";
import { verbindungsFabrik } from "../../hilfen/verbindung";
import { raumNachrichtLesen, type RaumNachricht } from "@/lib/raum/kanal";
import {
  antwortTonEmpfangen,
  antwortTonSenden,
  istAntwortTonSignal,
} from "@/lib/raum/antwort-ton";
import type { Verbindung } from "@/lib/raum/ton";

const angebot = {
  art: "angebot" as const,
  an: "tisch-1",
  von: "handy-1",
  spieler: "Mia",
  versuch: "v1",
  sdp: { type: "offer" as const, sdp: "v=0" },
};

const spur = { kind: "audio" } as MediaStreamTrack;
const strom = { getAudioTracks: () => [spur] } as unknown as MediaStream;

function nachgebauteVerbindung() {
  return {
    localDescription: null as RTCSessionDescriptionInit | null,
    remoteDescription: null as RTCSessionDescriptionInit | null,
    connectionState: "new" as RTCPeerConnectionState,
    onicecandidate: null as RTCPeerConnection["onicecandidate"],
    ontrack: null as RTCPeerConnection["ontrack"],
    onconnectionstatechange:
      null as RTCPeerConnection["onconnectionstatechange"],
    spuren: [] as MediaStreamTrack[],
    kandidaten: [] as RTCIceCandidateInit[],
    geschlossen: false,
    addTrack(track: MediaStreamTrack) {
      this.spuren.push(track);
    },
    async createOffer() {
      return { type: "offer" as const, sdp: "angebot" };
    },
    async createAnswer() {
      return { type: "answer" as const, sdp: "antwort" };
    },
    async setLocalDescription(beschreibung: RTCSessionDescriptionInit) {
      this.localDescription = beschreibung;
    },
    async setRemoteDescription(beschreibung: RTCSessionDescriptionInit) {
      this.remoteDescription = beschreibung;
    },
    async addIceCandidate(kandidat: RTCIceCandidateInit) {
      if (!this.remoteDescription) throw new Error("Noch keine Gegenstelle");
      this.kandidaten.push(kandidat);
    },
    close() {
      this.geschlossen = true;
    },
  };
}

const ruhe = () => new Promise((gut) => setTimeout(gut, 0));

test("akzeptiert ein korrektes Antwort-Audio-Angebot und verwirft ungültige Signale", () => {
  expect(istAntwortTonSignal(angebot)).toBe(true);
  expect(istAntwortTonSignal({ ...angebot, spieler: 3 })).toBe(false);
  expect(istAntwortTonSignal({ ...angebot, sdp: {} })).toBe(false);
});

test("liest Antwort-Ton-Nachrichten, verwirft defekte Inhalte", () => {
  expect(raumNachrichtLesen({ art: "buzzer-ton", signal: angebot })).toEqual({
    art: "buzzer-ton",
    signal: angebot,
  });
  expect(
    raumNachrichtLesen({ art: "buzzer-ton", signal: { ...angebot, an: 3 } }),
  ).toBeNull();
});

test("Antwort-Ton-Sender wartet mit Kandidaten bis die Antwort eingetroffen ist", async () => {
  const raum = nachgebauterRaum();
  const verbindung = nachgebauteVerbindung();
  const beenden = antwortTonSenden(
    raum.oeffnen("ABCD", "phone"),
    "phone",
    "Mia",
    strom,
    ["dj"],
    () => verbindung as unknown as Verbindung,
    vi.fn(),
  );
  await ruhe();
  const angebotGesendet = raum.gesendet.find(
    (n) => n.art === "buzzer-ton" && n.signal.art === "angebot",
  );
  expect(angebotGesendet?.art).toBe("buzzer-ton");
  if (angebotGesendet?.art !== "buzzer-ton") throw new Error("Angebot fehlt");
  const versuch = angebotGesendet.signal.versuch;

  function antwortSignal(signal: RaumNachricht) {
    raum.nachrichtSchicken(signal);
  }
  antwortSignal({
    art: "buzzer-ton",
    signal: {
      art: "kandidat",
      an: "phone",
      von: "dj",
      spieler: "Mia",
      versuch,
      kandidat: { candidate: "vor-antwort" },
    },
  });
  antwortSignal({
    art: "buzzer-ton",
    signal: {
      art: "antwort",
      an: "phone",
      von: "dj",
      spieler: "Mia",
      versuch,
      sdp: { type: "answer", sdp: "antwort" },
    },
  });
  await ruhe();
  expect(verbindung.remoteDescription).toEqual({
    type: "answer",
    sdp: "antwort",
  });
  expect(verbindung.kandidaten).toEqual([{ candidate: "vor-antwort" }]);

  beenden();
  expect(verbindung.geschlossen).toBe(true);
});

test("Antwort-Ton-Empfänger verbindet sich nur mit dem aktuellen Antworter", async () => {
  const raum = nachgebauterRaum();
  const verbindung = nachgebauteVerbindung();
  const beiStrom =
    vi.fn<(spieler: string, strom: MediaStream | null) => void>();
  const beenden = antwortTonEmpfangen(
    raum.oeffnen("ABCD", "dj"),
    "dj",
    () => "Mia",
    beiStrom,
    () => verbindung as unknown as Verbindung,
    vi.fn(),
  );
  raum.nachrichtSchicken({
    art: "buzzer-ton",
    signal: {
      art: "kandidat",
      an: "dj",
      von: "phone",
      spieler: "Mia",
      versuch: "v1",
      kandidat: { candidate: "vor-angebot" },
    },
  });
  raum.nachrichtSchicken({
    art: "buzzer-ton",
    signal: { ...angebot, an: "dj", von: "phone" },
  });
  await ruhe();
  expect(verbindung.remoteDescription).toEqual(angebot.sdp);
  expect(verbindung.kandidaten).toEqual([{ candidate: "vor-angebot" }]);
  expect(raum.gesendet.at(-1)).toMatchObject({
    art: "buzzer-ton",
    signal: { art: "antwort", an: "phone", von: "dj", spieler: "Mia" },
  });
  const beiSpur = verbindung.ontrack as
    ((event: { streams: MediaStream[] }) => void) | null;
  beiSpur?.({ streams: [strom] });
  expect(beiStrom).toHaveBeenLastCalledWith("Mia", strom);
  beenden();
  expect(verbindung.geschlossen).toBe(true);
  expect(beiStrom).toHaveBeenLastCalledWith("Mia", null);
});

test("Antwort-Ton-Empfänger meldet, ob die Verbindung steht oder scheitert", async () => {
  const raum = nachgebauterRaum();
  const { neu, alle } = verbindungsFabrik();
  const beiZustand = vi.fn<(zustand: RTCPeerConnectionState) => void>();
  const beenden = antwortTonEmpfangen(
    raum.oeffnen("ABCD", "tisch-1"),
    "tisch-1",
    () => "Mia",
    vi.fn(),
    neu,
    vi.fn(),
    beiZustand,
  );
  raum.nachrichtSchicken({ art: "buzzer-ton", signal: angebot });
  await ruhe();
  // Das Angebot allein heißt noch nicht, dass Ton ankommt.
  expect(beiZustand).not.toHaveBeenCalled();
  alle[0].zustand("connected");
  expect(beiZustand).toHaveBeenLastCalledWith("connected");
  alle[0].zustand("failed");
  expect(beiZustand).toHaveBeenLastCalledWith("failed");
  beenden();
});
