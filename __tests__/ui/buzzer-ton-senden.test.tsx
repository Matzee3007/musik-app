import { StrictMode } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import BuzzerTonSenden from "@/app/ui/buzzer-ton-senden";
import { nachgebauterRaum } from "../hilfen/raum-kanal";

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
        aufnehmen
      />
    </StrictMode>,
  );

  expect(startZustaende).toEqual([["live"], ["live"]]);
  expect(spur.readyState).toBe("live");
});
