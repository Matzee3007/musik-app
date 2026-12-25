import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { nachgebauterRaum } from "../hilfen/raum-kanal";
import { HauptKnopf } from "@/app/ui/aktionsspalte";
import RaumKopf from "@/app/ui/raum-kopf";
import type { SpielModus } from "@/lib/spiel";
import {
  raumSichtbar,
  raumSichtbarSpeichern,
  tischRaumLaden,
  tischRaumSpeichern,
} from "@/lib/raum/speicher";
import type { TischStand } from "@/lib/raum/stand";

// Die Rückfrage vor "Raum schließen" bestätigt der Nutzer, wenn ein Test nichts anderes sagt.
beforeEach(() => {
  vi.spyOn(window, "confirm").mockReturnValue(true);
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  vi.restoreAllMocks();
});

function kopf(
  raum = nachgebauterRaum(),
  onGeschlossen = () => {},
  stand: TischStand | null = null,
  dj?: string,
) {
  tischRaumSpeichern({ code: "ABCD", bekannt: [], ...(dj && { dj }) });
  const zeigen = (stand: TischStand | null) => (
    <RaumKopf
      code="ABCD"
      kanal={raum.oeffnen("ABCD", "t")}
      stand={stand}
      onGeschlossen={onGeschlossen}
      dj={dj}
    />
  );
  const { rerender } = render(zeigen(stand));
  return Object.assign(raum, {
    neuerStand: (stand: TischStand) => rerender(zeigen(stand)),
  });
}

test("zeigt Code und QR-Code mit dem Link zum Raum", () => {
  kopf();
  expect(screen.getByText("ABCD")).toBeDefined();
  expect(screen.getByTitle("QR-Code für Raum ABCD")).toBeDefined();
});

test("meldet den Tisch im Raum an", async () => {
  const raum = kopf();
  await waitFor(() =>
    expect(raum.angemeldet).toContainEqual({
      schluessel: expect.any(String),
      rolle: "tisch",
    }),
  );
});

test("im Online-Raum meldet sich der Tisch mit dem Namen des DJs an", async () => {
  const raum = kopf(nachgebauterRaum(), () => {}, null, "Matthias");
  await waitFor(() =>
    expect(raum.angemeldet).toContainEqual({
      schluessel: expect.any(String),
      rolle: "tisch",
      name: "Matthias",
    }),
  );
});

// Fund aus dem Review: Das Speichern der Spielerleiste warf dj weg, nach dem Neuladen war der Raum lokal.
test("neue Anwesende lassen den Online-Raum online", async () => {
  const raum = kopf(nachgebauterRaum(), () => {}, null, "Matthias");
  await waitFor(() => expect(raum.angemeldet).toHaveLength(1));
  act(() =>
    raum.anwesendeSetzen([
      { schluessel: "s1", rolle: "spieler", name: "Anna" },
    ]),
  );
  expect(tischRaumLaden()).toEqual({
    code: "ABCD",
    bekannt: ["Anna"],
    dj: "Matthias",
  });
});

test("zeigt verbundene Spieler und graut gegangene aus", async () => {
  const raum = kopf();
  const anna = { schluessel: "s1", rolle: "spieler", name: "Anna" } as const;
  const ben = { schluessel: "s2", rolle: "spieler", name: "Ben" } as const;
  act(() => raum.anwesendeSetzen([anna, ben]));
  act(() => raum.anwesendeSetzen([ben]));
  expect(screen.getByText("Anna").getAttribute("aria-disabled")).toBe("true");
  expect(screen.getByText("Ben").getAttribute("aria-disabled")).toBeNull();
  expect(tischRaumLaden()).toEqual({ code: "ABCD", bekannt: ["Anna", "Ben"] });
});

test("Raum schließen sagt es allen und löscht den Raum", async () => {
  const onGeschlossen = vi.fn();
  const raum = kopf(nachgebauterRaum(), onGeschlossen);
  fireEvent.click(screen.getByRole("button", { name: "Raum schließen" }));
  await waitFor(() => expect(onGeschlossen).toHaveBeenCalled());
  expect(raum.gesendet).toContainEqual({ art: "geschlossen" });
  expect(tischRaumLaden()).toBeNull();
});

