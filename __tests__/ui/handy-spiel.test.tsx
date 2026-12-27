import { afterEach, expect, test, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { nachgebauterRaum } from "../hilfen/raum-kanal";
import HandySpiel from "@/app/ui/handy-spiel";
import type { Karte } from "@/lib/karte";
import type { HandyKarte } from "@/lib/raum/handy-karte";
import { handyKarteSpeichern, notizenAn } from "@/lib/raum/speicher";
import type { Anwesend } from "@/lib/raum/spieler";
import type { TischStand } from "@/lib/raum/stand";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
  sessionStorage.clear();
});

// Runde 3, Titel, noch nicht aufgelöst.
const runde3: TischStand = {
  spiel: "s1",
  runde: { nummer: 3, kategorie: "titel", aufgeloest: false },
  bingo: [],
};
const aufgeloest: TischStand = {
  ...runde3,
  runde: { ...runde3.runde!, aufgeloest: true },
};

const mitTisch: Anwesend[] = [{ schluessel: "t", rolle: "tisch" }];

// Rendert das Handy von Anna, der Tisch schickt stand per Nachricht; neu() schickt einen neuen Stand.
function spielen(
  stand: TischStand | null = null,
  anwesende = mitTisch,
  name = "Anna",
) {
  const raum = nachgebauterRaum();
  const kanal = raum.oeffnen("ABCD", "a");
  const onVerlassen = vi.fn();
  render(
    <HandySpiel
      code="ABCD"
      name={name}
      kanal={kanal}
      anwesende={anwesende}
      onVerlassen={onVerlassen}
    />,
  );
  function neu(stand: TischStand) {
    act(() => raum.nachrichtSchicken({ art: "tisch", stand }));
  }
  if (stand) neu(stand);
  return { raum, neu, onVerlassen };
}

function felder() {
  return screen.getAllByRole("button", { name: /^Feld / });
}

// Abgehakte Felder sind nicht grau (sie lassen sich zurücknehmen), aber auch nicht frei.
function freieFelder() {
  return felder().filter(
    (f) =>
      !f.hasAttribute("aria-disabled") &&
      f.getAttribute("aria-pressed") !== "true",
  );
}

test("Tisch ohne Stand: Warte auf das Spiel", () => {
  spielen();
  expect(
    screen.getByRole("heading", { name: "Warte auf das Spiel" }),
  ).toBeDefined();
  expect(screen.getByText(/^Du bist im Raum ABCD als Anna\./)).toBeDefined();
  expect(screen.queryAllByRole("button", { name: /^Feld / })).toEqual([]);
});

test("ohne Tisch: Der Tisch ist gerade nicht verbunden.", () => {
  spielen(null, []);
  expect(
    screen.getByText("Der Tisch ist gerade nicht verbunden."),
  ).toBeDefined();
});

test("vor der Auflösung sind alle Felder grau", () => {
  spielen(runde3);
  expect(felder()).toHaveLength(25);
  expect(freieFelder()).toEqual([]);
});

// Das farbige Feld oben am Handy: Überschrift und Satz darunter.
function oben() {
  const titel = screen.getByRole("heading", { level: 1 });
  return [titel.textContent, titel.nextElementSibling?.textContent];
}

test("Handy sagt, was dran ist: erst raten, nach der Auflösung abhaken", () => {
  const { neu } = spielen(runde3);
  expect(oben()).toEqual(["Titel", "Hör zu und rate."]);
  neu(aufgeloest);
  expect(oben()).toEqual(["Titel", "Lagst du richtig? Tippe ein Feld."]);
  fireEvent.click(freieFelder()[0]);
  expect(oben()).toEqual(["Titel", "Nochmal tippen nimmt es zurück."]);
});

test("solange sich das Rad am Tisch dreht, verrät das Handy die Kategorie nicht", () => {
  const { neu } = spielen({ ...runde3, dreht: true });
  expect(oben()).toEqual(["Das Rad dreht sich", "Schau auf den Tisch."]);
  neu(runde3);
  expect(oben()).toEqual(["Titel", "Hör zu und rate."]);
});

