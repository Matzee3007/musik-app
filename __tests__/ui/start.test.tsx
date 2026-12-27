import { StrictMode } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { antwort } from "../hilfen/antwort";
import { song } from "../hilfen/katalog-song";
import { nachgebauterRaum } from "../hilfen/raum-kanal";
import Start from "@/app/ui/start";
import { tischRaumLaden, tischRaumSpeichern } from "@/lib/raum/speicher";
import {
  eroeffnenAbholen,
  eroeffnenVormerken,
  spielartLaden,
  spielartSpeichern,
} from "@/lib/raum/spielart";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

// Ohne die Pausen zwischen den Suchen bei Spotify.
vi.mock("@/lib/themenliste/auffuellen", async (original) => {
  const echt = await original<typeof import("@/lib/themenliste/auffuellen")>();
  return {
    ...echt,
    auffuellen: (p: Parameters<typeof echt.auffuellen>[0]) =>
      echt.auffuellen({ ...p, warten: async () => {} }),
  };
});

// Kein echter Player, der Test sieht, was mit ihm geschieht.
const abspieler = vi.hoisted(() => ({
  aktivieren: vi.fn(async () => {}),
  abspielen: vi.fn(async () => {}),
  pausieren: vi.fn(async () => {}),
  fortsetzen: vi.fn(async () => {}),
  vonVorn: vi.fn(async () => {}),
  trennen: vi.fn(),
}));
vi.mock("@/lib/spotify/player", async (original) => ({
  ...(await original<typeof import("@/lib/spotify/player")>()),
  playerVerbinden: async () => abspieler,
}));

// Ohne Supabase wie in den Vorschauen, Tests mit Raum schalten es ein.
beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");
});

function mitSupabase() {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://x.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_abc");
}

afterEach(() => {
  push.mockClear();
  for (const f of Object.values(abspieler)) f.mockClear();
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

// Wählt auf der Startseite und eröffnet die Demo, danach steht die Raum-Seite.
async function demoEroeffnen(...wahl: RegExp[]) {
  const demo = await screen.findByRole("button", { name: "Demo ohne Spotify" });
  for (const name of wahl) {
    fireEvent.click(screen.getByRole("radio", { name }));
  }
  fireEvent.click(demo);
}

const spielartZeile = () => document.querySelector(".art span")!.textContent;
const eintrag = (name: RegExp) =>
  screen.findByRole<HTMLInputElement>("radio", { name });
const starten = () =>
  screen.getByRole<HTMLButtonElement>("button", { name: "Spiel starten" });

function menueWahl(name: string) {
  fireEvent.click(screen.getByRole("button", { name: "Menü" }));
  fireEvent.click(screen.getByRole("button", { name }));
}

test("abgemeldet: Anmelden und Demo, die Demo startet das Spiel aus Phase 1", async () => {
  vi.stubEnv("NEXT_PUBLIC_SPOTIFY_CLIENT_ID", "abc");
  render(<Start />);
  const anmelden = await screen.findByRole<HTMLButtonElement>("button", {
    name: "Mit Spotify anmelden",
  });
  expect(anmelden.disabled).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Demo ohne Spotify" }));
  expect(screen.getByRole("button", { name: "Spiel starten" })).toBeDefined();
});

test("ohne Client-ID ist Anmelden aus und ein Hinweis erklärt warum", async () => {
  vi.stubEnv("NEXT_PUBLIC_SPOTIFY_CLIENT_ID", "");
  render(<Start />);
  const anmelden = await screen.findByRole<HTMLButtonElement>("button", {
    name: "Mit Spotify anmelden",
  });
  expect(anmelden.disabled).toBe(true);
  expect(
    screen.getByText(
      "Spotify ist hier nicht eingerichtet, nur die Demo. Lokal: NEXT_PUBLIC_SPOTIFY_CLIENT_ID in .env.local eintragen.",
    ),
  ).toBeDefined();
  expect(
    screen.getByRole<HTMLButtonElement>("button", { name: "Demo ohne Spotify" })
      .disabled,
  ).toBe(false);
});

function angemeldet(ablauf: number) {
  localStorage.setItem(
    "musik-app:spotify-token",
    JSON.stringify({ accessToken: "a1", refreshToken: "r1", ablauf }),
  );
}

test("angemeldet: Playlists mit Anzahl, Abmelden führt zurück zum Anmelden", async () => {
  vi.stubEnv("NEXT_PUBLIC_SPOTIFY_CLIENT_ID", "abc");
  angemeldet(Date.now() + 3_600_000);
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) =>
      url.endsWith("/v1/me")
        ? antwort({ id: "dj" })
        : antwort({
            items: [
              {
                id: "p1",
                name: "Partyhits",
                owner: { id: "dj" },
                items: { total: 98 },
              },
            ],
            next: null,
          }),
    ),
  );
  render(<Start />);
  await eintrag(/Partyhits.*98 Songs/);
  menueWahl("Von Spotify abmelden");
  expect(
    await screen.findByRole("button", { name: "Mit Spotify anmelden" }),
  ).toBeDefined();
  expect(localStorage.getItem("musik-app:spotify-token")).toBeNull();
});

test("entzogener Zugriff zeigt wieder „Mit Spotify anmelden“", async () => {
  vi.stubEnv("NEXT_PUBLIC_SPOTIFY_CLIENT_ID", "abc");
  angemeldet(0);
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => antwort({ error: "invalid_grant" }, 400)),
  );
  render(<Start />);
  expect(
    await screen.findByRole("button", { name: "Mit Spotify anmelden" }),
  ).toBeDefined();
});

