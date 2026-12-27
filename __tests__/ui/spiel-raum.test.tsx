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
import SpielAnsicht from "@/app/ui/spiel-ansicht";
import type { Karte } from "@/lib/karte";
import type { RaumNachricht } from "@/lib/raum/kanal";
import type { SpielerStaende, TischStand } from "@/lib/raum/stand";
import { SONGLISTE } from "@/lib/songliste";
import type { Abspieler } from "@/lib/spotify/player";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// Was die Spielansicht sonst vom Raum weiß (useTischRaum).
const RAUM = { code: "ABCD", spieler: [], staende: {}, fehler: null };

function klick(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}

// Klickt den Knopf und meldet, dass das Rad steht (jsdom spielt keine Übergänge ab).
function drehen(knopf: string) {
  klick(knopf);
  fireEvent.transitionEnd(screen.getByRole("img", { name: "Rad" }));
}

// Zufall 0: Das Rad wählt immer Titel.
// Mit dj ist es ein Online-Raum, in dem der DJ mitspielt.
function spielen(
  abspieler?: Abspieler,
  onJahrKorrigiert?: (songId: string, jahr: number) => void,
  dj?: string,
  zufall: () => number = () => 0,
) {
  const raum = nachgebauterRaum();
  const onStand = vi.fn<(stand: TischStand | null) => void>();
  const { unmount } = render(
    <SpielAnsicht
      songs={SONGLISTE.slice(0, 5)}
      zufall={zufall}
      abspieler={abspieler}
      onJahrKorrigiert={onJahrKorrigiert}
      raum={{ kanal: raum.oeffnen("ABCD", "t"), onStand, dj, ...RAUM }}
    />,
  );
  const stand = () => onStand.mock.lastCall![0]!;
  return { raum, onStand, stand, unmount };
}

function mitBingo(name: string, spiel: string): RaumNachricht {
  return {
    art: "spieler",
    name,
    stand: { spiel, abgehakt: 5, bingo: true },
  };
}

test("im Raum steht keine Karte am Tisch", () => {
  spielen();
  expect(screen.getByRole("region", { name: "Tisch" })).toBeDefined();
  expect(screen.queryByRole("region", { name: "Karte" })).toBeNull();
});

test("Rad drehen und Lösung anzeigen melden den Stand", () => {
  const { stand } = spielen();
  expect(stand()).toEqual({
    spiel: expect.any(String),
    runde: null,
    bingo: [],
  });
  drehen("Rad drehen");
  expect(stand().runde).toEqual({
    nummer: 1,
    kategorie: "titel",
    aufgeloest: false,
  });
  klick("Lösung anzeigen");
  expect(stand().runde?.aufgeloest).toBe(true);
});