test("beim Bingo eines anderen darf man in dieser Runde noch abhaken", () => {
  spielen({ ...aufgeloest, bingo: ["Ben"] });
  expect(oben()[1]).toBe(
    "Ben hat fünf in einer Reihe. Lagst du auch richtig? Tippe ein Feld.",
  );
  fireEvent.click(freieFelder()[0]);
  expect(oben()[1]).toBe(
    "Ben hat fünf in einer Reihe. Der DJ startet das nächste Spiel.",
  );
});

test("vor der ersten Runde liegt die Karte schon da", () => {
  spielen({ ...runde3, runde: null });
  expect(oben()[0]).toBe("Gleich geht es los");
  expect(felder()).toHaveLength(25);
});

test("nach der Auflösung sind nur die Felder der Kategorie frei", () => {
  spielen(aufgeloest);
  const frei = freieFelder();
  expect(frei).toHaveLength(5);
  expect(frei.every((f) => f.getAttribute("aria-label") === "Feld Titel")).toBe(
    true,
  );
});

test("im Buzzer-Modus darf nur der richtige Spieler ein Feld abhaken", () => {
  const karte: HandyKarte = {
    spiel: "s1",
    karte: Array.from({ length: 25 }, (_, index) => ({
      kategorie: index < 5 ? "titel" : "interpret",
      abgehakt: false,
    })),
    abgehakt: null,
  };
  handyKarteSpeichern(karte);
  const stand: TischStand = {
    ...aufgeloest,
    buzzer: {
      phase: "aufgeloest",
      spielzeitMs: 4_000,
      antworter: null,
      gewinner: "Anna",
    },
  };

  spielen(stand);
  expect(freieFelder()).toHaveLength(5);
  cleanup();
  localStorage.clear();

  handyKarteSpeichern(karte);
  spielen(stand, mitTisch, "Ben");
  expect(freieFelder()).toHaveLength(0);
});

const buzzer = {
  phase: "laeuft",
  spielzeitMs: 14_000,
  antworter: null,
  gewinner: null,
} as const;

test.each([
  ["Anna", "Lagst du richtig? Tippe ein Feld."],
  ["Ben", "Ben darf ein Feld abhaken."],
  [null, "Niemand lag richtig."],
])("Buzzer-Runde mit Gewinner %s: Anna liest „%s“", (gewinner, text) => {
  spielen({
    ...aufgeloest,
    buzzer: { ...buzzer, phase: "aufgeloest", gewinner },
  });
  expect(oben()).toEqual(["Titel", text]);
  expect(screen.queryByRole("button", { name: /^Buzzern/ })).toBeNull();
});

test("Buzzer am Handy: Kategorie, Zeit und Knopf, kein Notizfeld", () => {
  spielen({
    ...runde3,
    runde: { ...runde3.runde!, kategorie: "jahrPlusMinus3" },
    buzzer,
  });
  expect(oben()).toEqual(["Jahr ±3", "Hör zu. Wer zuerst buzzert, antwortet."]);
  expect(screen.getByText("0:14 von 0:30")).toBeDefined();
  expect(
    screen.getByRole<HTMLButtonElement>("button", { name: /^Buzzern/ })
      .disabled,
  ).toBe(false);
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(screen.queryByRole("button", { name: /^Notizen/ })).toBeNull();
});

test("solange das Rad dreht, verrät das Handy im Buzzer-Modus die Kategorie nicht", () => {
  spielen({ ...runde3, buzzer: { ...buzzer, phase: "rad", spielzeitMs: 0 } });
  expect(oben()[0]).toBe("Das Rad dreht sich");
  expect(
    screen.getByRole<HTMLButtonElement>("button", { name: /^Buzzern/ })
      .disabled,
  ).toBe(true);
});