test("ohne Netz: Anmelden und Demo mit Hinweis, das Token bleibt gespeichert", async () => {
  vi.stubEnv("NEXT_PUBLIC_SPOTIFY_CLIENT_ID", "abc");
  angemeldet(0);
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    }),
  );
  render(<Start />);
  expect(
    await screen.findByRole("button", { name: "Mit Spotify anmelden" }),
  ).toBeDefined();
  expect(
    screen.getByText(
      "Spotify ist gerade nicht erreichbar. Verbindung prüfen und die Seite neu laden.",
    ),
  ).toBeDefined();
  expect(
    screen.getByRole("button", { name: "Demo ohne Spotify" }),
  ).toBeDefined();
  expect(localStorage.getItem("musik-app:spotify-token")).not.toBeNull();
});

test("im Raum ohne Netz: Raum-Seite mit Hinweis, das Token bleibt gespeichert", async () => {
  mitSupabase();
  vi.stubEnv("NEXT_PUBLIC_SPOTIFY_CLIENT_ID", "abc");
  angemeldet(0);
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    }),
  );
  tischRaumSpeichern({ code: "ABCD", bekannt: [] });
  render(<Start kanalOeffnen={nachgebauterRaum().oeffnen} />);
  expect(
    await screen.findByText(
      "Spotify ist gerade nicht erreichbar. Verbindung prüfen und die Seite neu laden.",
    ),
  ).toBeDefined();
  expect(screen.getByText("ABCD")).toBeDefined();
  expect(localStorage.getItem("musik-app:spotify-token")).not.toBeNull();
});

test("ohne Netz mit gültigem Token: Hinweis statt leerer Playlist-Liste", async () => {
  vi.stubEnv("NEXT_PUBLIC_SPOTIFY_CLIENT_ID", "abc");
  angemeldet(Date.now() + 3_600_000);
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    }),
  );
  render(<Start />);
  expect(
    await screen.findByText(
      "Spotify ist gerade nicht erreichbar. Verbindung prüfen und die Seite neu laden.",
    ),
  ).toBeDefined();
  expect(localStorage.getItem("musik-app:spotify-token")).not.toBeNull();
});

test("lehnt Spotify das Token beim Laden ab, wird abgemeldet", async () => {
  vi.stubEnv("NEXT_PUBLIC_SPOTIFY_CLIENT_ID", "abc");
  angemeldet(Date.now() + 3_600_000);
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => antwort({ error: { status: 401 } }, 401)),
  );
  render(<Start />);
  expect(
    await screen.findByRole("button", { name: "Mit Spotify anmelden" }),
  ).toBeDefined();
  expect(localStorage.getItem("musik-app:spotify-token")).toBeNull();
});

test("ein Klick auf eine Playlist bereitet sie auf derselben Seite vor", async () => {
  vi.stubEnv("NEXT_PUBLIC_SPOTIFY_CLIENT_ID", "abc");
  angemeldet(Date.now() + 3_600_000);
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) =>
      url.endsWith("/v1/me")
        ? antwort({ id: "dj" })
        : url.includes("/me/playlists")
          ? antwort({
              items: [
                {
                  id: "p1",
                  name: "Partyhits",
                  owner: { id: "dj" },
                  items: { total: 98 },
                },
              ],
              next: null,
            })
          : antwort({ items: [], next: null }),
    ),
  );
  render(<Start />);
  const partyhits = await eintrag(/Partyhits/);
  expect(starten().disabled).toBe(true);
  fireEvent.click(partyhits);
  expect(partyhits.checked).toBe(true);
  await screen.findByText(/Keine spielbaren Songs/);
  expect(starten().disabled).toBe(true);
});

// Angemeldet mit gültigem Token, Spotify liefert keine Playlists.
function angemeldetOhnePlaylists() {
  vi.stubEnv("NEXT_PUBLIC_SPOTIFY_CLIENT_ID", "abc");
  angemeldet(Date.now() + 3_600_000);
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) =>
      url.endsWith("/v1/me")
        ? antwort({ id: "dj" })
        : antwort({ items: [], next: null }),
    ),
  );
}

test("angemeldet: Raum eröffnen ohne Umweg über Spotify, erst dann Raum und Kanal", async () => {
  mitSupabase();
  angemeldetOhnePlaylists();
  const kanalOeffnen = vi.fn(nachgebauterRaum().oeffnen);
  render(<Start kanalOeffnen={kanalOeffnen} />);
  const eroeffnen = await screen.findByRole("button", {
    name: "Raum eröffnen",
  });
  fireEvent.click(screen.getByRole("radio", { name: /^Buzzer-Modus/ }));
  // Vor dem Klick gibt es weder Raum noch Kanal.
  expect(tischRaumLaden()).toBeNull();
  expect(kanalOeffnen).not.toHaveBeenCalled();
  fireEvent.click(eroeffnen);
  const raum = tischRaumLaden();
  expect(raum).toMatchObject({ modus: "buzzer" });
  expect(raum?.dj).toBeUndefined();
  expect(raum?.code).toMatch(/^[A-Z]{4}$/);
  expect(screen.getByText(raum!.code)).toBeDefined();
  expect(kanalOeffnen).toHaveBeenCalled();
  expect(sessionStorage.getItem("musik-app:anmeldung")).toBeNull();
  expect(spielartZeile()).toBe("Lokal, Buzzer-Modus");
});