test("Raum schließen ohne Verbindung behält den Raum und zeigt den Fehler", async () => {
  const onGeschlossen = vi.fn();
  const raum = kopf(nachgebauterRaum(), onGeschlossen);
  await waitFor(() => expect(raum.angemeldet).toHaveLength(1));
  raum.stoerung = "Keine Verbindung zum Raum.";
  fireEvent.click(screen.getByRole("button", { name: "Raum schließen" }));
  expect(await screen.findByText("Keine Verbindung zum Raum.")).toBeDefined();
  expect(onGeschlossen).not.toHaveBeenCalled();
  expect(tischRaumLaden()?.code).toBe("ABCD");
});

test("ein Abgleich nach dem Schließen speichert den Raum nicht wieder", async () => {
  const onGeschlossen = vi.fn();
  const raum = kopf(nachgebauterRaum(), onGeschlossen);
  fireEvent.click(screen.getByRole("button", { name: "Raum schließen" }));
  await waitFor(() => expect(onGeschlossen).toHaveBeenCalled());
  act(() =>
    raum.anwesendeSetzen([
      { schluessel: "s1", rolle: "spieler", name: "Anna" },
    ]),
  );
  expect(tischRaumLaden()).toBeNull();
});

const stand: TischStand = { spiel: "s1", runde: null, bingo: [] };

function runde(nummer: number): TischStand {
  return { ...stand, runde: { nummer, kategorie: "jahr", aufgeloest: false } };
}

test("schickt jeden neuen Stand an alle", async () => {
  const raum = kopf(nachgebauterRaum(), () => {}, stand);
  await waitFor(() =>
    expect(raum.gesendet).toContainEqual({ art: "tisch", stand }),
  );
  raum.neuerStand(runde(1));
  await waitFor(() =>
    expect(raum.gesendet.at(-1)).toEqual({ art: "tisch", stand: runde(1) }),
  );
});

test("der Tisch meldet sich nur einmal per Presence an", async () => {
  const raum = kopf(nachgebauterRaum(), () => {}, stand);
  for (const nummer of [1, 2, 3]) {
    raum.neuerStand(runde(nummer));
    await waitFor(() =>
      expect(raum.gesendet.at(-1)).toEqual({
        art: "tisch",
        stand: runde(nummer),
      }),
    );
  }
  expect(raum.angemeldet).toEqual([
    { schluessel: expect.any(String), rolle: "tisch" },
  ]);
});

test("beantwortet eine Anfrage mit dem aktuellen Stand", async () => {
  const raum = kopf(nachgebauterRaum(), () => {}, stand);
  raum.neuerStand(runde(2));
  await waitFor(() =>
    expect(raum.gesendet.at(-1)).toEqual({ art: "tisch", stand: runde(2) }),
  );
  raum.gesendet.length = 0;
  act(() => raum.nachrichtSchicken({ art: "anfrage" }));
  await waitFor(() =>
    expect(raum.gesendet).toEqual([{ art: "tisch", stand: runde(2) }]),
  );
});

test("Raum-Kopf fragt nach und zeigt die Antworten in der Leiste", async () => {
  const raum = kopf(nachgebauterRaum(), () => {}, stand);
  await waitFor(() => expect(raum.gesendet).toContainEqual({ art: "anfrage" }));
  act(() =>
    raum.anwesendeSetzen([
      { schluessel: "s1", rolle: "spieler", name: "Anna" },
    ]),
  );
  act(() =>
    raum.nachrichtSchicken({
      art: "spieler",
      name: "Anna",
      stand: { spiel: "s1", abgehakt: 7, bingo: false },
    }),
  );
  expect(screen.getByText("Anna 7")).toBeDefined();

  // Wiederbeitritt: Der Tisch fragt erneut nach.
  raum.gesendet.length = 0;
  act(() => raum.verbundenMelden());
  expect(raum.gesendet).toContainEqual({ art: "anfrage" });
});

test("schickt nach dem Wiederbeitritt seinen Stand neu", async () => {
  const raum = kopf(nachgebauterRaum(), () => {}, stand);
  await waitFor(() =>
    expect(raum.gesendet).toContainEqual({ art: "tisch", stand }),
  );
  raum.gesendet.length = 0;
  act(() => raum.verbundenMelden());
  await waitFor(() =>
    expect(raum.gesendet).toContainEqual({ art: "tisch", stand }),
  );
});

test("eine Fehlermeldung verschwindet, sobald das Senden wieder klappt", async () => {
  const raum = kopf(nachgebauterRaum(), () => {}, stand);
  await waitFor(() =>
    expect(raum.gesendet).toContainEqual({ art: "tisch", stand }),
  );
  raum.stoerung = "Keine Verbindung zum Raum.";
  raum.neuerStand(runde(1));
  expect(await screen.findByText("Keine Verbindung zum Raum.")).toBeDefined();
  raum.stoerung = null;
  raum.neuerStand(runde(2));
  await waitFor(() =>
    expect(screen.queryByText("Keine Verbindung zum Raum.")).toBeNull(),
  );
});

