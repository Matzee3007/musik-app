import { StrictMode } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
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

// jsdom läuft unter localhost, Themenlisten gibt es nur unter 127.0.0.1 und mit Ollama.
const verfuegbar = vi.hoisted(() => vi.fn(async () => false));
vi.mock("@/lib/themenliste/verfuegbar", async (original) => ({
  ...(await original<typeof import("@/lib/themenliste/verfuegbar")>()),
  themenlisteVerfuegbar: verfuegbar,
}));
// Ohne die Pausen zwischen den Suchen bei Spotify.
vi.mock("@/lib/themenliste/auffuellen", async (original) => {
  const echt = await original<typeof import("@/lib/themenliste/auffuellen")>();
  return {
    ...echt,
    auffuellen: (p: Parameters<typeof echt.auffuellen>[0]) =>
      echt.auffuellen({ ...p, warten: async () => {} }),
  };
});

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
  verfuegbar.mockImplementation(async () => false);
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

// Wählt auf der Startseite und eröffnet die Demo, danach steht die Lobby.
async function demoEroeffnen(...wahl: RegExp[]) {
  const demo = await screen.findByRole("button", { name: "Demo ohne Spotify" });
  for (const name of wahl) {
    fireEvent.click(screen.getByRole("radio", { name }));
  }
  fireEvent.click(demo);
}

// Kontext der Kopfzeile, z. B. „Raum ABCD · Buzzer · Am Tisch“.
const modusZeile = () => document.querySelector("header")!.textContent;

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
  expect(
    await screen.findByRole("heading", { name: "Playlist wählen" }),
  ).toBeDefined();
  expect(
    (await screen.findByRole("button", { name: /Partyhits/ })).textContent,
  ).toContain("98 Songs");
  fireEvent.click(screen.getByRole("button", { name: "Abmelden" }));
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