test("Mit Spotify eröffnen merkt Wahl und Vorhaben und startet die Anmeldung", async () => {
  mitSupabase();
  vi.stubEnv("NEXT_PUBLIC_SPOTIFY_CLIENT_ID", "abc");
  render(<Start kanalOeffnen={nachgebauterRaum().oeffnen} />);
  const eroeffnen = await screen.findByRole("button", {
    name: "Mit Spotify eröffnen",
  });
  fireEvent.click(screen.getByRole("radio", { name: /^Online-Modus/ }));
  fireEvent.click(screen.getByRole("radio", { name: /^Buzzer-Modus/ }));
  fireEvent.click(eroeffnen);
  await waitFor(() =>
    expect(sessionStorage.getItem("musik-app:anmeldung")).not.toBeNull(),
  );
  expect(spielartLaden()).toEqual({ modus: "buzzer", online: true });
  expect(eroeffnenAbholen()).toBe(true);
  expect(tischRaumLaden()).toBeNull();
});

test("zurück von Spotify entsteht der vorgemerkte Raum, auch im StrictMode nur einer", async () => {
  mitSupabase();
  angemeldetOhnePlaylists();
  spielartSpeichern({ modus: "buzzer", online: true });
  eroeffnenVormerken();
  render(
    <StrictMode>
      <Start kanalOeffnen={nachgebauterRaum().oeffnen} />
    </StrictMode>,
  );
  await screen.findByRole("group", { name: "Playlist" });
  const raum = tischRaumLaden();
  expect(raum).toMatchObject({ modus: "buzzer", dj: "DJ" });
  expect(screen.getByText(raum!.code)).toBeDefined();
  expect(eroeffnenAbholen()).toBe(false);
});

test("ohne Vormerkung entsteht kein Raum, die gemerkte Wahl steht auf der Startseite", async () => {
  mitSupabase();
  angemeldetOhnePlaylists();
  spielartSpeichern({ modus: "buzzer", online: true });
  render(<Start kanalOeffnen={nachgebauterRaum().oeffnen} />);
  await screen.findByRole("button", { name: "Raum eröffnen" });
  expect(tischRaumLaden()).toBeNull();
  for (const name of [/^Buzzer-Modus/, /^Online-Modus/]) {
    expect(screen.getByRole<HTMLInputElement>("radio", { name }).checked).toBe(
      true,
    );
  }
});

test("eine Vormerkung ersetzt keinen offenen Raum", async () => {
  mitSupabase();
  angemeldetOhnePlaylists();
  tischRaumSpeichern({ code: "ABCD", bekannt: [], modus: "normal" });
  eroeffnenVormerken();
  render(<Start kanalOeffnen={nachgebauterRaum().oeffnen} />);
  await screen.findByRole("group", { name: "Playlist" });
  expect(tischRaumLaden()).toMatchObject({ code: "ABCD" });
  expect(eroeffnenAbholen()).toBe(false);
});

test("Online-Modus eröffnet einen Online-Raum, der DJ heißt zuerst „DJ“", async () => {
  mitSupabase();
  render(<Start kanalOeffnen={nachgebauterRaum().oeffnen} />);
  await demoEroeffnen(/^Online-Modus/);
  expect(tischRaumLaden()).toMatchObject({ dj: "DJ", modus: "normal" });
  fireEvent.click(screen.getByRole("button", { name: "Spiel starten" }));
  expect(screen.getAllByRole("button", { name: /^Feld / })).toHaveLength(25);
});

test("Demo ohne Anmeldung: Wahl, Raum-Seite, dann Spiel im gewählten Modus", async () => {
  mitSupabase();
  render(<Start kanalOeffnen={nachgebauterRaum().oeffnen} />);
  await demoEroeffnen(/^Buzzer-Modus/);
  expect(screen.getByRole("button", { name: "Menü" })).toBeDefined();
  fireEvent.click(screen.getByRole("button", { name: "Spiel starten" }));
  fireEvent.click(screen.getByRole("button", { name: "Rad drehen" }));
  fireEvent.transitionEnd(screen.getByRole("img", { name: "Rad" }));
  expect(
    screen.getByText("Wer zuerst am Handy buzzert, antwortet laut."),
  ).toBeDefined();
});

test("die Raum-Seite nennt Modus und Ort und hat einen Hauptknopf", async () => {
  mitSupabase();
  render(<Start kanalOeffnen={nachgebauterRaum().oeffnen} />);
  await demoEroeffnen(/^Online-Modus/);
  expect(screen.getByRole("heading", { name: "Modus" })).toBeDefined();
  expect(spielartZeile()).toBe("Online, klassisches Bingo");
  expect(document.querySelectorAll(".haupt-knopf")).toHaveLength(1);
  expect(starten().disabled).toBe(false);
});

test("der DJ ändert seinen Namen, der Raum merkt ihn sich", async () => {
  mitSupabase();
  const raum = nachgebauterRaum();
  render(<Start kanalOeffnen={raum.oeffnen} />);
  await demoEroeffnen(/^Online-Modus/);
  const feld = screen.getByLabelText<HTMLInputElement>("Dein Name");
  expect(feld.value).toBe("DJ");
  fireEvent.change(feld, { target: { value: "Dana" } });
  fireEvent.blur(feld);
  expect(tischRaumLaden()).toMatchObject({ dj: "Dana" });
  await waitFor(() =>
    expect(raum.angemeldet.at(-1)).toMatchObject({ name: "Dana" }),
  );
});