test("Raum schließen fragt nach, Abbrechen lässt den Raum offen", async () => {
  vi.mocked(window.confirm).mockReturnValue(false);
  const onGeschlossen = vi.fn();
  const raum = kopf(nachgebauterRaum(), onGeschlossen);
  await waitFor(() => expect(raum.angemeldet).toHaveLength(1));
  fireEvent.click(screen.getByRole("button", { name: "Raum schließen" }));
  expect(window.confirm).toHaveBeenCalledWith(
    "Willst du den Raum wirklich schließen?",
  );
  expect(raum.gesendet).not.toContainEqual({ art: "geschlossen" });
  expect(onGeschlossen).not.toHaveBeenCalled();
  expect(tischRaumLaden()?.code).toBe("ABCD");
});

test("ein Knopf blendet QR-Code und Spieler aus, der Code bleibt im Knopf", () => {
  const raum = kopf();
  act(() =>
    raum.anwesendeSetzen([
      { schluessel: "s1", rolle: "spieler", name: "Anna" },
    ]),
  );
  expect(
    screen
      .getByRole("button", { name: "Raum ausblenden" })
      .getAttribute("aria-controls"),
  ).toBe("raum");
  fireEvent.click(screen.getByRole("button", { name: "Raum ausblenden" }));
  expect(screen.queryByTitle("QR-Code für Raum ABCD")).toBeNull();
  expect(screen.queryByText("Anna")).toBeNull();
  // Die Schublade ist weg, der Knopf verweist auf nichts.
  expect(
    screen
      .getByRole("button", { name: "Raum ABCD zeigen" })
      .getAttribute("aria-controls"),
  ).toBeNull();
  expect(screen.queryByRole("button", { name: "Raum schließen" })).toBeNull();
  expect(
    screen.getByRole("button", { name: "Raum ABCD zeigen" }).textContent,
  ).toContain("ABCD");
  expect(raumSichtbar()).toBe(false);
});