test.each([
  ["antwort", "Ben", "Hör zu, was Ben sagt.", "Ben ist dran"],
  [
    "strittig",
    "Ben",
    "Die Gruppe entscheidet über die Antwort.",
    "Buzzer geschlossen",
  ],
  [
    "beendet",
    null,
    "Song beendet. Der DJ kann die Lösung zeigen.",
    "Buzzer geschlossen",
  ],
] as const)(
  "Buzzer in Phase %s sagt am Handy, was los ist",
  (phase, antworter, satz, hinweis) => {
    spielen({ ...runde3, buzzer: { ...buzzer, phase, antworter } });
    expect(oben()[1]).toBe(satz);
    const knopf = screen.getByRole<HTMLButtonElement>("button", {
      name: /^Buzzern/,
    });
    expect(knopf.disabled).toBe(true);
    expect(knopf.textContent).toContain(hinweis);
  },
);

// Entscheidung des Entwicklers zum Mock (Plan 2026-12-27, Aufgabe 3).
test("ohne Mikrofon entscheidet die Gruppe", () => {
  const { neu } = spielen({ ...runde3, buzzer });
  // jsdom kennt navigator.mediaDevices nicht, das wirft wie auf einer Seite ohne https.
  fireEvent.click(screen.getByRole("button", { name: /^Buzzern/ }));
  neu({
    ...runde3,
    buzzer: { ...buzzer, phase: "antwort", antworter: "Anna" },
  });
  expect(oben()[1]).toBe("Du bist dran.");
  expect(screen.getByRole("alert").textContent).toBe(
    "Mikrofon nicht verfügbar. Die Gruppe entscheidet.",
  );
});

// 25 Felder, davon so viele abgehakt.
const karteMit = (anzahl: number) =>
  expect.toSatisfy(
    (karte: Karte) =>
      karte.length === 25 && karte.filter((f) => f.abgehakt).length === anzahl,
  );

test("abhaken schickt den Stand per Broadcast, nicht per Presence", () => {
  const { raum } = spielen(aufgeloest);
  expect(raum.gesendet.at(-1)).toEqual({
    art: "spieler",
    name: "Anna",
    stand: { spiel: "s1", abgehakt: 0, bingo: false, karte: karteMit(0) },
  });
  fireEvent.click(freieFelder()[0]);
  expect(raum.gesendet.at(-1)).toEqual({
    art: "spieler",
    name: "Anna",
    stand: { spiel: "s1", abgehakt: 1, bingo: false, karte: karteMit(1) },
  });
  expect(raum.angemeldet).toEqual([]);
  expect(freieFelder()).toEqual([]);
});

test("fragt beim Erscheinen und nach dem Wiederbeitritt nach", () => {
  const { raum } = spielen();
  const anfragen = () =>
    raum.gesendet.filter((n) => n.art === "anfrage").length;
  expect(anfragen()).toBe(1);
  act(() => raum.verbundenMelden());
  expect(anfragen()).toBe(2);
});

test("antwortet auf eine Anfrage mit seinem Stand", () => {
  const { raum, neu } = spielen();
  // Ohne Karte gibt es noch keinen Stand.
  act(() => raum.nachrichtSchicken({ art: "anfrage" }));
  expect(raum.gesendet).toEqual([{ art: "anfrage" }]);

  neu(aufgeloest);
  raum.gesendet.length = 0;
  act(() => raum.nachrichtSchicken({ art: "anfrage" }));
  expect(raum.gesendet).toEqual([
    {
      art: "spieler",
      name: "Anna",
      stand: { spiel: "s1", abgehakt: 0, bingo: false, karte: karteMit(0) },
    },
  ]);
});

test("Tisch schickt keinen Stand: Warte auf das Spiel", () => {
  const { raum, neu } = spielen(aufgeloest);
  act(() => raum.nachrichtSchicken({ art: "tisch", stand: null }));
  expect(oben()[0]).toBe("Warte auf das Spiel");
  neu(aufgeloest);
  expect(felder()).toHaveLength(25);
});

function abgehakteFelder() {
  return felder().filter((f) => f.getAttribute("aria-pressed") === "true");
}

test("Karte und Haken überstehen das Neuladen", () => {
  spielen(aufgeloest);
  fireEvent.click(freieFelder()[0]);
  const vorher = felder().map((f) => f.getAttribute("aria-label"));
  cleanup();

  spielen(aufgeloest);
  expect(felder().map((f) => f.getAttribute("aria-label"))).toEqual(vorher);
  expect(abgehakteFelder()).toHaveLength(1);
  expect(freieFelder()).toEqual([]);
});