test("Demo im Raum zeigt den Tisch ohne Karte und meldet den Stand", async () => {
  mitSupabase();
  tischRaumSpeichern({ code: "ABCD", bekannt: [], modus: "normal" });
  const raum = nachgebauterRaum();
  render(<Start kanalOeffnen={raum.oeffnen} />);
  fireEvent.click(await eintrag(/^Demo/));
  fireEvent.click(starten());
  expect(screen.getByRole("region", { name: "Tisch" })).toBeDefined();
  expect(screen.queryByRole("region", { name: "Karte" })).toBeNull();
  await waitFor(() =>
    expect(raum.gesendet.at(-1)).toMatchObject({
      art: "tisch",
      stand: { runde: null, bingo: [] },
    }),
  );
});

test("nach dem Neuladen öffnet ein gespeicherter Raum die Raum-Seite mit seinem Modus", async () => {
  mitSupabase();
  angemeldetOhnePlaylists();
  tischRaumSpeichern({ code: "ABCD", bekannt: [], modus: "buzzer" });
  render(<Start kanalOeffnen={nachgebauterRaum().oeffnen} />);
  expect(await screen.findByText("ABCD")).toBeDefined();
  expect(
    screen.queryByRole("heading", { name: "Bingo mit euren Songs" }),
  ).toBeNull();
  expect(spielartZeile()).toBe("Lokal, Buzzer-Modus");
});

test("ein alter Raum ohne Modus öffnet die Raum-Seite und spielt klassisch", async () => {
  mitSupabase();
  angemeldetOhnePlaylists();
  tischRaumSpeichern({ code: "ABCD", bekannt: [] });
  render(<Start kanalOeffnen={nachgebauterRaum().oeffnen} />);
  await screen.findByText("ABCD");
  expect(spielartZeile()).toBe("Lokal, klassisches Bingo");
});

test("Modus ändern im offenen Raum behält den Code und speichert den neuen Modus", async () => {
  mitSupabase();
  angemeldetOhnePlaylists();
  tischRaumSpeichern({ code: "ABCD", bekannt: ["Anna"], modus: "normal" });
  const raum = nachgebauterRaum();
  render(<Start kanalOeffnen={raum.oeffnen} />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Modus und Ort ändern" }),
  );
  // Die Startseite zeigt die Wahl des Raums, die Verbindung bleibt.
  expect(
    screen.getByRole<HTMLInputElement>("radio", { name: /^Klassisches/ })
      .checked,
  ).toBe(true);
  fireEvent.click(screen.getByRole("radio", { name: /^Buzzer-Modus/ }));
  fireEvent.click(screen.getByRole("button", { name: "Zurück in den Raum" }));
  expect(spielartZeile()).toBe("Lokal, Buzzer-Modus");
  expect(tischRaumLaden()).toMatchObject({
    code: "ABCD",
    bekannt: ["Anna"],
    modus: "buzzer",
  });
  expect(screen.getByText("ABCD")).toBeDefined();
  expect(raum.gesendet.filter((n) => n.art === "geschlossen")).toHaveLength(0);
});

test("Raum schließen führt zurück zur Startseite", async () => {
  mitSupabase();
  angemeldetOhnePlaylists();
  tischRaumSpeichern({ code: "ABCD", bekannt: [], modus: "buzzer" });
  vi.spyOn(window, "confirm").mockReturnValue(true);
  render(<Start kanalOeffnen={nachgebauterRaum().oeffnen} />);
  await screen.findByText("ABCD");
  menueWahl("Raum schließen");
  expect(
    await screen.findByRole("heading", { name: "Bingo mit euren Songs" }),
  ).toBeDefined();
  expect(tischRaumLaden()).toBeNull();
});

test("im Raum ohne Client-ID ist Anmelden aus, der Hinweis steht da, die Demo geht", async () => {
  mitSupabase();
  vi.stubEnv("NEXT_PUBLIC_SPOTIFY_CLIENT_ID", "");
  tischRaumSpeichern({ code: "ABCD", bekannt: [], modus: "buzzer" });
  render(<Start kanalOeffnen={nachgebauterRaum().oeffnen} />);
  const anmelden = await screen.findByRole<HTMLButtonElement>("button", {
    name: "Mit Spotify anmelden",
  });
  expect(anmelden.disabled).toBe(true);
  expect(screen.getByText(/Spotify ist hier nicht eingerichtet/)).toBeDefined();
  fireEvent.click(await eintrag(/^Demo/));
  fireEvent.click(starten());
  expect(screen.getByRole("button", { name: "Rad drehen" })).toBeDefined();
  // Ohne Anmeldung führt Demo beenden zurück auf die Raum-Seite.
  vi.spyOn(window, "confirm").mockReturnValue(true);
  fireEvent.click(screen.getByRole("button", { name: "Menü" }));
  fireEvent.click(screen.getByRole("button", { name: "Demo beenden" }));
  expect(await eintrag(/^Demo/)).toBeDefined();
  expect(screen.getByText("ABCD")).toBeDefined();
});

