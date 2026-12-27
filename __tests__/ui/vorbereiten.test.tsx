import { StrictMode } from "react";
import { afterEach, expect, test, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { antwort } from "../hilfen/antwort";
import Vorbereiten from "@/app/ui/vorbereiten";
import { PlayerFehler, type Abspieler } from "@/lib/spotify/player";
import type { Playlist } from "@/lib/spotify/playlists";

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

const partyhits: Playlist = {
  id: "p1",
  name: "Partyhits",
  anzahlSongs: 1,
  cover: null,
};

const spotifySeite = antwort({
  next: null,
  items: [
    {
      is_local: false,
      item: {
        type: "track",
        id: "t1",
        name: "Bohemian Rhapsody",
        artists: [{ name: "Queen" }],
        album: { release_date: "2011-01-01" },
        external_ids: { isrc: "GBUM71029604" },
      },
    },
  ],
});

// Spotify-Adressen liefern die Songs, die eigene Route die Antworten der Reihe nach.
function netz(...jahrAntworten: (() => Response | Promise<Response>)[]) {
  let i = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) =>
      url.startsWith("https://api.spotify.com")
        ? spotifySeite.clone()
        : jahrAntworten[Math.min(i++, jahrAntworten.length - 1)](),
    ),
  );
}

function ansicht(
  verbinden: () => Promise<Abspieler> = async () => nachgebauterAbspieler(),
) {
  const onStarten = vi.fn();
  const { unmount } = render(
    <Vorbereiten
      playlist={partyhits}
      accessToken="a1"
      onStarten={onStarten}
      warten={async () => {}}
      verbinden={verbinden}
    />,
  );
  return { onStarten, unmount };
}

const starten = () =>
  screen.getByRole<HTMLButtonElement>("button", { name: "Spiel starten" });

function nachgebauterAbspieler(): Abspieler {
  return {
    aktivieren: vi.fn(async () => {}),
    abspielen: vi.fn(async () => {}),
    pausieren: vi.fn(async () => {}),
    fortsetzen: vi.fn(async () => {}),
    vonVorn: vi.fn(async () => {}),
    trennen: vi.fn(),
  };
}

test("lädt, bereitet vor und zeigt die Zahl der Songs, danach startet das Spiel", async () => {
  netz(() => antwort({ jahre: { GBUM71029604: 1975 } }));
  const { onStarten } = ansicht();
  expect(starten().disabled).toBe(true);
  expect(await screen.findByText("1 Song bereit.")).toBeDefined();
  // 1975 ist sicher, also kein Hinweis.
  expect(screen.queryByText(/unsicherem Jahr/)).toBeNull();
  await waitFor(() => expect(starten().disabled).toBe(false));
  fireEvent.click(starten());
  const [songs] = onStarten.mock.calls[0];
  expect(songs).toHaveLength(1);
  expect(songs[0]).toMatchObject({ jahr: 1975 });
});

test("nach dem Vorbereiten stehen keine Titel und Jahre, nur die Zahl der unsicheren", async () => {
  // MusicBrainz kennt den Song nicht, das Jahr ist unsicher.
  netz(() => antwort({ jahre: { GBUM71029604: null } }));
  ansicht();
  await screen.findByText("1 Song bereit.");
  expect(
    screen.getByText("1 Song mit unsicherem Jahr. Prüfe es bei der Auflösung."),
  ).toBeDefined();
  expect(screen.queryByRole("table")).toBeNull();
  expect(screen.queryByText(/Bohemian Rhapsody/)).toBeNull();
  expect(screen.queryByText(/2011/)).toBeNull();
});

test("ohne spielbare Songs kein Spiel", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => antwort({ next: null, items: [] })),
  );
  ansicht();
  expect(
    await screen.findByText(
      "Keine spielbaren Songs. Wähle eine andere Playlist.",
    ),
  ).toBeDefined();
  expect(starten().disabled).toBe(true);
});

test("bereitet auch im StrictMode nur einmal vor", async () => {
  netz(() => antwort({ jahre: { GBUM71029604: 1975 } }));
  render(
    <StrictMode>
      <Vorbereiten
        playlist={partyhits}
        accessToken="a1"
        onStarten={vi.fn()}
        warten={async () => {}}
      />
    </StrictMode>,
  );
  await screen.findByText("1 Song bereit.");
  const urls = vi.mocked(fetch).mock.calls.map(([url]) => String(url));
  expect(
    urls.filter((u) => u.startsWith("/api/erscheinungsjahr")),
  ).toHaveLength(1);
  expect(
    urls.filter((u) => u.startsWith("https://api.spotify.com")),
  ).toHaveLength(1);
});

