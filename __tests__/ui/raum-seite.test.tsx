import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import DjName from "@/app/ui/dj-name";
import PlaylistAuswahl from "@/app/ui/playlist-auswahl";
import RaumMenue from "@/app/ui/raum-menue";
import RaumSeite from "@/app/ui/raum-seite";
import type { Playlist } from "@/lib/spotify/playlists";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const spieler = (name: string, verbunden = true) => ({
  name,
  verbunden,
  abgehakt: null,
  notiert: false,
});

function seite(raum?: Parameters<typeof RaumSeite>[0]["raum"]) {
  render(
    <RaumSeite
      raum={raum}
      regie={<p>Regie</p>}
      fuss={<p>Fuß</p>}
      menue={<p>Menü</p>}
    />,
  );
}

test("lokal: Code groß, QR-Code, wer da ist und wer getrennt ist", () => {
  seite({
    code: "ABCD",
    spieler: [spieler("Anna", false), spieler("Ben"), spieler("Cem")],
    fehler: null,
  });
  expect(screen.getByText("ABCD")).toBeDefined();
  expect(screen.getByTitle("QR-Code für Raum ABCD")).toBeDefined();
  expect(screen.getByRole("heading", { name: "2 sind da" })).toBeDefined();
  expect(
    screen
      .getAllByRole("listitem")
      .map((z) => [z.textContent, z.getAttribute("aria-disabled")]),
  ).toEqual([
    ["Anna", "true"],
    ["Ben", null],
    ["Cem", null],
  ]);
});

test("noch niemand und einer da", () => {
  seite({ code: "ABCD", spieler: [], fehler: null });
  expect(screen.getByRole("heading", { name: "Noch niemand da" }));
  cleanup();
  seite({ code: "ABCD", spieler: [spieler("Anna")], fehler: null });
  expect(screen.getByRole("heading", { name: "Einer ist da" }));
});

test("online: Link statt QR-Code, der DJ zählt mit", async () => {
  const writeText = vi.fn(async () => {});
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  seite({ code: "ABCD", dj: "Dana", spieler: [spieler("Anna")], fehler: null });
  expect(screen.queryByTitle("QR-Code für Raum ABCD")).toBeNull();
  expect(screen.getByRole("heading", { name: "2 sind da" })).toBeDefined();
  expect(screen.getAllByRole("listitem").map((z) => z.textContent)).toEqual([
    "Dana",
    "Anna",
  ]);
  fireEvent.click(screen.getByRole("button", { name: "Link kopieren" }));
  expect(await screen.findByRole("button", { name: "Kopiert" })).toBeDefined();
  expect(writeText).toHaveBeenCalledWith(
    expect.stringMatching(/^http.*\/raum\/ABCD$/),
  );
});

test("ein Fehler der Verbindung steht als Meldung da", () => {
  seite({ code: "ABCD", spieler: [], fehler: "Keine Verbindung zum Raum." });
  expect(screen.getByRole("alert").textContent).toBe(
    "Keine Verbindung zum Raum.",
  );
});

test("DJ-Name: meldet erst beim Verlassen, nur neue, gültige und freie Namen", () => {
  const onName = vi.fn();
  render(<DjName name="DJ" vergeben={["Anna"]} onName={onName} />);
  const feld = screen.getByLabelText<HTMLInputElement>("Dein Name");
  const eintragen = (wert: string) => {
    fireEvent.change(feld, { target: { value: wert } });
    expect(onName).not.toHaveBeenCalled();
    fireEvent.blur(feld);
  };
  expect(feld.value).toBe("DJ");
  eintragen("DJ");
  eintragen("   ");
  expect(feld.value).toBe("DJ");
  eintragen("anna");
  expect(screen.getByRole("alert").className).toBe("meldung");
  expect(screen.getByText("Name schon vergeben")).toBeDefined();
  expect(onName).not.toHaveBeenCalled();
  eintragen(" Dana ");
  expect(onName).toHaveBeenCalledExactlyOnceWith("Dana");
  expect(screen.queryByText("Name schon vergeben")).toBeNull();
});

test("Menü: Abmelden nur mit Anmeldung, Raum schließen nur mit Raum", () => {
  const onAbmelden = vi.fn();
  const onSchliessen = vi.fn();
  render(<RaumMenue onAbmelden={onAbmelden} onSchliessen={onSchliessen} />);
  const knopf = screen.getByRole("button", { name: "Menü" });
  expect(knopf.getAttribute("aria-expanded")).toBe("false");
  expect(screen.queryByRole("button", { name: "Raum schließen" })).toBeNull();
  fireEvent.click(knopf);
  expect(screen.getByText("Der Raum bleibt offen.")).toBeDefined();
  fireEvent.click(screen.getByRole("button", { name: "Raum schließen" }));
  expect(onSchliessen).toHaveBeenCalledOnce();
  // Nach der Wahl ist das Menü zu, Escape schließt es auch.
  expect(knopf.getAttribute("aria-expanded")).toBe("false");
  fireEvent.click(knopf);
  fireEvent.keyDown(document, { key: "Escape" });
  expect(knopf.getAttribute("aria-expanded")).toBe("false");
  cleanup();
  render(<RaumMenue onSchliessen={onSchliessen} />);
  fireEvent.click(screen.getByRole("button", { name: "Menü" }));
  expect(
    screen.queryByRole("button", { name: "Von Spotify abmelden" }),
  ).toBeNull();
});

