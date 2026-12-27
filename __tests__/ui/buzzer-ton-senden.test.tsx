import { StrictMode } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import BuzzerTonSenden from "@/app/ui/buzzer-ton-senden";
import { nachgebauterRaum } from "../hilfen/raum-kanal";
import { ruhe, verbindungsFabrik } from "../hilfen/verbindung";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test("hält das Mikrofon bei der StrictMode-Wiederholung des Effects aktiv", () => {
  function neueSpur() {
    let zustand: MediaStreamTrackState = "live";
    return {
      get readyState() {
        return zustand;
      },
      stop() {
        zustand = "ended";
      },
    } as MediaStreamTrack;
  }
  function neuerStrom(spur: MediaStreamTrack): MediaStream {
    return {
      getAudioTracks: () => [spur],
      getTracks: () => [spur],
      clone: () => neuerStrom(neueSpur()),
    } as unknown as MediaStream;
  }
  const spur = neueSpur();
  const strom = neuerStrom(spur);
  const startZustaende: MediaStreamTrackState[][] = [];

  class TestRecorder {
    state: RecordingState = "inactive";
    mimeType = "audio/webm";
    ondataavailable: ((event: BlobEvent) => void) | null = null;
    onstop: ((event: Event) => void) | null = null;

    constructor(private readonly quellstrom: MediaStream) {}

    start() {
      startZustaende.push(
        this.quellstrom
          .getAudioTracks()
          .map((audioSpur) => audioSpur.readyState),
      );
      this.state = "recording";
    }

    stop() {
      this.state = "inactive";
      this.onstop?.(new Event("stop"));
    }
  }

  vi.stubGlobal("MediaRecorder", TestRecorder);

  render(
    <StrictMode>
      <BuzzerTonSenden
        kanal={nachgebauterRaum().oeffnen("ABCD", "t")}
        ich="t"
        spieler="Anna"
        strom={strom}
        empfaenger={[]}
        art="neben"
        aufnehmen
      />
    </StrictMode>,
  );

  expect(startZustaende).toEqual([["live"], ["live"]]);
  expect(spur.readyState).toBe("live");
});

function stummerStrom(): MediaStream {
  const spur = { stop() {} } as MediaStreamTrack;
  return {
    getAudioTracks: () => [spur],
    getTracks: () => [spur],
  } as unknown as MediaStream;
}

// Der Empfänger merkt am gestoppten Mikrofon nichts: Ohne "ende" nimmt der DJ endlos Stille auf.
test("Antwort beenden meldet dem DJ das Ende", async () => {
  const { neu, alle } = verbindungsFabrik();
  vi.stubGlobal("RTCPeerConnection", function () {
    return neu();
  });
  const raum = nachgebauterRaum();
  render(
    <BuzzerTonSenden
      kanal={raum.oeffnen("ABCD", "t")}
      ich="t"
      spieler="Anna"
      strom={stummerStrom()}
      empfaenger={["dj"]}
      art="handy"
    />,
  );
  await ruhe();
  fireEvent.click(screen.getByRole("button", { name: /^Antwort beenden/ }));
  expect(raum.gesendet.at(-1)).toMatchObject({
    art: "buzzer-ton",
    signal: { art: "ende", von: "t", spieler: "Anna" },
  });
  expect(alle[0].geschlossen).toBe(true);
});

test("ein neuer Mitspieler unterbricht die laufende Antwort nicht", async () => {
  const { neu, alle } = verbindungsFabrik();
  vi.stubGlobal("RTCPeerConnection", function () {
    return neu();
  });
  const raum = nachgebauterRaum();
  const kanal = raum.oeffnen("ABCD", "t");
  const strom = stummerStrom();
  const ansicht = (empfaenger: string[]) => (
    <BuzzerTonSenden
      kanal={kanal}
      ich="t"
      spieler="Anna"
      strom={strom}
      empfaenger={empfaenger}
      art="haupt"
    />
  );
  const { rerender } = render(ansicht(["dj"]));
  await ruhe();
  rerender(ansicht(["dj", "ben"]));
  await ruhe();
  expect(alle).toHaveLength(1);
  expect(alle[0].geschlossen).toBe(false);
});
