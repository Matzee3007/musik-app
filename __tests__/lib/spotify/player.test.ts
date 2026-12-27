import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Abruf } from "@/lib/spotify/abruf";

const SDK = "https://sdk.scdn.co/spotify-player.js";

// Jeder Test lädt player.ts frisch, weil sdkLaden sein Ergebnis für das ganze Modul merkt.
async function player() {
  return import("@/lib/spotify/player");
}

beforeEach(() => {
  vi.resetModules();
});

afterEach(() => {
  NachgebauterPlayer.meldung = ["ready", { device_id: "d1" }];
  NachgebauterPlayer.anzahl = 0;
  delete window.Spotify;
  delete window.onSpotifyWebPlaybackSDKReady;
  document.querySelectorAll("script").forEach((s) => s.remove());
});

// Nachgebauter Spotify.Player: meldet beim Verbinden das Ereignis aus `meldung`.
class NachgebauterPlayer {
  static letzter: NachgebauterPlayer;
  static anzahl = 0;
  static meldung: [string, object] = ["ready", { device_id: "d1" }];
  hoerer: Record<string, (daten: object) => void> = {};
  aufrufe: string[] = [];
  constructor(
    public optionen: {
      name: string;
      getOAuthToken: (cb: (token: string) => void) => void;
    },
  ) {
    NachgebauterPlayer.letzter = this;
    NachgebauterPlayer.anzahl++;
  }
  addListener(ereignis: string, f: (daten: object) => void) {
    this.hoerer[ereignis] = f;
    return true;
  }
  async connect() {
    const [ereignis, daten] = NachgebauterPlayer.meldung;
    queueMicrotask(() => this.hoerer[ereignis]?.(daten));
    return true;
  }
  async activateElement() {
    this.aufrufe.push("activateElement");
  }
  async pause() {
    this.aufrufe.push("pause");
  }
  async resume() {
    this.aufrufe.push("resume");
  }
  async seek(ms: number) {
    this.aufrufe.push(`seek ${ms}`);
  }
  disconnect() {
    this.aufrufe.push("disconnect");
  }
}

test("sdkLaden fügt das Skript nur einmal ein und wartet auf das SDK", async () => {
  const { sdkLaden } = await player();
  let fertig = false;
  const beide = Promise.all([sdkLaden(), sdkLaden()]).then(() => {
    fertig = true;
  });
  expect(document.querySelectorAll(`script[src="${SDK}"]`)).toHaveLength(1);
  await Promise.resolve();
  expect(fertig).toBe(false);
  window.onSpotifyWebPlaybackSDKReady!();
  await beide;
  expect(fertig).toBe(true);
});

test("playerVerbinden wartet auf das Gerät und spielt Songs dort ab", async () => {
  const { playerVerbinden, sdkLaden } = await player();
  const geladen = sdkLaden();
  window.Spotify = { Player: NachgebauterPlayer } as never;
  window.onSpotifyWebPlaybackSDKReady!();
  await geladen;
  const abruf = vi.fn<Abruf>(async () => new Response(null, { status: 204 }));
  const abspieler = await playerVerbinden({
    tokenHolen: async () => "a1",
    abruf,
  });
  expect(NachgebauterPlayer.letzter.optionen.name).toBe("Musik-App Tisch");
  const token = await new Promise((fertig) =>
    NachgebauterPlayer.letzter.optionen.getOAuthToken(fertig),
  );
  expect(token).toBe("a1");
  await abspieler.abspielen("t1");
  expect(abruf.mock.calls[0][0]).toBe(
    "https://api.spotify.com/v1/me/player/play?device_id=d1",
  );
});

async function verbindenMit(meldung: [string, object]) {
  const { playerVerbinden, sdkLaden } = await player();
  const geladen = sdkLaden();
  window.Spotify = { Player: NachgebauterPlayer } as never;
  window.onSpotifyWebPlaybackSDKReady!();
  await geladen;
  NachgebauterPlayer.meldung = meldung;
  return playerVerbinden({ tokenHolen: async () => "a1" });
}

test.each([
  ["account_error", "Spotify Premium nötig."],
  ["initialization_error", "Dieser Browser kann Spotify nicht abspielen."],
  ["authentication_error", "Spotify-Anmeldung abgelaufen."],
])("%s ergibt eine Meldung für den DJ", async (ereignis, meldung) => {
  const { PlayerFehler } = await player();
  const verbinden = verbindenMit([ereignis, { message: "intern" }]);
  await expect(verbinden).rejects.toThrow(meldung);
  await expect(verbinden).rejects.toBeInstanceOf(PlayerFehler);
});

test("der Abspieler steuert den Player, von vorn heißt an den Anfang und weiter", async () => {
  const abspieler = await verbindenMit(["ready", { device_id: "d1" }]);
  await abspieler.aktivieren();
  await abspieler.pausieren();
  await abspieler.fortsetzen();
  await abspieler.vonVorn();
  expect(NachgebauterPlayer.letzter.aufrufe).toEqual([
    "activateElement",
    "pause",
    "resume",
    "seek 0",
    "resume",
  ]);
});

test("scheitert das Token für das SDK (z. B. kein Netz), bleibt der Fehler nicht unbehandelt", async () => {
  const { playerVerbinden, sdkLaden } = await player();
  const geladen = sdkLaden();
  window.Spotify = { Player: NachgebauterPlayer } as never;
  window.onSpotifyWebPlaybackSDKReady!();
  await geladen;
  await playerVerbinden({
    tokenHolen: async () => {
      throw new TypeError("Failed to fetch");
    },
  });
  const cb = vi.fn();
  NachgebauterPlayer.letzter.optionen.getOAuthToken(cb);
  await new Promise((fertig) => setTimeout(fertig));
  expect(cb).not.toHaveBeenCalled();
});