const partyhits: Playlist = {
  id: "p1",
  name: "Partyhits",
  anzahlSongs: 98,
  cover: "https://i.scdn.co/partyhits",
};
const rock: Playlist = {
  id: "p2",
  name: "Rock Hymnen",
  anzahlSongs: 52,
  cover: null,
};

function auswahl(props: Partial<Parameters<typeof PlaylistAuswahl>[0]> = {}) {
  const onWaehlen = vi.fn();
  const { container } = render(
    <PlaylistAuswahl
      playlists={[partyhits, rock]}
      gewaehlt={null}
      demoSongs={30}
      onWaehlen={onWaehlen}
      {...props}
    />,
  );
  return { onWaehlen, container };
}
const wahl = (name: RegExp) =>
  screen.getByRole<HTMLInputElement>("radio", { name });

test("je Playlist eine Zeile mit Name und Anzahl, ein Klick wählt sie", () => {
  const { onWaehlen } = auswahl({ gewaehlt: partyhits });
  expect(wahl(/^Partyhits.*98 Songs$/).checked).toBe(true);
  expect(wahl(/^Rock Hymnen.*52 Songs$/).checked).toBe(false);
  fireEvent.click(wahl(/^Rock Hymnen/));
  expect(onWaehlen).toHaveBeenCalledWith(rock);
});

test("die Demo steht als letzter Eintrag in der Liste", () => {
  const { onWaehlen } = auswahl();
  expect(screen.getAllByRole("radio").at(-1)).toBe(wahl(/^Demo/));
  fireEvent.click(wahl(/^Demo/));
  expect(onWaehlen).toHaveBeenCalledWith("demo");
});

test("mit Cover das Bild, ohne das erste Zeichen, auch ein Emoji ganz", () => {
  const { container } = auswahl({
    playlists: [partyhits, { ...rock, name: "🎸 Rock" }],
  });
  const bilder = container.querySelectorAll("img");
  expect(bilder).toHaveLength(1);
  expect(bilder[0].getAttribute("src")).toBe("https://i.scdn.co/partyhits");
  expect(bilder[0].getAttribute("alt")).toBe("");
  expect(screen.getByText("🎸")).toBeDefined();
});

test("ohne Playlists ein Hinweis, solange geladen wird keiner", () => {
  const hinweis =
    "Du hast noch keine eigene Playlist mit Songs. Leg in Spotify eine an und lade die Seite neu.";
  auswahl({ playlists: [] });
  expect(screen.getByText(hinweis)).toBeDefined();
  cleanup();
  auswahl({ playlists: null });
  expect(screen.queryByText(hinweis)).toBeNull();
});

test("„KI-generierte Playlist erstellen“ steht mit Info-Knopf getrennt vor den Playlists, aber nur angemeldet", () => {
  const onThemenliste = vi.fn();
  const onKiInfo = vi.fn();
  auswahl({ onThemenliste, onKiInfo });
  const knopf = screen.getByRole("button", {
    name: /^KI-generierte Playlist erstellen.*lokales KI-Modell benötigt$/,
  });
  const playlists = screen.getByRole("group", { name: "Playlist" });
  expect(playlists.contains(knopf)).toBe(false);
  expect(
    knopf.compareDocumentPosition(playlists) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  fireEvent.click(knopf);
  expect(onThemenliste).toHaveBeenCalledOnce();
  fireEvent.click(
    screen.getByRole("button", { name: "So nutzt du eine lokale KI" }),
  );
  expect(onKiInfo).toHaveBeenCalledOnce();
  cleanup();
  auswahl();
  expect(screen.queryByRole("button", { name: /KI/ })).toBeNull();
});

// Fund aus dem Review von PR 149.
test("auch mit der Anleitung auf der Bühne steht ein Fehler des Raums da", () => {
  render(
    <RaumSeite
      raum={{ code: "ABCD", spieler: [], fehler: "Keine Verbindung zum Raum." }}
      tafel={<p>Anleitung</p>}
      fuss={null}
    />,
  );
  expect(screen.getByRole("alert").textContent).toBe(
    "Keine Verbindung zum Raum.",
  );
});
