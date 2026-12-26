import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import PlaylistAuswahl from "@/app/ui/playlist-auswahl";
import type { Playlist } from "@/lib/spotify/playlists";

afterEach(cleanup);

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

function zeigen(
  playlists: Playlist[] | null,
  onModusAendern?: () => void,
  onThemenliste?: () => void,
) {
  const handler = { onWaehlen: vi.fn(), onDemo: vi.fn(), onAbmelden: vi.fn() };
  const { container } = render(
    <PlaylistAuswahl
      playlists={playlists}
      onModusAendern={onModusAendern}
      onThemenliste={onThemenliste}
      {...handler}
    />,
  );
  return { ...handler, container };
}

const knopf = (name: string | RegExp) =>
  screen.getByRole<HTMLButtonElement>("button", { name });

test("zeigt Titel und je Playlist eine Zeile mit Name und Anzahl", () => {
  zeigen([partyhits, rock]);
  expect(
    screen.getByRole("heading", { name: "Playlist wählen" }),
  ).toBeDefined();
  expect(knopf(/Partyhits/).textContent).toContain("98 Songs");
  expect(knopf(/Rock Hymnen/).textContent).toContain("52 Songs");
});

test("Zeile mit Cover zeigt das Bild, ohne Cover den ersten Buchstaben", () => {
  const { container } = zeigen([partyhits, rock]);
  const bilder = container.querySelectorAll("img");
  expect(bilder).toHaveLength(1);
  expect(bilder[0].getAttribute("src")).toBe("https://i.scdn.co/partyhits");
  expect(bilder[0].getAttribute("alt")).toBe("");
  expect(screen.getByText("R")).toBeDefined();
});

test("Klick wählt, erst Weiter ruft onWaehlen mit der Playlist", () => {
  const { onWaehlen } = zeigen([partyhits, rock]);
  fireEvent.click(knopf(/Rock Hymnen/));
  expect(knopf(/Rock Hymnen/).getAttribute("aria-pressed")).toBe("true");
  expect(knopf(/Partyhits/).getAttribute("aria-pressed")).toBe("false");
  expect(onWaehlen).not.toHaveBeenCalled();
  fireEvent.click(knopf(/^Weiter/));
  expect(onWaehlen).toHaveBeenCalledWith(rock);
});

test("ohne Wahl ist Weiter aus, genau ein Hauptknopf", () => {
  zeigen([partyhits, rock]);
  expect(knopf(/^Weiter/).disabled).toBe(true);
  expect(document.querySelectorAll(".haupt-knopf")).toHaveLength(1);
});

test("ohne Playlists: Hinweis statt leerer Liste, solange geladen wird keiner", () => {
  const hinweis =
    "Du hast noch keine eigene Playlist mit Songs. Leg in Spotify eine an und lade die Seite neu.";
  zeigen([]);
  expect(screen.getByText(hinweis)).toBeDefined();
  cleanup();
  zeigen(null);
  expect(screen.queryByText(hinweis)).toBeNull();
});

test("Demo starten und Abmelden rufen ihre Handler", () => {
  const { onDemo, onAbmelden } = zeigen([partyhits]);
  fireEvent.click(knopf("Demo starten"));
  fireEvent.click(knopf("Abmelden"));
  expect(onDemo).toHaveBeenCalledOnce();
  expect(onAbmelden).toHaveBeenCalledOnce();
});

test("Modus ändern steht nur da, wenn es geht", () => {
  const onModusAendern = vi.fn();
  zeigen([partyhits], onModusAendern);
  fireEvent.click(knopf("Modus ändern"));
  expect(onModusAendern).toHaveBeenCalledOnce();
  cleanup();
  zeigen([partyhits]);
  expect(screen.queryByRole("button", { name: "Modus ändern" })).toBeNull();
});

test("Platzhalter zeigt ein Emoji am Namensanfang ganz", () => {
  zeigen([{ ...rock, name: "🎸 Rock" }]);
  expect(screen.getByText("🎸")).toBeDefined();
});

test("„Themenliste erstellen“ gibt es nur, wenn Themenlisten hier gehen", () => {
  zeigen([partyhits]);
  expect(screen.queryByRole("button", { name: /Themenliste/ })).toBeNull();
});

test("„Themenliste erstellen“ steht vorn, auch ohne eigene Playlist", () => {
  zeigen([partyhits, rock], undefined, vi.fn());
  expect(screen.getAllByRole("listitem")[0].textContent).toContain(
    "Themenliste erstellen",
  );
  cleanup();
  zeigen([], undefined, vi.fn());
  expect(knopf(/Themenliste erstellen/)).toBeDefined();
});

test("Themenliste gewählt und Weiter öffnet den Ablauf, eine Playlist hebt die Wahl auf", () => {
  const onThemenliste = vi.fn();
  const { onWaehlen } = zeigen([partyhits], undefined, onThemenliste);
  fireEvent.click(knopf(/Themenliste erstellen/));
  expect(onThemenliste).not.toHaveBeenCalled();
  fireEvent.click(knopf(/Weiter/));
  expect(onThemenliste).toHaveBeenCalledTimes(1);
  expect(onWaehlen).not.toHaveBeenCalled();

  fireEvent.click(knopf(/Partyhits/));
  expect(knopf(/Themenliste erstellen/).getAttribute("aria-pressed")).toBe(
    "false",
  );
  fireEvent.click(knopf(/Weiter/));
  expect(onWaehlen).toHaveBeenCalledWith(partyhits);
  expect(onThemenliste).toHaveBeenCalledTimes(1);
});