test("ohne Raum steht die Startseite mit Anmelden, Demo und Beitreten", async () => {
  mitSupabase();
  render(<Start kanalOeffnen={nachgebauterRaum().oeffnen} />);
  await screen.findByRole("button", { name: "Mit Spotify eröffnen" });
  expect(
    screen.getByRole("button", { name: "Demo ohne Spotify" }),
  ).toBeDefined();
  expect(screen.getByLabelText("Raum-Code")).toBeDefined();
  expect(screen.queryByRole("button", { name: "Menü" })).toBeNull();
});

test("Beitreten öffnet den Raum mit dem gelesenen Code", async () => {
  mitSupabase();
  render(<Start kanalOeffnen={nachgebauterRaum().oeffnen} />);
  const beitreten = await screen.findByRole<HTMLButtonElement>("button", {
    name: "Beitreten",
  });
  expect(beitreten.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText("Raum-Code"), {
    target: { value: "ab cd" },
  });
  expect(beitreten.disabled).toBe(false);
  fireEvent.click(beitreten);
  expect(push).toHaveBeenCalledWith("/raum/ABCD");
});

test("ohne Supabase: keine Modus-Wahl, die Demo führt zu Spiel starten", async () => {
  render(<Start kanalOeffnen={nachgebauterRaum().oeffnen} />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Demo ohne Spotify" }),
  );
  expect(screen.queryByRole("radio", { name: /Modus/ })).toBeNull();
  expect(screen.queryByRole("button", { name: "Beitreten" })).toBeNull();
  expect(screen.getByRole("button", { name: "Spiel starten" })).toBeDefined();
});

test("gespeicherter Online-Raum ist nach dem Neuladen wieder online", async () => {
  mitSupabase();
  tischRaumSpeichern({ code: "ABCD", bekannt: [], dj: "Matthias" });
  render(<Start kanalOeffnen={nachgebauterRaum().oeffnen} />);
  fireEvent.click(await eintrag(/^Demo/));
  fireEvent.click(starten());
  expect(screen.getAllByRole("button", { name: /^Feld / })).toHaveLength(25);
});

test("im Online-Raum gibt es Ton teilen erst im Spiel, im lokalen nicht", async () => {
  mitSupabase();
  tischRaumSpeichern({ code: "ABCD", bekannt: [], dj: "Matthias" });
  render(<Start kanalOeffnen={nachgebauterRaum().oeffnen} />);
  // Auf der Raum-Seite gibt es noch keinen Ton (Review PR #85, Fund 1).
  await screen.findByText("ABCD");
  expect(screen.queryByRole("button", { name: "Ton teilen" })).toBeNull();
  fireEvent.click(await eintrag(/^Demo/));
  fireEvent.click(starten());
  expect(
    await screen.findByRole("button", { name: "Ton teilen" }),
  ).toBeDefined();
  cleanup();
  localStorage.clear();
  tischRaumSpeichern({ code: "ABCD", bekannt: [] });
  render(<Start kanalOeffnen={nachgebauterRaum().oeffnen} />);
  fireEvent.click(await eintrag(/^Demo/));
  fireEvent.click(starten());
  expect(screen.queryByRole("button", { name: "Ton teilen" })).toBeNull();
});

test("mit Supabase steht die Startseite sofort da, auch wenn Spotify noch nicht geantwortet hat", async () => {
  mitSupabase();
  vi.stubEnv("NEXT_PUBLIC_SPOTIFY_CLIENT_ID", "abc");
  angemeldet(0);
  // Das abgelaufene Token wird erneuert, die Antwort kommt nie.
  vi.stubGlobal(
    "fetch",
    vi.fn(() => new Promise<Response>(() => {})),
  );
  render(<Start kanalOeffnen={nachgebauterRaum().oeffnen} />);
  expect(
    await screen.findByRole("button", { name: "Mit Spotify eröffnen" }),
  ).toBeDefined();
});

test("Demo beenden führt nach einer Rückfrage zurück zu Anmelden und Demo", async () => {
  vi.stubEnv("NEXT_PUBLIC_SPOTIFY_CLIENT_ID", "abc");
  render(<Start />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Demo ohne Spotify" }),
  );
  fireEvent.click(starten());
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  fireEvent.click(screen.getByRole("button", { name: "Menü" }));
  fireEvent.click(screen.getByRole("button", { name: "Demo beenden" }));
  expect(confirm).toHaveBeenCalledWith("Spiel beenden?");
  expect(
    screen.queryByRole("button", { name: "Demo ohne Spotify" }),
  ).toBeNull();
  confirm.mockReturnValue(true);
  fireEvent.click(screen.getByRole("button", { name: "Menü" }));
  fireEvent.click(screen.getByRole("button", { name: "Demo beenden" }));
  expect(
    screen.getByRole("button", { name: "Demo ohne Spotify" }),
  ).toBeDefined();
});

const RECHT = "streaming playlist-modify-private";

