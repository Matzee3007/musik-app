import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { nachgebauterRaum } from "../hilfen/raum-kanal";
import SpielAnsicht from "@/app/ui/spiel-ansicht";
import { antwortPruefen } from "@/lib/ki/antwort-pruefen";
import type { TischStand } from "@/lib/raum/stand";
import { SONGLISTE } from "@/lib/songliste";
import type { Abspieler } from "@/lib/spotify/player";

vi.mock("@/lib/ki/antwort-pruefen", () => ({ antwortPruefen: vi.fn() }));
// Statt WebRTC und Aufnahme: Der Knopf liefert die fertige Aufnahme des Antworters.
vi.mock("@/app/ui/buzzer-ton-empfang", () => ({
  default: ({
    onAudio,
    onKeinTon,
  }: {
    onAudio?: (audio: Blob) => void;
    onKeinTon?: () => void;
  }) => (
    <>
      <button onClick={() => onAudio?.(new Blob(["ton"]))}>Aufnahme da</button>
      <button onClick={onKeinTon}>Kein Ton</button>
    </>
  ),
}));

type Ergebnis = Awaited<ReturnType<typeof antwortPruefen>>;

let abspieler: { [K in keyof Abspieler]: ReturnType<typeof vi.fn> };
// Je Aufruf der KI-Prüfung: Der Test bestimmt, wann und wie sie endet.
let pruefungen: PromiseWithResolvers<Ergebnis>[];