test("überlastetes MusicBrainz zeigt die Meldung, Nochmal versuchen setzt fort", async () => {
  const beschaeftigt = () => antwort({ fehler: "beschäftigt" }, 503);
  // Zehn Versuche schlagen fehl (siehe lib/vorbereiten.ts), erst danach die Meldung.
  netz(...Array<() => Response>(10).fill(beschaeftigt), () =>
    antwort({ jahre: { GBUM71029604: 1975 } }),
  );
  ansicht();
  expect(
    await screen.findByText("MusicBrainz ist gerade überlastet."),
  ).toBeDefined();
  fireEvent.click(screen.getByRole("button", { name: "Nochmal versuchen" }));
  expect(await screen.findByText("1 Song bereit.")).toBeDefined();
});

test("gibt Spotify die Songs nicht heraus (403), zeigt die Ansicht eine Meldung statt zu laden", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      antwort({ error: { status: 403, message: "Forbidden" } }, 403),
    ),
  );
  ansicht();
  expect(
    await screen.findByText(
      "Spotify gibt die Songs dieser Playlist nicht heraus. Kopiere sie in eine eigene Playlist.",
    ),
  ).toBeDefined();
  expect(screen.queryByText("Songs werden geladen")).toBeNull();
  // Die Playlist bleibt gesperrt, ein neuer Versuch hilft nicht.
  expect(
    screen.queryByRole("button", { name: "Nochmal versuchen" }),
  ).toBeNull();
});

test("ohne Netz zeigt die Ansicht eine Meldung, Nochmal versuchen lädt neu", async () => {
  let online = false;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (!online) throw new TypeError("Failed to fetch");
      return url.startsWith("https://api.spotify.com")
        ? spotifySeite.clone()
        : antwort({ jahre: { GBUM71029604: 1975 } });
    }),
  );
  ansicht();
  expect(
    await screen.findByText(
      "Keine Verbindung. Prüfe das Internet und versuch es nochmal.",
    ),
  ).toBeDefined();
  online = true;
  fireEvent.click(screen.getByRole("button", { name: "Nochmal versuchen" }));
  expect(await screen.findByText("1 Song bereit.")).toBeDefined();
});

test("zeigt beim Vorbereiten den Fortschritt", async () => {
  let freigeben = () => {};
  netz(
    () =>
      new Promise<Response>((fertig) => {
        freigeben = () => fertig(antwort({ jahre: { GBUM71029604: 1975 } }));
      }),
  );
  ansicht();
  const balken = await screen.findByRole("progressbar", {
    name: "Jahre gesucht",
  });
  expect(balken.getAttribute("aria-valuenow")).toBe("0");
  expect(balken.getAttribute("aria-valuemax")).toBe("1");
  expect(screen.getByText("0 von 1")).toBeDefined();
  expect(starten().disabled).toBe(true);
  expect(document.querySelectorAll(".haupt-knopf")).toHaveLength(1);
  freigeben();
  expect(await screen.findByText("1 Song bereit.")).toBeDefined();
});

test("Spiel starten aktiviert den Player im Klick und gibt ihn weiter, ohne ihn zu trennen", async () => {
  netz(() => antwort({ jahre: { GBUM71029604: 1975 } }));
  const abspieler = nachgebauterAbspieler();
  const { onStarten, unmount } = ansicht(async () => abspieler);
  await screen.findByText("1 Song bereit.");
  await waitFor(() =>
    expect(screen.queryByText("Musik wird verbunden …")).toBeNull(),
  );
  fireEvent.click(starten());
  expect(abspieler.aktivieren).toHaveBeenCalledTimes(1);
  expect(onStarten).toHaveBeenCalledWith(expect.any(Array), abspieler);
  unmount();
  expect(abspieler.trennen).not.toHaveBeenCalled();
});