// Angemeldet im offenen Raum, mit Songkatalog, Modell und Spotify als Nachbau.
function mitThemenliste(
  rechte?: string,
  ablauf = Date.now() + 3_600_000,
  ollama: () => Response | Promise<Response> = () =>
    antwort({ models: [{ name: "abc", capabilities: ["tools"] }] }),
) {
  mitSupabase();
  vi.stubEnv("NEXT_PUBLIC_SPOTIFY_CLIENT_ID", "abc");
  localStorage.setItem(
    "musik-app:spotify-token",
    JSON.stringify({ accessToken: "a1", refreshToken: "r1", ablauf, rechte }),
  );
  tischRaumSpeichern({ code: "ABCD", bekannt: [], modus: "normal" });
  const abruf = vi.fn(async (adresse: string, init?: RequestInit) => {
    const url = new URL(adresse, "http://127.0.0.1:3000");
    const pfad = `${init?.method ?? "GET"} ${url.pathname}`;
    switch (pfad) {
      case "GET /v1/me":
        return antwort({ id: "dj" });
      case "GET /v1/me/playlists":
        return antwort({
          items: [
            {
              id: "p1",
              name: "Partyhits",
              owner: { id: "dj" },
              items: { total: 98 },
            },
          ],
          next: null,
        });
      case "GET /songkatalog.json":
        return antwort(
          Array.from({ length: 40 }, (_, i) =>
            song({
              id: `Q${i}`,
              titel: `Song ${i}`,
              interpreten: [`Band ${i}`],
              genres: ["rock"],
            }),
          ),
        );
      case "GET /api/tags":
        return ollama();
      case "POST /api/chat":
        return antwort({
          message: {
            role: "assistant",
            content: "",
            tool_calls: [
              {
                function: {
                  name: "suche_vorschlagen",
                  arguments: { genres: ["rock"] },
                },
              },
            ],
          },
        });
      case "GET /v1/search": {
        const nr = /Song (\d+)/.exec(url.searchParams.get("q")!)![1];
        return antwort({
          tracks: {
            items: [
              {
                id: `spur${nr}`,
                name: `Song ${nr}`,
                artists: [{ name: `Band ${nr}` }],
              },
            ],
          },
        });
      }
      case "POST /v1/me/playlists":
        return antwort({ id: "neu" }, 201);
      case "PUT /v1/playlists/neu/items":
        return antwort({});
      default:
        // Das Vorbereiten danach prüfen eigene Tests.
        return antwort({ items: [], next: null });
    }
  });
  vi.stubGlobal("fetch", abruf);
  const kanalOeffnen = vi.fn(nachgebauterRaum().oeffnen);
  render(<Start kanalOeffnen={kanalOeffnen} />);
  return { abruf, kanalOeffnen };
}

async function zurAuswahl() {
  await eintrag(/Partyhits/);
}
async function themenlisteOeffnen() {
  await zurAuswahl();
  fireEvent.click(kiEintrag());
  // Erst fragt die App, ob die KI da ist.
  await waitFor(() => expect(kiEintragFehlt()).toBe(true));
}
const KI = /^KI-generierte Playlist erstellen/;
const kiEintrag = () => screen.getByRole("button", { name: KI });
const kiEintragFehlt = () =>
  screen.queryByRole("button", { name: KI }) === null;
const anOllama = (abruf: { mock: { calls: [string, ...unknown[]][] } }) =>
  abruf.mock.calls.filter(([url]) => url.includes(":11434"));

test("ohne Klick fragt niemand Ollama, sonst wollte Chrome Zugriff aufs lokale Netz", async () => {
  const { abruf } = mitThemenliste(RECHT);
  await zurAuswahl();
  expect(kiEintrag()).toBeDefined();
  expect(anOllama(abruf)).toEqual([]);
});

test("ohne erreichbare KI führt der Eintrag zur Anleitung mit Meldung", async () => {
  mitThemenliste(RECHT, undefined, () => {
    throw new TypeError("Failed to fetch");
  });
  await themenlisteOeffnen();
  expect(
    screen.getByRole("heading", { name: "Playlists mit lokaler KI" }),
  ).toBeDefined();
  expect(screen.getByRole("alert").textContent).toMatch(/^Keine Verbindung/);
  fireEvent.click(
    screen.getByRole("button", { name: "Zurück zu den Playlists" }),
  );
  expect(kiEintrag()).toBeDefined();
});

test("auf der Live-Seite erklärt beim ersten Mal die Anleitung, was Chrome gleich fragt", async () => {
  const { abruf } = mitThemenliste(RECHT);
  await zurAuswahl();
  // Nur Chrome und Verwandte kennen userAgentData, sonst stünde der Hinweis auf Chrome da.
  Object.defineProperty(navigator, "userAgentData", {
    value: {},
    configurable: true,
  });
  const { origin, hostname, host, href } = window.location;
  vi.stubGlobal("location", {
    protocol: "https:",
    origin,
    hostname,
    host,
    href,
  });
  await themenlisteOeffnen();
  Reflect.deleteProperty(navigator, "userAgentData");
  expect(screen.queryByRole("alert")).toBeNull();
  expect(anOllama(abruf)).toEqual([]);
  // Nach der ersten Prüfung ist das Modell gemerkt, dann geht es direkt zum Thema.
  fireEvent.click(screen.getByRole("button", { name: "Verbindung prüfen" }));
  fireEvent.click(
    await screen.findByRole("button", { name: "Thema eingeben" }),
  );
  expect(screen.getByLabelText("Dein Thema")).toBeDefined();
  fireEvent.click(
    screen.getByRole("button", { name: "Zurück zu den Playlists" }),
  );
  await themenlisteOeffnen();
  expect(screen.getByLabelText("Dein Thema")).toBeDefined();
});

