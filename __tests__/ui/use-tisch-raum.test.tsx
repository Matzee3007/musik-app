import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { nachgebauterRaum } from "../hilfen/raum-kanal";
import { useTischRaum } from "@/app/ui/use-tisch-raum";
import { tischRaumLaden, tischRaumSpeichern } from "@/lib/raum/speicher";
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

// Zeigt, was der Hook liefert, sonst nichts.
function Probe({
  onGeschlossen,
  ...props
}: Parameters<typeof useTischRaum>[0] & { onGeschlossen: () => void }) {
  const raum = useTischRaum(props);
  return (
    <>
      <ul>
        {raum.spieler.map((s) => (
          <li key={s.name} aria-disabled={s.verbunden ? undefined : true}>
            {s.abgehakt === null ? s.name : `${s.name} ${s.abgehakt}`}
          </li>
        ))}
      </ul>
      {raum.fehler && <p>{raum.fehler}</p>}
      <button
        onClick={async () => (await raum.schliessen()) && onGeschlossen()}
      >
        Raum schließen
      </button>
    </>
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
    <Probe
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

test("nach dem Neuladen stehen bekannte Spieler noch da, auch wenn sie gerade weg sind", async () => {
  const raum = nachgebauterRaum();
  tischRaumSpeichern({ code: "ABCD", bekannt: ["Anna"] });
  render(
    <Probe
      code="ABCD"
      kanal={raum.oeffnen("ABCD", "t")}
      stand={null}
      onGeschlossen={() => {}}
    />,
  );
  await waitFor(() => expect(raum.angemeldet).toHaveLength(1));
  expect(screen.getByText("Anna").getAttribute("aria-disabled")).toBe("true");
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

test("ein neuer Name des DJs meldet den Tisch neu an, der Kanal bleibt", async () => {
  const raum = nachgebauterRaum();
  const verbinden = vi.fn(async () => []);
  const kanal = { ...raum.oeffnen("ABCD", "t"), verbinden };
  tischRaumSpeichern({ code: "ABCD", bekannt: [], dj: "DJ" });
  const probe = (dj: string) => (
    <Probe
      code="ABCD"
      kanal={kanal}
      stand={null}
      dj={dj}
      onGeschlossen={() => {}}
    />
  );
  const { rerender } = render(probe("DJ"));
  await waitFor(() => expect(raum.angemeldet).toHaveLength(1));
  rerender(probe("Dana"));
  await waitFor(() =>
    expect(raum.angemeldet.at(-1)).toMatchObject({ name: "Dana" }),
  );
  expect(verbinden).toHaveBeenCalledOnce();
});