test("ohne Premium: Meldung, das Spiel startet trotzdem ohne Musik", async () => {
  netz(() => antwort({ jahre: { GBUM71029604: 1975 } }));
  const { onStarten } = ansicht(async () => {
    throw new PlayerFehler("Spotify Premium nötig.");
  });
  expect(
    await screen.findByText(/Musik nicht verfügbar: Spotify Premium nötig\./),
  ).toBeDefined();
  fireEvent.click(starten());
  expect(onStarten).toHaveBeenCalledWith(expect.any(Array), undefined);
});

test("Zurück während des Vorbereitens: danach keine Anfrage mehr", async () => {
  // 26 Songs: eine Anfrage fragt 25, ohne Abbruch käme eine zweite.
  const track = (i: number) => ({
    is_local: false,
    item: {
      type: "track",
      id: `t${i}`,
      name: `t${i}`,
      artists: [{ name: "Queen" }],
      album: { release_date: "2011" },
      external_ids: { isrc: `GBUM71029${String(i).padStart(3, "0")}` },
    },
  });
  let ansichtWeg = () => {};
  const fetch = vi.fn(async (url: string) => {
    if (url.startsWith("https://api.spotify.com")) {
      return antwort({
        next: null,
        items: Array.from({ length: 26 }, (_, i) => track(i)),
      });
    }
    // Nach der ersten Antwort klickt der DJ "Zurück", die Ansicht verschwindet.
    queueMicrotask(() => ansichtWeg());
    return antwort({ jahre: {} });
  });
  vi.stubGlobal("fetch", fetch);
  ansichtWeg = ansicht().unmount;
  await new Promise((fertig) => setTimeout(fertig, 50));
  const anRoute = fetch.mock.calls.filter(([url]) =>
    String(url).startsWith("/api/erscheinungsjahr"),
  );
  expect(anRoute).toHaveLength(1);
});

test("ohne Spielstart wird der Player getrennt", async () => {
  netz(() => antwort({ jahre: { GBUM71029604: 1975 } }));
  const abspieler = nachgebauterAbspieler();
  const { unmount } = ansicht(async () => abspieler);
  await screen.findByText("1 Song bereit.");
  await waitFor(() =>
    expect(screen.queryByText("Musik wird verbunden …")).toBeNull(),
  );
  expect(abspieler.trennen).not.toHaveBeenCalled();
  unmount();
  expect(abspieler.trennen).toHaveBeenCalledTimes(1);
});

// Funde aus dem Review von PR 148: Ein zu früher Start spielte den ganzen Abend ohne Musik.
test("startet erst, wenn die Musik verbunden ist", async () => {
  netz(() => antwort({ jahre: { GBUM71029604: 1975 } }));
  const verbindung = Promise.withResolvers<Abspieler>();
  const { onStarten } = ansicht(() => verbindung.promise);
  expect(await screen.findByText("Musik wird verbunden …")).toBeDefined();
  expect(starten().disabled).toBe(true);
  const abspieler = nachgebauterAbspieler();
  verbindung.resolve(abspieler);
  await waitFor(() => expect(starten().disabled).toBe(false));
  fireEvent.click(starten());
  expect(onStarten).toHaveBeenCalledWith(expect.any(Array), abspieler);
});

test("antwortet Spotify zehn Sekunden nicht, geht es ohne Musik, ein später Player kommt noch dazu", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  try {
    netz(() => antwort({ jahre: { GBUM71029604: 1975 } }));
    const verbindung = Promise.withResolvers<Abspieler>();
    ansicht(() => verbindung.promise);
    await screen.findByText("Musik wird verbunden …");
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(
      screen.getByText("Musik nicht verfügbar: Spotify antwortet nicht."),
    ).toBeDefined();
    expect(starten().disabled).toBe(false);
    await act(async () => verbindung.resolve(nachgebauterAbspieler()));
    expect(screen.queryByText(/Musik nicht verfügbar/)).toBeNull();
  } finally {
    vi.useRealTimers();
  }
});

test("verbindet sich der Player erst nach dem Verlassen, wird er getrennt", async () => {
  netz(() => antwort({ jahre: { GBUM71029604: 1975 } }));
  const verbindung = Promise.withResolvers<Abspieler>();
  const { unmount } = ansicht(() => verbindung.promise);
  await screen.findByText("Musik wird verbunden …");
  unmount();
  const abspieler = nachgebauterAbspieler();
  verbindung.resolve(abspieler);
  await waitFor(() => expect(abspieler.trennen).toHaveBeenCalledOnce());
});