// Funde aus dem Review von PR 149: Eine späte Antwort von Ollama riss den DJ aus der Ansicht, in der er inzwischen war.
test("während Ollama antwortet, steht das am Eintrag, eine andere Wahl gilt danach weiter", async () => {
  const zeitlimit = vi.spyOn(AbortSignal, "timeout");
  let spaet = Promise.withResolvers<Response>();
  mitThemenliste(RECHT, undefined, () => spaet.promise);
  const bereit = () =>
    act(async () =>
      spaet.resolve(
        antwort({ models: [{ name: "abc", capabilities: ["tools"] }] }),
      ),
    );
  await zurAuswahl();
  fireEvent.click(kiEintrag());
  expect(screen.getByText("Ollama wird gesucht …")).toBeDefined();
  expect(zeitlimit).toHaveBeenCalledWith(2_000);
  fireEvent.click(
    screen.getByRole("button", { name: "So nutzt du eine lokale KI" }),
  );
  await bereit();
  expect(
    screen.getByRole("heading", { name: "Playlists mit lokaler KI" }),
  ).toBeDefined();

  fireEvent.click(
    screen.getByRole("button", { name: "Zurück zu den Playlists" }),
  );
  spaet = Promise.withResolvers<Response>();
  fireEvent.click(kiEintrag());
  fireEvent.click(await eintrag(/Partyhits/));
  await bereit();
  expect((await eintrag(/Partyhits/)).checked).toBe(true);
  expect(screen.queryByLabelText("Dein Thema")).toBeNull();
});

test("das „i“ öffnet die Anleitung auch, wenn die KI bereit ist", async () => {
  mitThemenliste(RECHT);
  await zurAuswahl();
  fireEvent.click(
    screen.getByRole("button", { name: "So nutzt du eine lokale KI" }),
  );
  expect(
    screen.getByRole("heading", { name: "Playlists mit lokaler KI" }),
  ).toBeDefined();
  expect(screen.getByText("ABCD")).toBeDefined();
});

test("mit dem Recht führt „KI-generierte Playlist erstellen“ zum Thema, der Raum bleibt verbunden", async () => {
  const { kanalOeffnen } = mitThemenliste(RECHT);
  await screen.findByText("ABCD");
  const geoeffnet = kanalOeffnen.mock.calls.length;
  await themenlisteOeffnen();
  expect(screen.getByLabelText("Dein Thema")).toBeDefined();
  expect(screen.getByText("ABCD")).toBeDefined();
  expect(kanalOeffnen).toHaveBeenCalledTimes(geoeffnet);
  fireEvent.click(
    screen.getByRole("button", { name: "Zurück zu den Playlists" }),
  );
  expect(await eintrag(/Partyhits/)).toBeDefined();
});

test("eine ältere Anmeldung ohne das Recht spielt weiter, nur Themenlisten brauchen eine neue", async () => {
  mitThemenliste();
  await themenlisteOeffnen();
  expect(
    screen.getByText(
      "Die App braucht einmalig dein Okay, Playlists anzulegen.",
    ),
  ).toBeDefined();
  expect(screen.queryByLabelText("Dein Thema")).toBeNull();
  expect(
    screen.getByRole<HTMLButtonElement>("button", { name: "Neu anmelden" })
      .disabled,
  ).toBe(false);
  fireEvent.click(
    screen.getByRole("button", { name: "Zurück zu den Playlists" }),
  );
  const partyhits = await eintrag(/Partyhits/);
  fireEvent.click(partyhits);
  expect(partyhits.checked).toBe(true);
});

test("die fertige Themenliste geht ins Vorbereiten und steht danach vorn in der Auswahl", async () => {
  mitThemenliste(RECHT);
  await themenlisteOeffnen();
  fireEvent.change(screen.getByLabelText("Dein Thema"), {
    target: { value: "Rockabend" },
  });
  fireEvent.click(screen.getByRole("button", { name: /Songs suchen/ }));
  fireEvent.click(await screen.findByRole("button", { name: /Passt/ }));
  await screen.findByText("in deiner neuen Playlist");
  fireEvent.click(screen.getByRole("button", { name: /Songs vorbereiten/ }));
  const zeilen = screen.getAllByRole<HTMLInputElement>("radio");
  expect(zeilen[0]).toBe(await eintrag(/^R?\s*Rockabend.*40 Songs/));
  expect(zeilen[0].checked).toBe(true);
  expect(zeilen[1]).toBe(await eintrag(/Partyhits/));
});

test("läuft die Anmeldung während der Themenliste ab, wird sie erneuert", async () => {
  const { abruf } = mitThemenliste(RECHT);
  await themenlisteOeffnen();
  fireEvent.change(screen.getByLabelText("Dein Thema"), {
    target: { value: "Rockabend" },
  });
  fireEvent.click(screen.getByRole("button", { name: /Songs suchen/ }));
  await screen.findByRole("button", { name: /Passt/ });
  localStorage.setItem(
    "musik-app:spotify-token",
    JSON.stringify({
      accessToken: "a1",
      refreshToken: "r1",
      ablauf: 0,
      rechte: RECHT,
    }),
  );
  const bisher = abruf.getMockImplementation()!;
  abruf.mockImplementation(async (adresse, init) =>
    adresse === "https://accounts.spotify.com/api/token"
      ? antwort({ access_token: "a2", expires_in: 3600 })
      : bisher(adresse, init),
  );
  fireEvent.click(screen.getByRole("button", { name: /Passt/ }));
  await screen.findByText("in deiner neuen Playlist");
  const suchen = abruf.mock.calls.filter(([url]) => url.includes("/search"));
  expect(suchen).toHaveLength(40);
  for (const [, init] of suchen) {
    expect(init?.headers).toEqual({ Authorization: "Bearer a2" });
  }
  // Auch das Vorbereiten danach arbeitet mit der neuen Anmeldung.
  abruf.mockClear();
  fireEvent.click(screen.getByRole("button", { name: /Songs vorbereiten/ }));
  await waitFor(() =>
    expect(
      abruf.mock.calls.find(([url]) => url.includes("/playlists/neu"))?.[1]
        ?.headers,
    ).toEqual({ Authorization: "Bearer a2" }),
  );
});

