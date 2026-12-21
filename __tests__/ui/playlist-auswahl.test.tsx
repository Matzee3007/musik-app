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

function zeigen(playlists: Playlist[] | null) {
  const handler = { onWaehlen: vi.fn(), onDemo: vi.fn(), onAbmelden: vi.fn() };
  const { container } = render(
    <PlaylistAuswahl playlists={playlists} {...handler} />,
  );
  return { ...handler, container };
}

test("zeigt Titel und je Playlist eine Kachel mit Name und Anzahl", () => {
  zeigen([partyhits, rock]);
  expect(
    screen.getByRole("heading", { name: "Playlist wählen" }),
  ).toBeDefined();
  expect(
    screen.getByRole("button", { name: /Partyhits/ }).textContent,
  ).toContain("98 Songs");
  expect(
    screen.getByRole("button", { name: /Rock Hymnen/ }).textContent,
  ).toContain("52 Songs");
});

test("Kachel mit Cover zeigt das Bild, ohne Cover den ersten Buchstaben", () => {
  const { container } = zeigen([partyhits, rock]);
  const bilder = container.querySelectorAll("img");
  expect(bilder).toHaveLength(1);
  expect(bilder[0].getAttribute("src")).toBe("https://i.scdn.co/partyhits");
  expect(bilder[0].getAttribute("alt")).toBe("");
  expect(screen.getByText("R")).toBeDefined();
});

test("Klick auf eine Kachel ruft onWaehlen mit der Playlist", () => {
  const { onWaehlen } = zeigen([partyhits, rock]);
  fireEvent.click(screen.getByRole("button", { name: /Rock Hymnen/ }));
  expect(onWaehlen).toHaveBeenCalledWith(rock);
});

test("ohne Playlists: Hinweis statt leerem Raster, solange geladen wird keiner", () => {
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
  fireEvent.click(screen.getByRole("button", { name: "Demo starten" }));
  fireEvent.click(screen.getByRole("button", { name: "Abmelden" }));
  expect(onDemo).toHaveBeenCalledOnce();
  expect(onAbmelden).toHaveBeenCalledOnce();
});

test("mit Modus steht er unter der Überschrift, ändern ruft onModusAendern", () => {
  const onModusAendern = vi.fn();
  render(
    <PlaylistAuswahl
      playlists={[partyhits]}
      modus="buzzer"
      onModusAendern={onModusAendern}
      onWaehlen={vi.fn()}
      onDemo={vi.fn()}
      onAbmelden={vi.fn()}
    />,
  );
  expect(
    screen.getByRole("button", { name: "Modus ändern" }).parentElement!
      .textContent,
  ).toContain("Seite B, Buzzer");
  fireEvent.click(screen.getByRole("button", { name: "Modus ändern" }));
  expect(onModusAendern).toHaveBeenCalledOnce();
});

test("ohne Modus kein Hinweis", () => {
  zeigen([partyhits]);
  expect(screen.queryByRole("button", { name: "Modus ändern" })).toBeNull();
});

test("Platzhalter zeigt ein Emoji am Namensanfang ganz", () => {
  zeigen([{ ...rock, name: "🎸 Rock" }]);
  expect(screen.getByText("🎸")).toBeDefined();
});

test("Playlist-Seite zeigt Seite B, Buzzer und nummeriert die Playlists", () => {
  render(
    <PlaylistAuswahl
      playlists={[partyhits, rock]}
      modus="buzzer"
      onModusAendern={vi.fn()}
      onWaehlen={vi.fn()}
      onDemo={vi.fn()}
      onAbmelden={vi.fn()}
    />,
  );
  expect(screen.getByText("Seite B, Buzzer")).toBeDefined();
  expect(
    screen.getByRole("button", { name: /Rock Hymnen/ }).textContent,
  ).toMatch(/^02/);
});