test("im Raum ohne Netz: Lobby mit Hinweis, das Token bleibt gespeichert", async () => {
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

test("ein Klick auf eine Playlist öffnet das Vorbereiten, Zurück führt zur Liste", async () => {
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
  fireEvent.click(await screen.findByRole("button", { name: /Partyhits/ }));
  fireEvent.click(screen.getByRole("button", { name: /^Weiter/ }));
  expect(screen.getByRole("heading", { name: "Partyhits" })).toBeDefined();
  fireEvent.click(screen.getByRole("button", { name: "← Zurück" }));
  expect(
    await screen.findByRole("heading", { name: "Playlist wählen" }),
  ).toBeDefined();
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
  fireEvent.click(screen.getByRole("button", { name: "Playlist wählen" }));
  expect(
    await screen.findByRole("heading", { name: "Playlist wählen" }),
  ).toBeDefined();
  expect(modusZeile()).toContain("Buzzer");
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
  await screen.findByRole("button", { name: "Playlist wählen" });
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
  await screen.findByRole("button", { name: "Playlist wählen" });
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

test("Demo ohne Anmeldung: Wahl, Lobby, dann Spiel im gewählten Modus", async () => {
  mitSupabase();
  render(<Start kanalOeffnen={nachgebauterRaum().oeffnen} />);
  await demoEroeffnen(/^Buzzer-Modus/);
  expect(screen.getByRole("button", { name: "Raum schließen" })).toBeDefined();
  fireEvent.click(screen.getByRole("button", { name: "Spiel starten" }));
  fireEvent.click(screen.getByRole("button", { name: "Rad drehen" }));
  fireEvent.transitionEnd(screen.getByRole("img", { name: "Rad" }));
  expect(screen.getByRole("region", { name: "Runde" }).textContent).toContain(
    "00:00 / 00:30",
  );
});

test("keine Fortschrittslinie mehr, weder vor noch im Raum", async () => {
  mitSupabase();
  render(<Start kanalOeffnen={nachgebauterRaum().oeffnen} />);
  await demoEroeffnen();
  expect(screen.getByText(/^Raum [A-Z]{4} · Klassisch · Am Tisch$/));
  expect(screen.queryByRole("list", { name: "Fortschritt" })).toBeNull();
});

test("Demo im Raum zeigt den Tisch ohne Karte und meldet den Stand", async () => {
  mitSupabase();
  tischRaumSpeichern({ code: "ABCD", bekannt: [], modus: "normal" });
  const raum = nachgebauterRaum();
  render(<Start kanalOeffnen={raum.oeffnen} />);
  fireEvent.click(await screen.findByRole("button", { name: "Demo starten" }));
  expect(screen.getByRole("region", { name: "Tisch" })).toBeDefined();
  expect(screen.queryByRole("region", { name: "Karte" })).toBeNull();
  await waitFor(() =>
    expect(raum.gesendet.at(-1)).toMatchObject({
      art: "tisch",
      stand: { runde: null, bingo: [] },
    }),
  );
});

test("nach dem Neuladen öffnet ein gespeicherter Raum die Lobby mit seinem Modus", async () => {
  mitSupabase();
  angemeldetOhnePlaylists();
  tischRaumSpeichern({ code: "ABCD", bekannt: [], modus: "buzzer" });
  render(<Start kanalOeffnen={nachgebauterRaum().oeffnen} />);
  expect(await screen.findByText("ABCD")).toBeDefined();
  expect(
    screen.queryByRole("heading", { name: "Bingo mit euren Songs" }),
  ).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Playlist wählen" }));
  expect(modusZeile()).toContain("Buzzer");
});

test("ein alter Raum ohne Modus öffnet die Lobby und spielt klassisch", async () => {
  mitSupabase();
  angemeldetOhnePlaylists();
  tischRaumSpeichern({ code: "ABCD", bekannt: [] });
  render(<Start kanalOeffnen={nachgebauterRaum().oeffnen} />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Playlist wählen" }),
  );
  expect(modusZeile()).toContain("Klassisch");
});

test("Modus ändern im offenen Raum behält den Code und speichert den neuen Modus", async () => {
  mitSupabase();
  angemeldetOhnePlaylists();
  tischRaumSpeichern({ code: "ABCD", bekannt: ["Anna"], modus: "normal" });
  const raum = nachgebauterRaum();
  render(<Start kanalOeffnen={raum.oeffnen} />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Playlist wählen" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Modus ändern" }));
  // Die Startseite zeigt die Wahl des Raums, die Verbindung bleibt.
  expect(
    screen.getByRole<HTMLInputElement>("radio", { name: /^Klassisches/ })
      .checked,
  ).toBe(true);
  fireEvent.click(screen.getByRole("radio", { name: /^Buzzer-Modus/ }));
  fireEvent.click(screen.getByRole("button", { name: "Zurück in den Raum" }));
  expect(
    screen.getByRole("heading", { name: "Playlist wählen" }),
  ).toBeDefined();
  expect(modusZeile()).toContain("Buzzer");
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
  fireEvent.click(
    await screen.findByRole("button", { name: "Raum schließen" }),
  );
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
  fireEvent.click(screen.getByRole("button", { name: "Demo starten" }));
  expect(screen.getByRole("button", { name: "Rad drehen" })).toBeDefined();
  // Ohne Anmeldung führt Demo beenden zurück in die Lobby.
  vi.spyOn(window, "confirm").mockReturnValue(true);
  fireEvent.click(screen.getByRole("button", { name: "Demo beenden" }));
  expect(screen.getByRole("button", { name: "Demo starten" })).toBeDefined();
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
  expect(screen.queryByRole("button", { name: "Raum schließen" })).toBeNull();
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
  expect(screen.queryAllByRole("radio")).toHaveLength(0);
  expect(screen.queryByRole("button", { name: "Beitreten" })).toBeNull();
  expect(screen.getByRole("button", { name: "Spiel starten" })).toBeDefined();
});

test("gespeicherter Online-Raum ist nach dem Neuladen wieder online", async () => {
  mitSupabase();
  tischRaumSpeichern({ code: "ABCD", bekannt: [], dj: "Matthias" });
  render(<Start kanalOeffnen={nachgebauterRaum().oeffnen} />);
  fireEvent.click(await screen.findByRole("button", { name: "Demo starten" }));
  expect(screen.getAllByRole("button", { name: /^Feld / })).toHaveLength(25);
});

test("im Online-Raum gibt es Ton teilen erst nach der Lobby, im lokalen nicht", async () => {
  mitSupabase();
  tischRaumSpeichern({ code: "ABCD", bekannt: [], dj: "Matthias" });
  render(<Start kanalOeffnen={nachgebauterRaum().oeffnen} />);
  // In der Lobby gibt es noch keinen Ton (Review PR #85, Fund 1).
  await screen.findByText("ABCD");
  expect(screen.queryByRole("button", { name: "Ton teilen" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Demo starten" }));
  expect(
    await screen.findByRole("button", { name: "Ton teilen" }),
  ).toBeDefined();
  cleanup();
  localStorage.clear();
  tischRaumSpeichern({ code: "ABCD", bekannt: [] });
  render(<Start kanalOeffnen={nachgebauterRaum().oeffnen} />);
  fireEvent.click(await screen.findByRole("button", { name: "Demo starten" }));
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
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  fireEvent.click(screen.getByRole("button", { name: "Demo beenden" }));
  expect(confirm).toHaveBeenCalledWith("Spiel beenden?");
  expect(
    screen.queryByRole("button", { name: "Demo ohne Spotify" }),
  ).toBeNull();
  confirm.mockReturnValue(true);
  fireEvent.click(screen.getByRole("button", { name: "Demo beenden" }));
  expect(
    screen.getByRole("button", { name: "Demo ohne Spotify" }),
  ).toBeDefined();
});

const RECHT = "streaming playlist-modify-private";

// Angemeldet im offenen Raum, mit Songkatalog, Modell und Spotify als Nachbau.
function mitThemenliste(rechte?: string, ablauf = Date.now() + 3_600_000) {
  mitSupabase();
  vi.stubEnv("NEXT_PUBLIC_SPOTIFY_CLIENT_ID", "abc");
  localStorage.setItem(
    "musik-app:spotify-token",
    JSON.stringify({ accessToken: "a1", refreshToken: "r1", ablauf, rechte }),
  );
  tischRaumSpeichern({ code: "ABCD", bekannt: [], modus: "normal" });
  verfuegbar.mockImplementation(async () => true);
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
      case "GET /api/songkatalog":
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
  fireEvent.click(
    await screen.findByRole("button", { name: "Playlist wählen" }),
  );
  await screen.findByRole("button", { name: /Partyhits/ });
}
async function themenlisteOeffnen() {
  await zurAuswahl();
  fireEvent.click(
    screen.getByRole("button", { name: /Themenliste erstellen/ }),
  );
  fireEvent.click(screen.getByRole("button", { name: /^Weiter/ }));
}

test("ohne Songkatalog oder Ollama fehlt „Themenliste erstellen“", async () => {
  mitThemenliste(RECHT);
  cleanup();
  verfuegbar.mockImplementation(async () => false);
  render(<Start kanalOeffnen={nachgebauterRaum().oeffnen} />);
  await zurAuswahl();
  expect(
    screen.queryByRole("button", { name: /Themenliste erstellen/ }),
  ).toBeNull();
});

test("mit dem Recht führt „Themenliste erstellen“ zum Thema, der Raum bleibt verbunden", async () => {
  const { kanalOeffnen } = mitThemenliste(RECHT);
  await screen.findByText("ABCD");
  const geoeffnet = kanalOeffnen.mock.calls.length;
  await themenlisteOeffnen();
  expect(screen.getByLabelText("Dein Thema")).toBeDefined();
  expect(screen.getByText("ABCD")).toBeDefined();
  expect(kanalOeffnen).toHaveBeenCalledTimes(geoeffnet);
  fireEvent.click(
    screen.getByRole("button", { name: "← Zurück zu den Playlists" }),
  );
  expect(
    screen.getByRole("heading", { name: "Playlist wählen" }),
  ).toBeDefined();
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
    screen.getByRole("button", { name: "← Zurück zu den Playlists" }),
  );
  fireEvent.click(screen.getByRole("button", { name: /Partyhits/ }));
  fireEvent.click(screen.getByRole("button", { name: /^Weiter/ }));
  expect(screen.getByRole("heading", { name: "Partyhits" })).toBeDefined();
});

test("die fertige Themenliste geht ins Vorbereiten und steht danach vorn in der Auswahl", async () => {
  mitThemenliste(RECHT);
  await themenlisteOeffnen();
  fireEvent.change(screen.getByLabelText("Dein Thema"), {
    target: { value: "Rockabend" },
  });
  fireEvent.click(screen.getByRole("button", { name: /Songs suchen/ }));
  fireEvent.click(await screen.findByRole("button", { name: /Passt/ }));
  await screen.findByText("40 Songs in deiner neuen Playlist");
  fireEvent.click(screen.getByRole("button", { name: /Songs vorbereiten/ }));
  expect(screen.getByRole("heading", { name: "Rockabend" })).toBeDefined();
  fireEvent.click(screen.getByRole("button", { name: "← Zurück" }));
  const zeilen = screen
    .getAllByRole("listitem")
    .map((zeile) => zeile.textContent);
  expect(zeilen[0]).toContain("Themenliste erstellen");
  expect(zeilen[1]).toContain("Rockabend");
  expect(zeilen[1]).toContain("40 Songs");
  expect(zeilen[2]).toContain("Partyhits");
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
  await screen.findByText("40 Songs in deiner neuen Playlist");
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
  await screen.findByText("40 Songs in deiner neuen Playlist");
  vi.spyOn(window, "confirm").mockReturnValue(true);
  fireEvent.click(screen.getByRole("button", { name: "Raum schließen" }));
  fireEvent.click(await screen.findByRole("button", { name: "Raum eröffnen" }));
  await zurAuswahl();
  expect(screen.getByRole("button", { name: /Rockabend/ })).toBeDefined();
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