beforeEach(() => {
  vi.useFakeTimers();
  abspieler = {
    aktivieren: vi.fn(async () => {}),
    abspielen: vi.fn(async () => {}),
    pausieren: vi.fn(async () => {}),
    fortsetzen: vi.fn(async () => {}),
    vonVorn: vi.fn(async () => {}),
    trennen: vi.fn(),
  };
  pruefungen = [];
  vi.mocked(antwortPruefen).mockImplementation(() => {
    const pruefung = Promise.withResolvers<Ergebnis>();
    pruefungen.push(pruefung);
    return pruefung.promise;
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function klick(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}

function radSteht() {
  fireEvent.transitionEnd(screen.getByRole("img", { name: "Rad" }));
}

async function vergehen(ms: number) {
  await act(() => vi.advanceTimersByTimeAsync(ms));
}

function spielen() {
  const raum = nachgebauterRaum();
  const onStand = vi.fn<(stand: TischStand | null) => void>();
  render(
    <SpielAnsicht
      songs={SONGLISTE.slice(0, 5)}
      zufall={() => 0}
      modus="buzzer"
      abspieler={abspieler as unknown as Abspieler}
      raum={{
        kanal: raum.oeffnen("ABCD", "t"),
        onStand,
        code: "ABCD",
        spieler: [],
        staende: {},
        fehler: null,
      }}
    />,
  );
  klick("Rad drehen");
  return {
    stand: () => onStand.mock.lastCall![0]!.buzzer,
    buzzern: (spieler: string, runde = 1) =>
      act(() => raum.nachrichtSchicken({ art: "buzzer", spieler, runde })),
  };
}

test("solange das Rad dreht, ist der Buzzer zu", async () => {
  const { stand, buzzern } = spielen();
  await buzzern("Mia");
  expect(stand()).toMatchObject({ phase: "rad", antworter: null });
  radSteht();
  expect(stand()).toMatchObject({ phase: "laeuft" });
  await buzzern("Mia");
  expect(stand()).toMatchObject({ phase: "antwort", antworter: "Mia" });
});

test.each(["Urteil", "Fehler"])(
  "ein spätes KI-%s aus der alten Runde trifft den neuen Antworter nicht",
  async (art) => {
    const { stand, buzzern } = spielen();
    radSteht();
    await buzzern("Mia");
    klick("Aufnahme da");
    klick("Lösung anzeigen");
    klick("Nächste Runde");
    radSteht();
    await buzzern("Ben", 2);
    await act(async () => {
      if (art === "Urteil")
        pruefungen[0].resolve({ urteil: "richtig", transkript: "alt" });
      else pruefungen[0].reject(new Error("Modell fehlt"));
    });
    expect(stand()).toMatchObject({ phase: "antwort", antworter: "Ben" });
    expect(screen.queryByText(/Erkannt|KI konnte/)).toBeNull();
  },
);

test("nach der richtigen Antwort läuft Weiterhören ohne Ende", async () => {
  const { stand, buzzern } = spielen();
  radSteht();
  await vergehen(10_000);
  await buzzern("Mia");
  klick("Aufnahme da");
  await act(async () =>
    pruefungen[0].resolve({ urteil: "richtig", transkript: "ja" }),
  );
  const pausen = abspieler.pausieren.mock.calls.length;
  klick("Weiterhören");
  await vergehen(60_000);
  expect(abspieler.pausieren).toHaveBeenCalledTimes(pausen);
  expect(stand()).toMatchObject({ phase: "aufgeloest", gewinner: "Mia" });
  expect(
    screen.getByText("Mia hat zuerst gebuzzert und lag richtig."),
  ).toBeDefined();
});

test("während der Antwort und nach 30 Sekunden lässt sich der Song nicht starten", async () => {
  const { stand, buzzern } = spielen();
  radSteht();
  await vergehen(10_000);
  await buzzern("Mia");
  expect(screen.queryByRole("button", { name: "Nochmal" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Weiterhören" })).toBeNull();
  klick("Aufnahme da");
  await act(async () =>
    pruefungen[0].resolve({ urteil: "falsch", transkript: "nein" }),
  );
  await vergehen(20_000);
  expect(stand()).toMatchObject({ phase: "beendet" });
  expect(screen.queryByRole("button", { name: "Nochmal" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Weiterhören" })).toBeNull();
});

test("Nochmal nach dem Anhalten spielt nur die restliche Zeit", async () => {
  const { stand } = spielen();
  radSteht();
  await vergehen(10_000);
  klick("Pause");
  klick("Nochmal");
  await vergehen(19_000);
  expect(stand()).toMatchObject({ phase: "laeuft" });
  await vergehen(1_000);
  expect(stand()).toMatchObject({ phase: "beendet", spielzeitMs: 30_000 });
  expect(abspieler.pausieren).toHaveBeenCalledTimes(2);
});

test("fünf Buzzer nach je 2,9 Sekunden: Der Song läuft zusammen genau 30 Sekunden", async () => {
  const { stand, buzzern } = spielen();
  radSteht();
  for (let i = 0; i < 5; i++) {
    await vergehen(2_900);
    await buzzern("Mia");
    klick("Aufnahme da");
    await act(async () =>
      pruefungen[i].resolve({ urteil: "falsch", transkript: "nein" }),
    );
  }
  expect(stand()).toMatchObject({ phase: "laeuft", spielzeitMs: 14_500 });
  await vergehen(15_400);
  expect(stand()).toMatchObject({ phase: "laeuft" });
  await vergehen(100);
  expect(stand()).toMatchObject({ phase: "beendet", spielzeitMs: 30_000 });
});

test("Anhalten und Nochmal zählen die angebrochene Sekunde mit", async () => {
  const { stand } = spielen();
  radSteht();
  await vergehen(2_900);
  klick("Pause");
  expect(stand()).toMatchObject({ spielzeitMs: 2_900 });
  klick("Nochmal");
  await vergehen(2_900);
  klick("Pause");
  klick("Nochmal");
  await vergehen(24_100);
  expect(stand()).toMatchObject({ phase: "laeuft" });
  await vergehen(100);
  expect(stand()).toMatchObject({ phase: "beendet", spielzeitMs: 30_000 });
});

test("kommt kein Ton an, sagt der Tisch es und die Gruppe entscheidet", async () => {
  const { stand, buzzern } = spielen();
  radSteht();
  await buzzern("Mia");
  klick("Kein Ton");
  expect(stand()).toMatchObject({ phase: "strittig", antworter: "Mia" });
  expect(
    screen.getByText("Von Mia kommt kein Ton an. Die Gruppe entscheidet."),
  ).toBeDefined();
  klick("Falsch");
  expect(stand()).toMatchObject({ phase: "laeuft", antworter: null });
});

test("lädt das Sprachmodell nicht, sagt der Tisch es und die Gruppe entscheidet", async () => {
  const { stand, buzzern } = spielen();
  radSteht();
  await buzzern("Mia");
  klick("Aufnahme da");
  await act(async () => pruefungen[0].reject(new Error("Modell fehlt")));
  expect(stand()).toMatchObject({ phase: "strittig", antworter: "Mia" });
  expect(
    screen.getByText(/Die KI konnte die Antwort nicht prüfen/),
  ).toBeDefined();
});

test("nach der Auflösung hakt nur der Gewinner ab, ohne Gewinner niemand", async () => {
  const { buzzern } = spielen();
  radSteht();
  klick("Lösung anzeigen");
  expect(screen.getByText("Niemand lag richtig.")).toBeDefined();
  expect(screen.queryByText(/Wer richtig lag|Richtig\? Hake/)).toBeNull();
  klick("Nächste Runde");
  radSteht();
  await buzzern("Mia", 2);
  klick("Aufnahme da");
  await act(async () =>
    pruefungen[0].resolve({ urteil: "richtig", transkript: "ja" }),
  );
  expect(
    screen.getByText("Mia hat zuerst gebuzzert und lag richtig."),
  ).toBeDefined();
  expect(screen.queryByText(/Wer richtig lag|Richtig\? Hake/)).toBeNull();
});

test("hängt die KI, entscheidet nach 60 Sekunden die Gruppe", async () => {
  const { stand, buzzern } = spielen();
  radSteht();
  await buzzern("Mia");
  klick("Aufnahme da");
  await vergehen(59_900);
  expect(stand()).toMatchObject({ phase: "antwort", antworter: "Mia" });
  await vergehen(100);
  expect(stand()).toMatchObject({ phase: "strittig", antworter: "Mia" });
  const meldung = /Die KI konnte die Antwort nicht prüfen/;
  expect(screen.getByText(meldung)).toBeDefined();
  // Wird die KI doch noch fertig, ändert das nichts mehr.
  const fortschritt = vi.mocked(antwortPruefen).mock.lastCall![3]!;
  await act(async () => {
    fortschritt("antwort");
    pruefungen[0].resolve({ urteil: "richtig", transkript: "spät" });
  });
  expect(stand()).toMatchObject({ phase: "strittig", antworter: "Mia" });
  expect(screen.getByText(meldung)).toBeDefined();
});

test("nach einer falschen Antwort bleibt die Lösung verborgen, ein anderer darf buzzern", async () => {
  const { stand, buzzern } = spielen();
  radSteht();
  await buzzern("Mia");
  klick("Aufnahme da");
  await act(async () =>
    pruefungen[0].resolve({ urteil: "falsch", transkript: "nein" }),
  );
  expect(screen.queryByRole("img", { name: /^Cover/ })).toBeNull();
  for (const { titel, interpret } of SONGLISTE.slice(0, 5)) {
    expect(document.body.textContent).not.toContain(titel);
    expect(document.body.textContent).not.toContain(interpret);
  }
  await buzzern("Ben");
  expect(stand()).toMatchObject({ phase: "antwort", antworter: "Ben" });
});

test("strittig: Die Gruppe entscheidet am Tisch, die Lösung geht trotzdem", async () => {
  const { stand, buzzern } = spielen();
  radSteht();
  await buzzern("Mia");
  expect(screen.getByRole("heading", { name: "Mia" })).toBeDefined();
  expect(screen.getByText("buzzert und spricht.")).toBeDefined();
  klick("Aufnahme da");
  await act(async () =>
    pruefungen[0].resolve({ urteil: "strittig", transkript: "Kwien" }),
  );
  expect(screen.getByText("War die Antwort richtig?")).toBeDefined();
  expect(
    screen.getByText("Die Gruppe entscheidet. Erkannt: „Kwien“"),
  ).toBeDefined();
  expect(screen.getByRole("button", { name: "Lösung anzeigen" })).toBeDefined();
  klick("Richtig");
  expect(stand()).toMatchObject({ phase: "aufgeloest", gewinner: "Mia" });
});

// Fund aus dem Review von PR 148.
test("eine neue Runde zeigt nicht mehr, was die KI in der letzten erkannt hat", async () => {
  const { buzzern } = spielen();
  radSteht();
  await buzzern("Mia");
  klick("Aufnahme da");
  await act(async () =>
    pruefungen[0].resolve({ urteil: "richtig", transkript: "Queen" }),
  );
  klick("Nächste Runde");
  radSteht();
  expect(screen.queryByText(/Erkannt/)).toBeNull();
  expect(
    screen.getByText("Wer zuerst am Handy buzzert, antwortet laut."),
  ).toBeDefined();
});
