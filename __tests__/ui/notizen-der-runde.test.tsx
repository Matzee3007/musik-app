import { afterEach, expect, test, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { nachgebauterRaum } from "../hilfen/raum-kanal";
import { useNotizenDerRunde } from "@/app/ui/notizen-der-runde";
import type { Notiz } from "@/lib/raum/notizen";

afterEach(cleanup);

type Eingaben = Parameters<typeof useNotizenDerRunde>[0];

const offen = { nummer: 3, aufgeloest: false };
const aufgeloest = { nummer: 3, aufgeloest: true };
const annasNotiz: Notiz = {
  name: "Anna",
  spiel: "s1",
  runde: 3,
  text: "Queen",
};

// Anna am eigenen PC, Runde 3 offen, in ihrer Notizfläche steht „Queen“.
function notieren(eingaben: Partial<Omit<Eingaben, "kanal">> = {}) {
  const raum = nachgebauterRaum();
  const kanal = raum.oeffnen("ABCD", "a");
  const start: Eingaben = {
    kanal,
    name: "Anna",
    spiel: "s1",
    runde: offen,
    text: "Queen",
    an: true,
    ...eingaben,
  };
  const hook = renderHook((e: Eingaben) => useNotizenDerRunde(e), {
    initialProps: start,
  });
  const neu = (aenderung: Partial<Eingaben>) =>
    hook.rerender({ ...start, ...aenderung });
  const notizen = () =>
    raum.gesendet.flatMap((n) => (n.art === "notiz" ? [n.notiz] : []));
  return { raum, hook, neu, notizen };
}

test("schickt vor der Auflösung keinen Text", () => {
  const { raum, hook } = notieren();
  act(() => raum.nachrichtSchicken({ art: "anfrage" }));
  act(() => raum.verbundenMelden());
  expect(JSON.stringify(raum.gesendet)).not.toContain("Queen");
  expect(hook.result.current.notizen).toEqual([]);
});

test("schickt die Notiz bei der Auflösung", () => {
  const { hook, neu, notizen } = notieren({ text: "  Queen " });
  neu({ runde: aufgeloest, text: "  Queen " });
  expect(notizen()).toEqual([annasNotiz]);
  expect(hook.result.current.notizen).toEqual([annasNotiz]);
});

test("schickt keine leere Notiz", () => {
  const { hook, neu, notizen } = notieren({ text: "  " });
  neu({ runde: aufgeloest, text: "  " });
  expect(notizen()).toEqual([]);
  expect(hook.result.current.notizen).toEqual([]);
});

test("schickt nach der Auflösung keinen geänderten Text", () => {
  const { raum, hook, neu, notizen } = notieren();
  neu({ runde: aufgeloest });
  neu({ runde: aufgeloest, text: "Freddie" });
  act(() => raum.nachrichtSchicken({ art: "anfrage" }));
  expect(notizen().map((n) => n.text)).toEqual(["Queen", "Queen"]);
  expect(hook.result.current.notizen).toEqual([annasNotiz]);
});

test("schickt die Notiz auf Anfrage noch einmal", () => {
  const { raum, neu, notizen } = notieren();
  neu({ runde: aufgeloest });
  act(() => raum.nachrichtSchicken({ art: "anfrage" }));
  expect(notizen()).toEqual([annasNotiz, annasNotiz]);
});

test("schickt die Notiz nach einem Wiederbeitritt noch einmal", () => {
  const { raum, neu, notizen } = notieren();
  neu({ runde: aufgeloest });
  act(() => raum.verbundenMelden());
  expect(notizen()).toEqual([annasNotiz, annasNotiz]);
});

test("sammelt fremde Notizen der Runde", () => {
  const { raum, hook, neu } = notieren();
  const ben = { ...annasNotiz, name: "Ben", text: "Bohemian" };
  // Ben bekommt die Auflösung früher als Anna: Seine Notiz wartet, bis auch Anna aufgelöst hat.
  act(() => raum.nachrichtSchicken({ art: "notiz", notiz: ben }));
  act(() =>
    raum.nachrichtSchicken({
      art: "notiz",
      notiz: { ...annasNotiz, name: "Cem", runde: 2 },
    }),
  );
  expect(hook.result.current.notizen).toEqual([]);
  neu({ runde: aufgeloest });
  expect(hook.result.current.notizen).toEqual([ben, annasNotiz]);
});

test("vergisst die Notizen bei einer neuen Runde", () => {
  const { hook, neu } = notieren();
  neu({ runde: aufgeloest });
  neu({ runde: { nummer: 4, aufgeloest: false }, text: "" });
  expect(hook.result.current.notizen).toEqual([]);
});

test("bleibt im Buzzer-Modus still", () => {
  const { raum, hook, neu, notizen } = notieren({ an: false });
  act(() =>
    raum.nachrichtSchicken({
      art: "notiz",
      notiz: { ...annasNotiz, name: "Ben" },
    }),
  );
  neu({ runde: aufgeloest, an: false });
  expect(notizen()).toEqual([]);
  expect(hook.result.current.notizen).toEqual([]);
});

test("hält die Ankunftsreihenfolge, die eigene Notiz kommt bei der Auflösung", () => {
  const { raum, hook, neu } = notieren();
  const ben = { ...annasNotiz, name: "Ben", text: "Bohemian" };
  const cem = { ...annasNotiz, name: "Cem", text: "Mercury" };
  act(() => raum.nachrichtSchicken({ art: "notiz", notiz: ben }));
  neu({ runde: aufgeloest });
  act(() => raum.nachrichtSchicken({ art: "notiz", notiz: cem }));
  expect(hook.result.current.notizen.map((n) => n.name)).toEqual([
    "Ben",
    "Anna",
    "Cem",
  ]);
});

test("zeigt einen eigenen Fehler, bis die Wiederholung klappt", async () => {
  const { raum, hook, neu } = notieren();
  raum.stoerung = "Keine Verbindung zum Raum.";
  neu({ runde: aufgeloest });
  await vi.waitFor(() =>
    expect(hook.result.current.fehler).toBe("Keine Verbindung zum Raum."),
  );
  raum.stoerung = null;
  act(() => raum.verbundenMelden());
  await vi.waitFor(() => expect(hook.result.current.fehler).toBeNull());
});

test("vergisst den Fehler in der neuen Runde", async () => {
  const { raum, hook, neu } = notieren();
  raum.stoerung = "Keine Verbindung zum Raum.";
  neu({ runde: aufgeloest });
  await vi.waitFor(() =>
    expect(hook.result.current.fehler).toBe("Keine Verbindung zum Raum."),
  );
  neu({ runde: { nummer: 4, aufgeloest: false }, text: "" });
  expect(hook.result.current.fehler).toBeNull();
});