test("neues Spiel teilt eine neue Karte aus", () => {
  const { neu } = spielen(aufgeloest);
  fireEvent.click(freieFelder()[0]);
  neu({ ...aufgeloest, spiel: "s2" });
  expect(abgehakteFelder()).toEqual([]);
  expect(freieFelder()).toHaveLength(5);
});

test("zurücknehmen fragt nach und gibt die Runde wieder frei", () => {
  vi.spyOn(window, "confirm").mockReturnValue(true);
  spielen(aufgeloest);
  fireEvent.click(freieFelder()[0]);
  fireEvent.click(abgehakteFelder()[0]);
  expect(window.confirm).toHaveBeenCalledWith("Abhaken zurücknehmen?");
  expect(abgehakteFelder()).toEqual([]);
  expect(freieFelder()).toHaveLength(5);
});

// Felder 0 bis 4 sind abgehakt: die erste Zeile.
function karteMitZeile(): HandyKarte {
  return {
    spiel: "s1",
    karte: Array.from({ length: 25 }, (_, i) => ({
      kategorie: "titel",
      abgehakt: i < 5,
    })),
    abgehakt: { runde: 3, feld: 4 },
  };
}

test("eigenes Bingo zeigt Bingo! und hebt die Reihe hervor", () => {
  handyKarteSpeichern(karteMitZeile());
  const { raum } = spielen(aufgeloest);
  expect(screen.getByRole("heading", { name: "Bingo!" })).toBeDefined();
  const reihe = felder().filter((f) => f.dataset.bingo === "true");
  expect(reihe).toHaveLength(5);
  // Das Spiel ist vorbei, die Notizen weichen der Karte.
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(raum.gesendet.at(-1)).toMatchObject({
    art: "spieler",
    stand: { abgehakt: 5, bingo: true },
  });
});

test("Bingo eines anderen zeigt seinen Namen, zurücknehmen geht nicht mehr", () => {
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
  const { neu } = spielen(aufgeloest);
  fireEvent.click(freieFelder()[0]);
  neu({ ...aufgeloest, bingo: ["Ben"] });
  expect(screen.getByRole("heading", { name: "Bingo! Ben" })).toBeDefined();
  fireEvent.click(abgehakteFelder()[0]);
  expect(confirm).not.toHaveBeenCalled();
  expect(abgehakteFelder()).toHaveLength(1);
});

test("Notizfläche leert sich bei neuer Runde", () => {
  const { neu } = spielen(runde3);
  fireEvent.change(screen.getByLabelText("Notiz"), {
    target: { value: "Queen" },
  });
  neu(aufgeloest);
  expect(screen.getByLabelText<HTMLInputElement>("Notiz").value).toBe("Queen");
  neu({ ...runde3, runde: { ...runde3.runde!, nummer: 4 } });
  expect(screen.getByLabelText<HTMLInputElement>("Notiz").value).toBe("");
});

