import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import BuzzerTonEmpfang from "@/app/ui/buzzer-ton-empfang";
import { nachgebauterRaum } from "../hilfen/raum-kanal";
import { verbindungsFabrik } from "../hilfen/verbindung";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function vergehen(ms: number) {
  await act(() => vi.advanceTimersByTimeAsync(ms));
}

// Der Tisch wartet auf die Antwort von Mia.
function empfangen() {
  const { neu, alle } = verbindungsFabrik();
  vi.stubGlobal("RTCPeerConnection", function () {
    return neu();
  });
  const raum = nachgebauterRaum();
  const onKeinTon = vi.fn();
  render(
    <BuzzerTonEmpfang
      kanal={raum.oeffnen("ABCD", "t")}
      ich="t"
      antworter="Mia"
      aufnehmen
      onKeinTon={onKeinTon}
    />,
  );
  async function angebot() {
    act(() =>
      raum.nachrichtSchicken({
        art: "buzzer-ton",
        signal: {
          art: "angebot",
          an: "t",
          von: "handy",
          spieler: "Mia",
          versuch: "v1",
          sdp: { type: "offer", sdp: "angebot" },
        },
      }),
    );
    await vergehen(0);
    return alle[0];
  }
  return { onKeinTon, angebot };
}

test("kommt nach 10 Sekunden kein Angebot, meldet der Empfang: kein Ton", async () => {
  const { onKeinTon } = empfangen();
  await vergehen(9_900);
  expect(onKeinTon).not.toHaveBeenCalled();
  await vergehen(100);
  expect(onKeinTon).toHaveBeenCalledTimes(1);
});

test("ein Angebot ohne Verbindung zählt nicht als Ton", async () => {
  const { onKeinTon, angebot } = empfangen();
  await angebot();
  await vergehen(10_000);
  expect(onKeinTon).toHaveBeenCalledTimes(1);
});

test("scheitert die Verbindung, kommt die Meldung sofort und nur einmal", async () => {
  const { onKeinTon, angebot } = empfangen();
  const verbindung = await angebot();
  act(() => verbindung.zustand("failed"));
  expect(onKeinTon).toHaveBeenCalledTimes(1);
  await vergehen(10_000);
  expect(onKeinTon).toHaveBeenCalledTimes(1);
});

test("steht die Verbindung, darf die Antwort länger als 10 Sekunden dauern", async () => {
  const { onKeinTon, angebot } = empfangen();
  const verbindung = await angebot();
  act(() => verbindung.zustand("connected"));
  await vergehen(60_000);
  expect(onKeinTon).not.toHaveBeenCalled();
});
