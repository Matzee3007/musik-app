// Anbindung des Spotify Web Playback SDK: Der Browser des Tisches wird ein Spotify-Gerät.
// Nur diese Datei kennt das SDK, alles andere nutzt den Abspieler.
import { SpotifyFehler, type Abruf } from "@/lib/spotify/abruf";
import { trackAbspielen } from "@/lib/spotify/abspielen";

const SDK = "https://sdk.scdn.co/spotify-player.js";

// Eigene schmale Typen statt @types/spotify-web-playback-sdk: nur was wir benutzen.
type SpotifyPlayer = {
  addListener(
    ereignis: string,
    hoerer: (daten: { device_id: string; message: string }) => void,
  ): boolean;
  connect(): Promise<boolean>;
  disconnect(): void;
  activateElement(): Promise<void>;
  pause(): Promise<void>;
  resume(): Promise<void>;
  seek(positionMs: number): Promise<void>;
};

declare global {
  interface Window {
    onSpotifyWebPlaybackSDKReady?: () => void;
    Spotify?: {
      Player: new (optionen: {
        name: string;
        getOAuthToken: (cb: (token: string) => void) => void;
      }) => SpotifyPlayer;
    };
  }
}

// Was Tisch und Spiel vom Player brauchen. Tests setzen einen nachgebauten ein.
export type Abspieler = {
  // Muss in einem Klick laufen, sonst lässt der Browser keinen Ton zu.
  aktivieren(): Promise<void>;
  abspielen(trackId: string): Promise<void>;
  pausieren(): Promise<void>;
  fortsetzen(): Promise<void>;
  vonVorn(): Promise<void>;
  // Das Spiel gibt den Player ab: Die Musik hört auf, das Gerät bleibt für das nächste Spiel.
  trennen(): void;
};

// Meldung für den DJ, wenn der Browser kein Spotify-Gerät werden kann. Das Spiel geht dann ohne Musik.
export class PlayerFehler extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PlayerFehler";
  }
}

const FEHLER: Record<string, string> = {
  account_error: "Spotify Premium nötig.",
  initialization_error: "Dieser Browser kann Spotify nicht abspielen.",
  authentication_error: "Spotify-Anmeldung abgelaufen.",
};

// So lange wartet das neue Verbinden auf das Gerät.
const NEU_VERBINDEN_MS = 5_000;
// Pause vor jedem neuen Versuch, wenn Spotify das Gerät nicht findet.
const PAUSE_MS = 1_000;

const warteMs = (ms: number) =>
  new Promise<void>((fertig) => setTimeout(fertig, ms));

let sdk: Promise<void> | null = null;

// Lädt das Skript von Spotify genau einmal. Fertig ist es, wenn es onSpotifyWebPlaybackSDKReady aufruft.
export function sdkLaden(): Promise<void> {
  sdk ??= new Promise((fertig) => {
    window.onSpotifyWebPlaybackSDKReady = fertig;
    const skript = document.createElement("script");
    skript.src = SDK;
    document.body.appendChild(skript);
  });
  return sdk;
}

type Verbindung = {
  tokenHolen: () => Promise<string>;
  abruf?: Abruf;
  // Tests setzen eine Pause ohne Wartezeit ein.
  warten?: (ms: number) => Promise<void>;
};
type Geraet = { abspieler: Abspieler; abmelden: () => void };

let geraet: Promise<Geraet> | null = null;

// Verbindet den Browser als Gerät "Musik-App Tisch" und wartet, bis Spotify es meldet. Nur eins je Seite, alle Spiele
// teilen es: Ein zweites fand Spotify nicht (404), bis der DJ die Seite neu lud.
export async function playerVerbinden(p: Verbindung): Promise<Abspieler> {
  const dieses = (geraet ??= geraetAnmelden(p));
  try {
    return (await dieses).abspieler;
  } catch (fehler) {
    if (geraet === dieses) geraet = null;
    throw fehler;
  }
}

// Der DJ meldet sich ab, dann soll das Gerät nicht in seinem Spotify stehen bleiben.
export async function geraetAbmelden(): Promise<void> {
  const altes = geraet;
  geraet = null;
  // Ist das Verbinden gescheitert, gibt es nichts abzumelden.
  (await altes?.catch(() => null))?.abmelden();
}

async function geraetAnmelden(p: Verbindung): Promise<Geraet> {
  const { warten = warteMs } = p;
  await sdkLaden();
  const player = new window.Spotify!.Player({
    name: "Musik-App Tisch",
    getOAuthToken: (cb) => {
      // Kein Token (z. B. kein Netz nach dem Ruhezustand): Das SDK bekommt keins. Den Fehler meldet
      // abspielen, das sein Token selbst holt.
      p.tokenHolen().then(cb, () => {});
    },
  });
  // Das Gerät kann sich später mit neuer Nummer melden, es gilt immer die letzte.
  let deviceId = "";
  let beiBereit = () => {};
  await new Promise<void>((bereit, abgelehnt) => {
    beiBereit = bereit;
    player.addListener("ready", ({ device_id }) => {
      deviceId = device_id;
      beiBereit();
    });
    for (const [ereignis, meldung] of Object.entries(FEHLER)) {
      player.addListener(ereignis, () => abgelehnt(new PlayerFehler(meldung)));
    }
    player.connect();
  });

  async function neuVerbinden() {
    const bereit = new Promise<void>((fertig) => {
      beiBereit = fertig;
      setTimeout(fertig, NEU_VERBINDEN_MS);
    });
    player.disconnect();
    await player.connect();
    await bereit;
  }

  // Zählt jeden Start. Ein neuer Song oder das Trennen beendet die Versuche für den alten.
  let start = 0;
  let gespielt = false;
  async function abspielen(trackId: string) {
    gespielt = true;
    const nr = ++start;
    for (let versuch = 1; ; versuch++) {
      const accessToken = await p.tokenHolen();
      if (nr !== start) return;
      try {
        return await trackAbspielen(
          { deviceId, trackId, accessToken },
          p.abruf,
        );
      } catch (fehler) {
        if (nr !== start) return;
        // 404: Spotify kennt das Gerät noch nicht oder nicht mehr, z. B. nach langem Vorbereiten im Hintergrund.
        const geraetFehlt =
          fehler instanceof SpotifyFehler && fehler.status === 404;
        if (!geraetFehlt || versuch === 4) throw fehler;
      }
      if (versuch === 2) await neuVerbinden();
      else await warten(PAUSE_MS);
      if (nr !== start) return;
    }
  }

  const abspieler: Abspieler = {
    aktivieren: () => player.activateElement(),
    pausieren: () => player.pause(),
    fortsetzen: () => player.resume(),
    vonVorn: async () => {
      await player.seek(0);
      await player.resume();
    },
    trennen: () => {
      start++;
      // Scheitert das Pausieren, ist das Gerät schon weg und die Musik aus.
      if (gespielt) player.pause().catch(() => {});
      gespielt = false;
    },
    abspielen,
  };
  return {
    abspieler,
    abmelden: () => {
      start++;
      player.disconnect();
    },
  };
}