test("Notizen aus wird gemerkt", () => {
  spielen(runde3);
  fireEvent.click(screen.getByRole("button", { name: "Notizen aus" }));
  expect(screen.queryByLabelText("Notiz")).toBeNull();
  expect(notizenAn()).toBe(false);
  cleanup();

  spielen(runde3);
  expect(screen.queryByLabelText("Notiz")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Notizen an" }));
  expect(screen.getByLabelText("Notiz")).toBeDefined();
});

const online: TischStand = { ...runde3, online: true };
const onlineAufgeloest: TischStand = {
  ...online,
  runde: {
    ...runde3.runde!,
    aufgeloest: true,
    song: { titel: "Bohemian Rhapsody", interpret: "Queen", jahr: 1975 },
  },
};

const djDa: Anwesend[] = [
  { schluessel: "t", rolle: "tisch", name: "Dana" },
  { schluessel: "a", rolle: "spieler", name: "Anna" },
  { schluessel: "b", rolle: "spieler", name: "Ben" },
];

test("online liegt die Karte in jeder Phase neben der Tafel", () => {
  const { neu } = spielen({ ...online, runde: null }, djDa);
  const phase = () =>
    document.querySelector<HTMLElement>("[data-s]")!.dataset.s;
  const phasen: (string | undefined)[] = [];
  function pruefen() {
    phasen.push(phase());
    expect(felder()).toHaveLength(25);
    expect(screen.getByRole("region", { name: "Tisch" })).toBeDefined();
  }
  neu(online);
  pruefen();
  fireEvent.transitionEnd(screen.getByRole("img", { name: "Rad" }));
  pruefen();
  neu(onlineAufgeloest);
  pruefen();
  neu({ ...onlineAufgeloest, bingo: ["Ben"] });
  pruefen();
  expect(phasen).toEqual(["drehen", "raten", "loesung", "bingo"]);
});

test("online: neue Runde zeigt die Kategorie erst, wenn das Rad steht", () => {
  const { neu } = spielen({ ...online, runde: null });
  neu(online);
  expect(screen.queryByRole("status")).toBeNull();
  expect(screen.getByText("Das Rad dreht sich.")).toBeDefined();
  fireEvent.transitionEnd(screen.getByRole("img", { name: "Rad" }));
  expect(screen.getByRole("status").textContent).toBe("Titel");
  neu(onlineAufgeloest);
  expect(screen.getByRole("status").textContent).toBe("Titel");
});

test("online: Beitritt mitten in der Runde dreht das Rad nicht", () => {
  spielen(online);
  expect(screen.getByRole("status").textContent).toBe("Titel");
  expect(screen.getByText("Der DJ zeigt gleich die Lösung.")).toBeDefined();
});

test("online: nach der Auflösung Lösung und Angaben, frei ist nur die Kategorie", () => {
  spielen(onlineAufgeloest);
  expect(
    screen.getByRole("heading", { level: 2, name: "Bohemian Rhapsody" }),
  ).toBeDefined();
  expect(screen.getByText(/Queen, 1975/)).toBeDefined();
  expect(freieFelder().map((f) => f.getAttribute("aria-label"))).toEqual(
    Array(5).fill("Feld Titel"),
  );
  expect(screen.getByText("Lagst du richtig? Tippe ein Feld.")).toBeDefined();
  fireEvent.click(freieFelder()[0]);
  expect(screen.getByText("Nochmal tippen nimmt es zurück.")).toBeDefined();
});

test("online: Spielstand mit DJ, Mitspielern und sich selbst", () => {
  const { raum } = spielen(online, djDa);
  const melden = (name: string, abgehakt: number) =>
    act(() =>
      raum.nachrichtSchicken({
        art: "spieler",
        name,
        stand: { spiel: "s1", abgehakt, bingo: false },
      }),
    );
  melden("Dana", 5);
  melden("Ben", 7);
  expect(screen.getByText("Dana ist DJ")).toBeDefined();
  expect(
    within(screen.getByRole("list", { name: "Spielstand" }))
      .getAllByRole("listitem")
      .map((e) => e.textContent),
  ).toEqual(["Ben 7", "Dana 5", "Du 0"]);
});

test("online buzzern: ein Hauptknopf, danach ist man dran", () => {
  const { raum, neu } = spielen({ ...online, buzzer });
  const haupt = () =>
    [...document.querySelectorAll(".haupt-knopf")].map((k) => k.textContent);
  expect(haupt()).toEqual(["Buzzern oder Esc drücken"]);
  fireEvent.keyDown(window, { key: "Escape" });
  expect(raum.gesendet).toContainEqual({
    art: "buzzer",
    spieler: "Anna",
    runde: 3,
  });
  neu({ ...online, buzzer: { ...buzzer, phase: "antwort", antworter: "Ben" } });
  expect(screen.getByRole("heading", { name: "Ben" })).toBeDefined();
  expect(haupt()).toEqual([]);
});

test("online: Raum verlassen steht im Menü", () => {
  const { onVerlassen } = spielen(online);
  fireEvent.click(screen.getByRole("button", { name: "Menü" }));
  fireEvent.click(screen.getByRole("button", { name: "Raum verlassen" }));
  expect(onVerlassen).toHaveBeenCalledOnce();
});

test("online: Bingo eines anderen steht am Tisch", () => {
  const { runde } = onlineAufgeloest;
  spielen({
    ...onlineAufgeloest,
    runde: { ...runde!, song: { ...runde!.song!, jahrUnsicher: true } },
    bingo: ["Matthias"],
  });
  expect(screen.getByText("Jahr unsicher")).toBeDefined();
  expect(
    screen.getByRole("heading", { name: "Bingo! Matthias" }),
  ).toBeDefined();
  expect(screen.getByRole("group", { name: "Lösung der Runde" })).toBeDefined();
  expect(
    screen.getByText("Lagst du auch richtig? Tippe ein Feld."),
  ).toBeDefined();
});

test("lokal kein Rad am Handy", () => {
  spielen(runde3);
  expect(screen.queryByRole("img", { name: "Rad" })).toBeNull();
});

test("online ohne Tisch: Der DJ ist gerade nicht verbunden.", () => {
  spielen(online, []);
  expect(screen.getByText("Der DJ ist gerade nicht verbunden.")).toBeDefined();
});

test("online: Ton vom DJ mit Lautstärke, lokal nicht", () => {
  const { raum } = spielen(online);
  expect(screen.getByText("Ton vom DJ: noch nicht geteilt")).toBeDefined();
  expect(screen.getByRole("slider", { name: "Lautstärke" })).toBeDefined();
  expect(raum.gesendet).toContainEqual({
    art: "ton",
    signal: {
      art: "hallo",
      von: expect.any(String),
      versuch: expect.any(String),
    },
  });
  cleanup();
  spielen(runde3);
  expect(screen.queryByText(/Ton vom DJ/)).toBeNull();
});

// Fund aus dem Review von PR #66: Zwischen zwei Spielen (Stand null) brach der Ton ab.
test("online bleibt der Ton vom DJ, auch wenn gerade kein Spiel läuft", () => {
  const { raum } = spielen(online);
  act(() => raum.nachrichtSchicken({ art: "tisch", stand: null }));
  expect(screen.getByText("Ton vom DJ: noch nicht geteilt")).toBeDefined();
});

// Der zuletzt gesendete Stand von Anna.
function letzterStand(raum: ReturnType<typeof nachgebauterRaum>) {
  return raum.gesendet
    .flatMap((n) => (n.art === "spieler" ? [n.stand] : []))
    .at(-1);
}

function notieren(text: string) {
  fireEvent.change(screen.getByLabelText("Notiz"), {
    target: { value: text },
  });
}

test("meldet notiert erst bei Text", () => {
  const { raum } = spielen(online);
  notieren("  ");
  expect(letzterStand(raum)?.notiert).toBeUndefined();
  notieren("Queen");
  expect(letzterStand(raum)?.notiert).toBe(3);
  expect(JSON.stringify(raum.gesendet)).not.toContain("Queen");
});

test("sperrt die Notizfläche in der Auflösung", () => {
  const { neu } = spielen(online);
  notieren("Queen");
  neu(onlineAufgeloest);
  const feld = screen.getByLabelText<HTMLInputElement>("Notiz");
  expect(feld.readOnly).toBe(true);
  expect(feld.value).toBe("Queen");
});

test("leert und öffnet die Notizfläche in der neuen Runde", () => {
  const { raum, neu } = spielen(online);
  notieren("Queen");
  neu(onlineAufgeloest);
  neu({ ...online, runde: { ...online.runde!, nummer: 4 } });
  const feld = screen.getByLabelText<HTMLInputElement>("Notiz");
  expect(feld.readOnly).toBe(false);
  expect(feld.value).toBe("");
  expect(letzterStand(raum)?.notiert).toBeUndefined();
});

test("bleibt lokal offen", () => {
  const { raum, neu } = spielen(runde3);
  notieren("Queen");
  neu(aufgeloest);
  expect(screen.getByLabelText<HTMLInputElement>("Notiz").readOnly).toBe(false);
  expect(letzterStand(raum)?.notiert).toBeUndefined();
});

test("zeigt in der Auflösung die Notizen aller", () => {
  const { raum, neu } = spielen(online);
  notieren("Queen, 1975?");
  neu(onlineAufgeloest);
  act(() =>
    raum.nachrichtSchicken({
      art: "notiz",
      notiz: { name: "Matthias", spiel: "s1", runde: 3, text: "Bohemian" },
    }),
  );
  const liste = screen.getByRole("region", { name: "Notizen der Runde" });
  expect(within(liste).getByText("Matthias")).toBeDefined();
  expect(within(liste).getByText("Bohemian")).toBeDefined();
  expect(within(liste).getByText("Anna")).toBeDefined();
  expect(within(liste).getByText("Queen, 1975?")).toBeDefined();
});

test("zeigt vor der Auflösung keine Liste", () => {
  spielen(online);
  notieren("Queen");
  expect(
    screen.queryByRole("region", { name: "Notizen der Runde" }),
  ).toBeNull();
});

test("wer nichts notiert, schickt nichts und sieht die Notizen der anderen", () => {
  const { raum, neu } = spielen(online);
  neu(onlineAufgeloest);
  act(() =>
    raum.nachrichtSchicken({
      art: "notiz",
      notiz: { name: "Ben", spiel: "s1", runde: 3, text: "Freddie" },
    }),
  );
  const liste = screen.getByRole("region", { name: "Notizen der Runde" });
  expect(within(liste).getByText("Freddie")).toBeDefined();
  expect(raum.gesendet.some((n) => n.art === "notiz")).toBe(false);
});

// „Notizen aus“ macht am Handy Platz für die Karte. Online ist Platz, die Wahl von dort zählt hier nicht.
test("online gibt es das Notizfeld auch, wenn es am Handy aus ist", () => {
  spielen(runde3);
  fireEvent.click(screen.getByRole("button", { name: "Notizen aus" }));
  cleanup();
  spielen(online);
  expect(screen.getByLabelText("Notiz")).toBeDefined();
});

test("im Buzzer-Modus online keine Notizen", () => {
  const { raum, neu } = spielen({ ...online, buzzer });
  expect(screen.queryByLabelText("Notiz")).toBeNull();
  neu({
    ...onlineAufgeloest,
    buzzer: { ...buzzer, phase: "aufgeloest", gewinner: "Ben" },
  });
  expect(raum.gesendet.some((n) => n.art === "notiz")).toBe(false);
  expect(
    screen.queryByRole("region", { name: "Notizen der Runde" }),
  ).toBeNull();
  expect(
    screen.getByText("Ben hat zuerst gebuzzert und lag richtig."),
  ).toBeDefined();
});

test("zeigt unter der Notizfläche, wenn die Notiz nicht ankam", async () => {
  const { raum, neu } = spielen(online);
  notieren("Queen");
  raum.stoerung = "Keine Verbindung zum Raum.";
  neu(onlineAufgeloest);
  expect(
    await screen.findByText("Notiz nicht gesendet: Keine Verbindung zum Raum."),
  ).toBeDefined();
});

// Funde aus dem Review von PR 148.
test("online: Escape schließt nur das Menü und buzzert nicht", () => {
  const { raum } = spielen({ ...online, buzzer });
  fireEvent.click(screen.getByRole("button", { name: "Menü" }));
  fireEvent.keyDown(document.body, { key: "Escape" });
  expect(screen.queryByRole("button", { name: "Raum verlassen" })).toBeNull();
  expect(raum.gesendet.filter((n) => n.art === "buzzer")).toEqual([]);
  fireEvent.keyDown(document.body, { key: "Escape" });
  expect(raum.gesendet.filter((n) => n.art === "buzzer")).toHaveLength(1);
});

test("nach dem Wiederbeitritt schickt das Handy seinen Stand von selbst", () => {
  const { raum } = spielen(aufgeloest);
  raum.gesendet.length = 0;
  act(() => raum.verbundenMelden());
  expect(raum.gesendet.filter((n) => n.art === "spieler")).toHaveLength(1);
});