// Fund bei der Abnahme: Nach langem Vorbereiten kannte Spotify das Gerät nicht mehr (404).
async function mitAntworten(...status: number[]) {
  const { playerVerbinden, sdkLaden } = await player();
  const geladen = sdkLaden();
  window.Spotify = { Player: NachgebauterPlayer } as never;
  window.onSpotifyWebPlaybackSDKReady!();
  await geladen;
  const abruf = vi.fn<Abruf>(async () => {
    const naechster = status.length > 1 ? status.shift()! : status[0];
    return new Response(naechster === 204 ? null : "{}", { status: naechster });
  });
  const warten = vi.fn(async () => {});
  const abspieler = await playerVerbinden({
    tokenHolen: async () => "a1",
    abruf,
    warten,
  });
  const geraete = () =>
    abruf.mock.calls.map(([url]) => url.split("device_id=")[1]);
  return { abspieler, geraete, warten, sdk: NachgebauterPlayer.letzter };
}

test("meldet sich das Gerät mit neuer Nummer, spielt der nächste Song dort", async () => {
  const { abspieler, geraete, sdk } = await mitAntworten(204);
  sdk.hoerer.ready({ device_id: "d2" });
  await abspieler.abspielen("t1");
  expect(geraete()).toEqual(["d2"]);
});

test("kennt Spotify das Gerät noch nicht, hilft ein zweiter Versuch", async () => {
  const { abspieler, geraete, sdk } = await mitAntworten(404, 204);
  await abspieler.abspielen("t1");
  expect(geraete()).toEqual(["d1", "d1"]);
  expect(sdk.aufrufe).toEqual([]);
});

test("ist das Gerät weg, verbindet die App neu und startet den Song dort", async () => {
  const { abspieler, geraete, sdk } = await mitAntworten(404, 404, 204);
  NachgebauterPlayer.meldung = ["ready", { device_id: "d2" }];
  await abspieler.abspielen("t1");
  expect(geraete()).toEqual(["d1", "d1", "d2"]);
  expect(sdk.aufrufe).toEqual(["disconnect"]);
});

test("hilft auch das neue Verbinden nicht, bleibt es beim Fehler 404", async () => {
  const { abspieler, geraete } = await mitAntworten(404);
  await expect(abspieler.abspielen("t1")).rejects.toMatchObject({
    status: 404,
  });
  expect(geraete()).toHaveLength(4);
});

test("andere Fehler versucht die App nicht neu", async () => {
  const { abspieler, geraete } = await mitAntworten(429);
  await expect(abspieler.abspielen("t1")).rejects.toMatchObject({
    status: 429,
  });
  expect(geraete()).toHaveLength(1);
});

test("nach dem nächsten Song oder dem Trennen startet kein alter Song mehr", async () => {
  const { abspieler, geraete, warten } = await mitAntworten(404, 204);
  warten.mockImplementationOnce(async () => {
    await abspieler.abspielen("t2");
  });
  await abspieler.abspielen("t1");
  expect(geraete()).toHaveLength(2);

  // Eine frische Seite, sonst teilten sich beide das Gerät.
  vi.resetModules();
  const zweiter = await mitAntworten(404, 204);
  zweiter.warten.mockImplementationOnce(async () => {
    zweiter.abspieler.trennen();
  });
  await zweiter.abspieler.abspielen("t1");
  expect(zweiter.geraete()).toHaveLength(1);
});

// Fund bei der Abnahme: Das zweite Gerät auf derselben Seite fand Spotify nicht (404), erst nach dem Neuladen.
test("das nächste Spiel nutzt dasselbe Gerät, dazwischen ist nur die Musik aus", async () => {
  const { abspieler, geraete, sdk } = await mitAntworten(204);
  await abspieler.abspielen("t1");
  abspieler.trennen();
  expect(sdk.aufrufe).toEqual(["pause"]);
  const { playerVerbinden } = await player();
  const naechster = await playerVerbinden({ tokenHolen: async () => "a1" });
  await naechster.abspielen("t2");
  expect(NachgebauterPlayer.anzahl).toBe(1);
  expect(geraete()).toEqual(["d1", "d1"]);
});

test("ohne gespielten Song pausiert das Trennen nichts", async () => {
  const { abspieler, sdk } = await mitAntworten(204);
  abspieler.trennen();
  expect(sdk.aufrufe).toEqual([]);
});

test("nach einem gescheiterten Verbinden klappt der nächste Versuch", async () => {
  await expect(
    verbindenMit(["account_error", { message: "intern" }]),
  ).rejects.toThrow("Spotify Premium nötig.");
  NachgebauterPlayer.meldung = ["ready", { device_id: "d1" }];
  const { playerVerbinden } = await player();
  await playerVerbinden({ tokenHolen: async () => "a1" });
  expect(NachgebauterPlayer.anzahl).toBe(2);
});

test("beim Abmelden verschwindet das Gerät aus Spotify", async () => {
  const { sdk } = await mitAntworten(204);
  const { geraetAbmelden, playerVerbinden } = await player();
  await geraetAbmelden();
  expect(sdk.aufrufe).toEqual(["disconnect"]);
  await playerVerbinden({ tokenHolen: async () => "a1" });
  expect(NachgebauterPlayer.anzahl).toBe(2);
});
