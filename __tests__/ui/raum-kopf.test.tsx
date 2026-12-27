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
import RaumKopf from "@/app/ui/raum-kopf";
import { useTischRaum } from "@/app/ui/use-tisch-raum";
import {
  raumSichtbar,
  raumSichtbarSpeichern,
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

function Kopf({
  onGeschlossen,
  ...props
}: Parameters<typeof useTischRaum>[0] & { onGeschlossen: () => void }) {
  const raum = useTischRaum(props);
  return (
    <RaumKopf
      code={props.code}
      spieler={raum.spieler}
      fehler={raum.fehler}
      onSchliessen={onGeschlossen}
    />
  );
}

function kopf(
  raum = nachgebauterRaum(),
  onGeschlossen = () => {},
  stand: TischStand | null = null,
  dj?: string,
) {
  tischRaumSpeichern({ code: "ABCD", bekannt: [], ...(dj && { dj }) });
  const zeigen = (stand: TischStand | null) => (
    <Kopf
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

const stand: TischStand = { spiel: "s1", runde: null, bingo: [] };

function runde(nummer: number): TischStand {
  return { ...stand, runde: { nummer, kategorie: "jahr", aufgeloest: false } };
}

test("zeigt Code und QR-Code mit dem Link zum Raum", () => {
  kopf();
  expect(screen.getByText("ABCD")).toBeDefined();
  expect(screen.getByTitle("QR-Code für Raum ABCD")).toBeDefined();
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