async function themenlisteAnlegen() {
  await themenlisteOeffnen();
  fireEvent.change(screen.getByLabelText("Dein Thema"), {
    target: { value: "Rockabend" },
  });
  fireEvent.click(screen.getByRole("button", { name: /Songs suchen/ }));
  fireEvent.click(await screen.findByRole("button", { name: /Passt/ }));
}

test("schließt der DJ den Raum auf der Fertig-Seite, steht die Themenliste trotzdem in der Auswahl", async () => {
  mitThemenliste(RECHT);
  await themenlisteAnlegen();
  await screen.findByText("in deiner neuen Playlist");
  vi.spyOn(window, "confirm").mockReturnValue(true);
  menueWahl("Raum schließen");
  fireEvent.click(await screen.findByRole("button", { name: "Raum eröffnen" }));
  await zurAuswahl();
  expect(await eintrag(/Rockabend/)).toBeDefined();
});

test("lehnt Spotify die Anmeldung während der Themenliste ab, führt der Weg zur neuen Anmeldung", async () => {
  const { abruf } = mitThemenliste(RECHT);
  const bisher = abruf.getMockImplementation()!;
  abruf.mockImplementation(async (adresse, init) =>
    adresse.includes("/v1/search") ? antwort({}, 401) : bisher(adresse, init),
  );
  await themenlisteAnlegen();
  expect(
    await screen.findByRole("button", { name: "Mit Spotify anmelden" }),
  ).toBeDefined();
  expect(localStorage.getItem("musik-app:spotify-token")).toBeNull();
});

// Songs einer Playlist und ihr Jahr, damit das Vorbereiten durchläuft.
function mitPartyhits() {
  mitSupabase();
  vi.stubEnv("NEXT_PUBLIC_SPOTIFY_CLIENT_ID", "abc");
  angemeldet(Date.now() + 3_600_000);
  tischRaumSpeichern({ code: "ABCD", bekannt: [] });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url.endsWith("/v1/me")) return antwort({ id: "dj" });
      if (url.includes("/me/playlists")) {
        return antwort({
          items: [
            {
              id: "p1",
              name: "Partyhits",
              owner: { id: "dj" },
              items: { total: 1 },
            },
          ],
          next: null,
        });
      }
      if (url.startsWith("/api/erscheinungsjahr")) {
        return antwort({ jahre: { GBUM71029604: 1975 } });
      }
      return antwort({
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
    }),
  );
}

test("Playlist wählen, starten, Andere Playlist: Der Player läuft im Spiel und wird danach getrennt", async () => {
  mitPartyhits();
  const kanalOeffnen = vi.fn(nachgebauterRaum().oeffnen);
  render(<Start kanalOeffnen={kanalOeffnen} />);
  fireEvent.click(await eintrag(/Partyhits/));
  await screen.findByText("1 Song bereit.");
  // Vor der Auflösung kein Songtitel (ADR 0007).
  expect(document.body.textContent).not.toContain("Bohemian");
  await waitFor(() =>
    expect(screen.queryByText("Musik wird verbunden …")).toBeNull(),
  );
  fireEvent.click(starten());
  expect(abspieler.aktivieren).toHaveBeenCalledOnce();
  expect(screen.getByRole("button", { name: "Rad drehen" })).toBeDefined();
  expect(abspieler.trennen).not.toHaveBeenCalled();
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  fireEvent.click(screen.getByRole("button", { name: "Menü" }));
  fireEvent.click(screen.getByRole("button", { name: "Andere Playlist" }));
  expect(confirm).toHaveBeenCalledWith("Spiel beenden?");
  expect(abspieler.trennen).not.toHaveBeenCalled();
  confirm.mockReturnValue(true);
  fireEvent.click(screen.getByRole("button", { name: "Menü" }));
  fireEvent.click(screen.getByRole("button", { name: "Andere Playlist" }));
  expect(abspieler.trennen).toHaveBeenCalledOnce();
  expect((await eintrag(/Partyhits/)).checked).toBe(false);
  expect(kanalOeffnen).toHaveBeenCalledOnce();
});

// Fund aus dem Review von PR 148: Zwei gleiche Namen überschrieben sich gegenseitig den Stand.
test("wird ein lokaler Raum online, bekommt der DJ einen freien Namen", async () => {
  mitSupabase();
  tischRaumSpeichern({ code: "ABCD", bekannt: ["dj", "DJ 2"] });
  render(<Start kanalOeffnen={nachgebauterRaum().oeffnen} />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Modus und Ort ändern" }),
  );
  fireEvent.click(screen.getByRole("radio", { name: /^Online-Modus/ }));
  fireEvent.click(screen.getByRole("button", { name: "Zurück in den Raum" }));
  expect(tischRaumLaden()?.dj).toBe("DJ 3");
});