test("ausgeblendet bleibt der Raum nach dem Neuladen ausgeblendet", () => {
  raumSichtbarSpeichern(false);
  kopf();
  expect(screen.queryByTitle("QR-Code für Raum ABCD")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Raum ABCD zeigen" }));
  expect(screen.getByTitle("QR-Code für Raum ABCD")).toBeDefined();
  expect(raumSichtbar()).toBe(true);
});

test("Raum zeigen klappt Code und QR in der Spalte auf", () => {
  raumSichtbarSpeichern(false);
  kopf();
  fireEvent.click(screen.getByRole("button", { name: "Raum ABCD zeigen" }));
  const raum = screen.getByRole("region", { name: "Raum" });
  expect(within(raum).getByText("ABCD")).toBeDefined();
  expect(within(raum).getByTitle("QR-Code für Raum ABCD")).toBeDefined();
});

test("ausgeblendet steht ein Fehler unter dem Knopf", async () => {
  const raum = kopf();
  await waitFor(() => expect(raum.angemeldet).toHaveLength(1));
  fireEvent.click(screen.getByRole("button", { name: "Raum ausblenden" }));
  raum.stoerung = "Keine Verbindung zum Raum.";
  raum.neuerStand({ spiel: "s1", runde: null, bingo: [] });
  expect(await screen.findByText("Keine Verbindung zum Raum.")).toBeDefined();
});

function lobby(
  raum = nachgebauterRaum(),
  modus: SpielModus = "buzzer",
  dj?: string,
) {
  tischRaumSpeichern({ code: "ABCD", bekannt: [], modus, ...(dj && { dj }) });
  return render(
    <RaumKopf
      code="ABCD"
      kanal={raum.oeffnen("ABCD", "t")}
      stand={null}
      onGeschlossen={() => {}}
      dj={dj}
      ansicht="lobby"
      aktion={<HauptKnopf onClick={() => {}}>Playlist wählen</HauptKnopf>}
    />,
  );
}

test("Lobby zeigt den Code groß, Spieler mit verbunden und getrennt", () => {
  const raum = nachgebauterRaum();
  lobby(raum);
  expect(screen.getByLabelText("Raum-Code ABCD").textContent).toBe("ABCD");
  expect(screen.getByTitle("QR-Code für Raum ABCD")).toBeDefined();
  expect(
    screen.getByRole("complementary", { name: "Was jetzt?" }).textContent,
  ).toContain("Zeig den Code deinen Freunden.");
  act(() =>
    raum.anwesendeSetzen([
      { schluessel: "s1", rolle: "spieler", name: "Anna" },
      { schluessel: "s2", rolle: "spieler", name: "Ben" },
    ]),
  );
  act(() =>
    raum.anwesendeSetzen([{ schluessel: "s2", rolle: "spieler", name: "Ben" }]),
  );
  const zeilen = within(
    screen.getByRole("list", { name: "Spieler" }),
  ).getAllByRole("listitem");
  expect(zeilen.map((z) => z.textContent)).toEqual([
    "Anna○ getrennt",
    "Ben● verbunden",
  ]);
  expect(zeilen[0].getAttribute("aria-disabled")).toBe("true");
  expect(screen.getByText("1 von 2 Spielern verbunden")).toBeDefined();
});

test("Lobby im Online-Raum zeigt den Link", () => {
  lobby(nachgebauterRaum(), "normal", "Matthias");
  expect(screen.getByText(/^Link schicken: .*\/raum\/ABCD$/)).toBeDefined();
});

test("Raum schließen ist in der Lobby ein Rahmenknopf, die Aktion der einzige Hauptknopf", () => {
  lobby();
  expect(
    screen
      .getByRole("button", { name: "Raum schließen" })
      .classList.contains("haupt-knopf"),
  ).toBe(false);
  expect(
    [...document.querySelectorAll(".haupt-knopf")].map((k) => k.textContent),
  ).toEqual(["Playlist wählen→"]);
});

test("Lobby ohne Spieler zeigt den Leer-Zustand", () => {
  lobby();
  expect(
    screen.getByText("Noch niemand im Raum. Code oder QR zeigen."),
  ).toBeDefined();
});

test("Lobby zeigt die übergebene Aktion und Raum schließen, aber keinen Knopf zum Ausblenden", () => {
  lobby();
  expect(screen.getByRole("button", { name: "Playlist wählen" })).toBeDefined();
  expect(screen.getByRole("button", { name: "Raum schließen" })).toBeDefined();
  expect(screen.queryByRole("button", { name: "Raum ausblenden" })).toBeNull();
});

test("Wechsel von Lobby zu Schublade verbindet den Kanal nicht neu", async () => {
  const raum = nachgebauterRaum();
  const verbinden = vi.fn(async () => []);
  const kanal = { ...raum.oeffnen("ABCD", "t"), verbinden };
  tischRaumSpeichern({ code: "ABCD", bekannt: [] });
  const zeigen = (ansicht: "lobby" | "schublade") => (
    <RaumKopf
      code="ABCD"
      kanal={kanal}
      stand={null}
      onGeschlossen={() => {}}
      ansicht={ansicht}
    />
  );
  const { rerender } = render(zeigen("lobby"));
  await waitFor(() => expect(verbinden).toHaveBeenCalledOnce());
  rerender(zeigen("schublade"));
  expect(screen.getByRole("button", { name: "Raum ausblenden" })).toBeDefined();
  await waitFor(() => expect(verbinden).toHaveBeenCalledOnce());
});

test("ohne gespeicherte Wahl beginnt die Schublade unter lg zugeklappt", () => {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: false })),
  );
  kopf();
  expect(
    screen.getByRole("button", { name: "Raum ABCD zeigen" }),
  ).toBeDefined();
  vi.unstubAllGlobals();
});

test("zeigt, wer notiert hat", () => {
  const raum = kopf(nachgebauterRaum(), () => {}, runde(3), "Matthias");
  act(() =>
    raum.anwesendeSetzen([
      { schluessel: "s1", rolle: "spieler", name: "Anna" },
      { schluessel: "s2", rolle: "spieler", name: "Ben" },
    ]),
  );
  act(() =>
    raum.nachrichtSchicken({
      art: "spieler",
      name: "Anna",
      stand: { spiel: "s1", abgehakt: 2, bingo: false, notiert: 3 },
    }),
  );
  act(() =>
    raum.nachrichtSchicken({
      art: "spieler",
      name: "Ben",
      stand: { spiel: "s1", abgehakt: 1, bingo: false },
    }),
  );
  expect(screen.getByRole("img", { name: "Anna hat notiert" })).toBeDefined();
  expect(screen.queryByRole("img", { name: "Ben hat notiert" })).toBeNull();
  // Die Zeile bleibt „Anna 2“, die Browser-Tests suchen sie so.
  expect(screen.getByText("Anna 2", { exact: true })).toBeDefined();
});