test("der Raum spielt im vorher gewählten Buzzer-Modus, am Tisch gibt es keinen Schalter", () => {
  const raum = nachgebauterRaum();
  const onStand = vi.fn<(stand: TischStand | null) => void>();
  render(
    <SpielAnsicht
      songs={SONGLISTE.slice(0, 5)}
      zufall={() => 0}
      modus="buzzer"
      raum={{ kanal: raum.oeffnen("ABCD", "t"), onStand, ...RAUM }}
    />,
  );

  expect(screen.queryByRole("button", { name: "Klassisch" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Buzzer" })).toBeNull();
  drehen("Rad drehen");
  expect(onStand.mock.lastCall![0]).toMatchObject({
    runde: { nummer: 1, kategorie: "titel", aufgeloest: false },
    buzzer: { phase: "laeuft", spielzeitMs: 0 },
  });
  expect(screen.queryByText(/Bohemian Rhapsody|Queen|1975/)).toBeNull();
});

test("Bingo eines Spielers zeigt Bingo! Anna", () => {
  const { raum, stand } = spielen();
  act(() => raum.nachrichtSchicken(mitBingo("Anna", stand().spiel)));
  expect(screen.getByRole("heading", { name: "Bingo! Anna" })).toBeDefined();
  expect(stand().bingo).toEqual(["Anna"]);
});

test("Bingo aus einem anderen Spiel zählt nicht", () => {
  const { raum, stand } = spielen();
  act(() => raum.nachrichtSchicken(mitBingo("Anna", "altes-spiel")));
  expect(screen.queryByRole("heading", { name: /Bingo/ })).toBeNull();
  expect(stand().bingo).toEqual([]);
});

test("Bingo zweier Spieler", () => {
  const { raum, stand } = spielen();
  const spiel = stand().spiel;
  act(() => raum.nachrichtSchicken(mitBingo("Anna", spiel)));
  act(() => raum.nachrichtSchicken(mitBingo("Ben", spiel)));
  expect(
    screen.getByRole("heading", { name: "Bingo! Anna, Ben" }),
  ).toBeDefined();
});

test("Bingo bleibt, wenn der Spieler geht", () => {
  const { raum, stand } = spielen();
  act(() => raum.nachrichtSchicken(mitBingo("Anna", stand().spiel)));
  act(() => raum.anwesendeSetzen([]));
  expect(screen.getByRole("heading", { name: "Bingo! Anna" })).toBeDefined();
});

test("Neues Spiel bekommt eine neue Kennung und leert Bingo", () => {
  const { raum, stand } = spielen();
  const erstes = stand().spiel;
  act(() => raum.nachrichtSchicken(mitBingo("Anna", erstes)));
  klick("Neues Spiel");
  expect(stand().spiel).not.toBe(erstes);
  expect(stand().bingo).toEqual([]);
  expect(screen.queryByRole("heading", { name: /Bingo/ })).toBeNull();
});

test("Bingo im Raum hält die Musik an", () => {
  const abspieler = {
    aktivieren: vi.fn(async () => {}),
    abspielen: vi.fn(async () => {}),
    pausieren: vi.fn(async () => {}),
    fortsetzen: vi.fn(async () => {}),
    vonVorn: vi.fn(async () => {}),
    trennen: vi.fn(),
  };
  const { raum, stand } = spielen(abspieler);
  drehen("Rad drehen");
  expect(abspieler.abspielen).toHaveBeenCalled();
  act(() => raum.nachrichtSchicken(mitBingo("Anna", stand().spiel)));
  expect(abspieler.pausieren).toHaveBeenCalled();
});

test("verschwindet die Spielansicht, meldet sie kein Spiel", () => {
  const { onStand, unmount } = spielen();
  unmount();
  expect(onStand.mock.lastCall![0]).toBeNull();
});

test("eine Jahreskorrektur meldet keinen neuen Stand", () => {
  const { onStand } = spielen(undefined, () => {});
  drehen("Rad drehen");
  klick("Lösung anzeigen");
  const vorher = onStand.mock.calls.length;
  klick("Jahr korrigieren");
  fireEvent.change(screen.getByLabelText("Jahr"), {
    target: { value: "1980" },
  });
  klick("Speichern");
  expect(onStand.mock.calls.length).toBe(vorher);
});

test("ohne Raum braucht das Spiel keine Kennung, auch ohne crypto.randomUUID", () => {
  // Browser bieten randomUUID nur auf sicheren Seiten, nicht unter http im Heimnetz.
  vi.stubGlobal("crypto", {});
  render(<SpielAnsicht songs={SONGLISTE.slice(0, 5)} />);
  expect(screen.getByRole("region", { name: "Karte" })).toBeDefined();
});

test("online: Karte des DJs am Tisch, Stand mit online und nach der Auflösung mit Song", () => {
  const { stand } = spielen(undefined, undefined, "Matthias");
  expect(screen.getAllByRole("button", { name: /^Feld / })).toHaveLength(25);
  drehen("Rad drehen");
  expect(stand()).toMatchObject({ online: true });
  expect(stand().runde?.song).toBeUndefined();
  klick("Lösung anzeigen");
  // Zufall 0: Kategorie Titel, die Lösung ist der Titel des Songs.
  expect(stand().runde?.song?.titel).toBe(
    within(screen.getByRole("region", { name: "Tisch" }))
      .getByRole("heading", { level: 2 })
      .getAttribute("aria-label"),
  );
});

// Mit Zufall 0.999 tauscht das Mischen nichts: Die letzte Zeile der Karte (Felder 20 bis 24) ist ganz „Jahr ±3“,
// und das Rad wählt immer „Jahr ±3“.
test("online: Bingo des DJs und eines Spielers stehen beide in der Liste", () => {
  const { raum, stand } = spielen(
    undefined,
    undefined,
    "Matthias",
    () => 0.999,
  );
  for (let runde = 0; runde < 5; runde++) {
    drehen(runde === 0 ? "Rad drehen" : "Nächste Runde");
    klick("Lösung anzeigen");
    if (runde === 4) {
      act(() => raum.nachrichtSchicken(mitBingo("Anna", stand().spiel)));
    }
    fireEvent.click(
      screen.getAllByRole("button", { name: /^Feld / })[20 + runde],
    );
  }
  expect(stand().bingo).toEqual(["Anna", "Matthias"]);
  expect(
    screen.getByRole("heading", { name: "Bingo! Anna, Matthias" }),
  ).toBeDefined();
});

// Fund aus dem Review: Wie bei den Spielern (darfZuruecknehmen) bleibt ein Bingo bestehen.
test("online: nach dem Bingo des DJs lässt sich nichts zurücknehmen", () => {
  vi.spyOn(window, "confirm").mockReturnValue(true);
  const { stand } = spielen(undefined, undefined, "Matthias", () => 0.999);
  for (let runde = 0; runde < 5; runde++) {
    drehen(runde === 0 ? "Rad drehen" : "Nächste Runde");
    klick("Lösung anzeigen");
    fireEvent.click(
      screen.getAllByRole("button", { name: /^Feld / })[20 + runde],
    );
  }
  const feld = screen.getAllByRole("button", { name: /^Feld / })[20];
  fireEvent.click(feld);
  expect(feld.getAttribute("aria-pressed")).toBe("true");
  expect(stand().bingo).toEqual(["Matthias"]);
});

test("DJ notiert online und sieht die Liste", () => {
  const { raum } = spielen(undefined, undefined, "Matthias");
  drehen("Rad drehen");
  fireEvent.change(screen.getByLabelText("Notiz"), {
    target: { value: "Bohemian" },
  });
  expect(JSON.stringify(raum.gesendet)).not.toContain("Bohemian");
  klick("Lösung anzeigen");
  expect(raum.gesendet).toContainEqual({
    art: "notiz",
    notiz: {
      name: "Matthias",
      spiel: expect.any(String),
      runde: 1,
      text: "Bohemian",
    },
  });
  const liste = screen.getByRole("region", { name: "Notizen der Runde" });
  expect(within(liste).getByText("Bohemian")).toBeDefined();
  expect(screen.getByLabelText<HTMLInputElement>("Notiz").readOnly).toBe(true);
});

// Die Online-Spieler sehen den DJ im Spielstand und bei Bingo seine volle Reihe (Plan 2026-12-27, Aufgabe 8).
test("online meldet der DJ seinen Stand wie ein Spieler, lokal nicht", () => {
  const { raum } = spielen(undefined, undefined, "Matthias");
  const staende = () =>
    raum.gesendet.flatMap((n) => (n.art === "spieler" ? [n] : []));
  expect(staende().at(-1)).toMatchObject({
    name: "Matthias",
    stand: { abgehakt: 0, bingo: false },
  });
  drehen("Rad drehen");
  fireEvent.change(screen.getByLabelText("Notiz"), {
    target: { value: "Queen" },
  });
  expect(staende().at(-1)!.stand.notiert).toBe(1);
  klick("Lösung anzeigen");
  fireEvent.click(screen.getAllByRole("button", { name: "Feld Titel" })[0]);
  expect(staende().at(-1)!.stand.abgehakt).toBe(1);
  expect(staende().at(-1)!.stand.karte).toHaveLength(25);
  raum.gesendet.length = 0;
  act(() => raum.nachrichtSchicken({ art: "anfrage" }));
  expect(staende()).toHaveLength(1);
  cleanup();
  expect(spielen().raum.gesendet.filter((n) => n.art === "spieler")).toEqual(
    [],
  );
});

test("DJ hat lokal keine Notizfläche", () => {
  spielen();
  drehen("Rad drehen");
  expect(screen.queryByLabelText("Notiz")).toBeNull();
});

// Karte mit voller dritter Zeile.
const SIEG: Karte = Array.from({ length: 25 }, (_, i) => ({
  kategorie: "titel" as const,
  abgehakt: (i >= 10 && i < 15) || i === 3,
}));

function bingoMitStaenden(karten: Record<string, Karte | undefined>) {
  const raum = nachgebauterRaum();
  const onStand = vi.fn<(stand: TischStand | null) => void>();
  const kanal = raum.oeffnen("ABCD", "t");
  const namen = Object.keys(karten);
  const ansicht = (staende: SpielerStaende) => (
    <SpielAnsicht
      songs={SONGLISTE.slice(0, 5)}
      zufall={() => 0}
      raum={{
        kanal,
        onStand,
        ...RAUM,
        staende,
        spieler: namen.map((name) => ({
          name,
          verbunden: true,
          abgehakt: null,
          notiert: false,
        })),
      }}
    />
  );
  const { rerender } = render(ansicht({}));
  const spiel = onStand.mock.lastCall![0]!.spiel;
  const stand = (karte?: Karte) => ({
    spiel,
    abgehakt: 6,
    bingo: true,
    ...(karte && { karte }),
  });
  rerender(
    ansicht(
      Object.fromEntries(namen.map((name) => [name, stand(karten[name])])),
    ),
  );
  for (const name of namen) {
    act(() =>
      raum.nachrichtSchicken({
        art: "spieler",
        name,
        stand: stand(karten[name]),
      }),
    );
  }
}

test("Bingo: Die Karte des Gewinners zeigt die volle Reihe hervorgehoben", () => {
  bingoMitStaenden({ Anna: SIEG });
  const karte = screen.getByRole("img", { name: "Karte von Anna" });
  expect(karte.children).toHaveLength(25);
  expect(
    [...karte.children].flatMap((feld, i) =>
      feld.classList.contains("treffer") ? [i] : [],
    ),
  ).toEqual([10, 11, 12, 13, 14]);
});

// In der Runde des Bingos dürfen andere noch abhaken und auch gewinnen, dafür müssen sie die Lösung sehen (ADR 0002).
test("bei Bingo bleiben Lösung und Song am Tisch stehen", () => {
  const { raum, stand } = spielen();
  drehen("Rad drehen");
  klick("Lösung anzeigen");
  act(() => raum.nachrichtSchicken(mitBingo("Anna", stand().spiel)));
  const loesung = within(
    screen.getByRole("group", { name: "Lösung der Runde" }),
  );
  expect(loesung.getByText("Johnny B. Goode")).toBeDefined();
  expect(loesung.getByText(/Chuck Berry, 1958/)).toBeDefined();
  expect(
    loesung.getByText("Auch richtig? Hake am Handy noch ein Feld ab."),
  ).toBeDefined();
});

test("online bleiben bei Bingo auch die Notizen aller stehen", () => {
  const { raum, stand } = spielen(undefined, undefined, "Matthias");
  drehen("Rad drehen");
  fireEvent.change(screen.getByLabelText("Notiz"), {
    target: { value: "Bohemian" },
  });
  klick("Lösung anzeigen");
  act(() => raum.nachrichtSchicken(mitBingo("Anna", stand().spiel)));
  const loesung = within(
    screen.getByRole("group", { name: "Lösung der Runde" }),
  );
  expect(loesung.getByText(/Chuck Berry, 1958/)).toBeDefined();
  expect(loesung.getByText("Bohemian")).toBeDefined();
  expect(
    screen.getByText("Lagst du auch richtig? Tippe ein Feld."),
  ).toBeDefined();
});

test("lokal erfahren die Handys, solange sich das Rad dreht", () => {
  const { stand } = spielen();
  klick("Rad drehen");
  expect(stand()).toMatchObject({ dreht: true, runde: { nummer: 1 } });
  fireEvent.transitionEnd(screen.getByRole("img", { name: "Rad" }));
  expect(stand()).not.toHaveProperty("dreht");
  klick("Lösung anzeigen");
  klick("Nächste Runde");
  expect(stand()).toMatchObject({ dreht: true, runde: { nummer: 2 } });
});

test("mehrere Gewinner stehen alle da, ohne Karte nur der Name", () => {
  bingoMitStaenden({ Anna: SIEG, Ben: SIEG, Cem: undefined });
  expect(
    screen.getByRole("heading", { name: "Bingo! Anna, Ben, Cem" }),
  ).toBeDefined();
  expect(screen.getByRole("img", { name: "Karte von Anna" })).toBeDefined();
  expect(screen.getByRole("img", { name: "Karte von Ben" })).toBeDefined();
  expect(screen.queryByRole("img", { name: "Karte von Cem" })).toBeNull();
});

test("im Menü steht lokal der QR-Code, online der Link", () => {
  spielen();
  klick("Menü");
  expect(screen.queryByRole("button", { name: "Link kopieren" })).toBeNull();
  klick("QR-Code zeigen");
  expect(screen.getByTitle("QR-Code für Raum ABCD")).toBeDefined();
  klick("Schließen");
  expect(
    screen.getByRole("complementary", { name: "Spielstand" }),
  ).toBeDefined();
  cleanup();
  spielen(undefined, undefined, "Matthias");
  klick("Menü");
  expect(screen.getByRole("button", { name: "Link kopieren" })).toBeDefined();
  expect(screen.queryByRole("button", { name: "QR-Code zeigen" })).toBeNull();
});

// Funde aus dem Review von PR 148.
test("online: Nach dem Wiederbeitritt bekommen die Spieler den Stand des DJs", () => {
  const { raum } = spielen(undefined, undefined, "Matthias");
  raum.gesendet.length = 0;
  act(() => raum.verbundenMelden());
  expect(raum.gesendet).toContainEqual(
    expect.objectContaining({ art: "spieler", name: "Matthias" }),
  );
});

test("bei Bingo lässt sich das Jahr noch korrigieren", () => {
  const korrigiert = vi.fn();
  const { raum, stand } = spielen(undefined, korrigiert);
  drehen("Rad drehen");
  klick("Lösung anzeigen");
  act(() => raum.nachrichtSchicken(mitBingo("Anna", stand().spiel)));
  klick("Jahr korrigieren");
  fireEvent.change(screen.getByLabelText("Jahr"), {
    target: { value: "1980" },
  });
  klick("Speichern");
  expect(korrigiert).toHaveBeenCalledWith(expect.any(String), 1980);
  expect(
    within(screen.getByRole("group", { name: "Lösung der Runde" })).getByText(
      /1980/,
    ),
  ).toBeDefined();
});
