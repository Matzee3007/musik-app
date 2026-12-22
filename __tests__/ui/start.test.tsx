import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { antwort } from "../hilfen/antwort";
import { nachgebauterRaum } from "../hilfen/raum-kanal";
import Start from "@/app/ui/start";
import { tischRaumLaden, tischRaumSpeichern } from "@/lib/raum/speicher";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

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
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

// Text der Zeile „Modus · Seite …“ über dem Knopf „Modus ändern“.
const modusZeile = () =>
  screen.getByRole("button", { name: "Modus ändern" }).parentElement!
    .textContent;

test("abgemeldet: Anmelden und Demo, die Demo startet das Spiel aus Phase 1", async () => {
  vi.stubEnv("NEXT_PUBLIC_SPOTIFY_CLIENT_ID", "abc");
  render(<Start />);
  const anmelden = await screen.findByRole<HTMLButtonElement>("button", {
    name: "Mit Spotify anmelden",
  });
  expect(anmelden.disabled).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Demo starten" }));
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
    screen.getByRole<HTMLButtonElement>("button", { name: "Demo starten" })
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
  expect(screen.getByRole("button", { name: "Demo starten" })).toBeDefined();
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
  expect(screen.getByRole("heading", { name: "Partyhits" })).toBeDefined();
  fireEvent.click(screen.getByRole("button", { name: "Zurück" }));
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

test("angemeldet: Modus, dann Ort, erst dann Raum und Kanal", async () => {
  mitSupabase();
  angemeldetOhnePlaylists();
  const kanalOeffnen = vi.fn(nachgebauterRaum().oeffnen);
  render(<Start kanalOeffnen={kanalOeffnen} />);
  fireEvent.click(await screen.findByRole("button", { name: /^Buzzer/ }));
  fireEvent.click(screen.getByRole("button", { name: /^Weiter/ }));
  expect(screen.getByRole("heading", { name: "Wo spielt ihr?" })).toBeDefined();
  // Vor der Lobby gibt es weder Raum noch Kanal (ADR 0013).
  expect(tischRaumLaden()).toBeNull();
  expect(kanalOeffnen).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: /^Am Tisch/ }));
  fireEvent.click(screen.getByRole("button", { name: /^Weiter/ }));
  const raum = tischRaumLaden();
  expect(raum).toMatchObject({ modus: "buzzer" });
  expect(raum?.code).toMatch(/^[A-Z]{4}$/);
  expect(screen.getByText(raum!.code)).toBeDefined();
  expect(kanalOeffnen).toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Playlist wählen" }));
  expect(
    await screen.findByRole("heading", { name: "Playlist wählen" }),
  ).toBeDefined();
  expect(modusZeile()).toContain("Seite B, Buzzer");
});

test("Online fragt nach dem Namen und eröffnet einen Online-Raum", async () => {
  mitSupabase();
  render(<Start kanalOeffnen={nachgebauterRaum().oeffnen} />);
  fireEvent.click(await screen.findByRole("button", { name: "Demo starten" }));
  fireEvent.click(screen.getByRole("button", { name: /^Klassisch/ }));
  fireEvent.click(screen.getByRole("button", { name: /^Weiter/ }));
  fireEvent.click(screen.getByRole("button", { name: /^Online/ }));
  fireEvent.change(screen.getByLabelText("Dein Name"), {
    target: { value: "  Matthias " },
  });
  fireEvent.click(screen.getByRole("button", { name: /^Weiter/ }));
  expect(tischRaumLaden()).toMatchObject({ dj: "Matthias", modus: "normal" });
  fireEvent.click(screen.getByRole("button", { name: "Spiel starten" }));
  expect(screen.getAllByRole("button", { name: /^Feld / })).toHaveLength(25);
});

test("Demo ohne Anmeldung: Modus, Ort, Lobby, dann Spiel im gewählten Modus", async () => {
  mitSupabase();
  render(<Start kanalOeffnen={nachgebauterRaum().oeffnen} />);
  fireEvent.click(await screen.findByRole("button", { name: "Demo starten" }));
  fireEvent.click(screen.getByRole("button", { name: /^Buzzer/ }));
  fireEvent.click(screen.getByRole("button", { name: /^Weiter/ }));
  fireEvent.click(screen.getByRole("button", { name: /^Am Tisch/ }));
  fireEvent.click(screen.getByRole("button", { name: /^Weiter/ }));
  expect(screen.getByRole("button", { name: "Raum schließen" })).toBeDefined();
  fireEvent.click(screen.getByRole("button", { name: "Spiel starten" }));
  fireEvent.click(screen.getByRole("button", { name: "Rad drehen" }));
  fireEvent.transitionEnd(screen.getByRole("img", { name: "Rad" }));
  expect(screen.getByRole("region", { name: "Runde" }).textContent).toContain(
    "00:00 / 00:30",
  );
});

// Name des aktuellen Schritts der Fortschrittslinie, null ohne Linie.
const aktuellerSchritt = () =>
  screen
    .queryByRole("list", { name: "Fortschritt" })
    ?.querySelector('[aria-current="step"]')?.textContent ?? null;

test("Modus und Ort ohne Fortschrittslinie, die Lobby noch mit, im Spiel nicht", async () => {
  mitSupabase();
  render(<Start kanalOeffnen={nachgebauterRaum().oeffnen} />);
  fireEvent.click(await screen.findByRole("button", { name: "Demo starten" }));
  expect(aktuellerSchritt()).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /^Klassisch/ }));
  fireEvent.click(screen.getByRole("button", { name: /^Weiter/ }));
  expect(aktuellerSchritt()).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /^Am Tisch/ }));
  fireEvent.click(screen.getByRole("button", { name: /^Weiter/ }));
  expect(aktuellerSchritt()).toBe("4Lobby");
  fireEvent.click(screen.getByRole("button", { name: "Spiel starten" }));
  expect(aktuellerSchritt()).toBeNull();
});

test("die Fortschrittslinie steht auf der Playlist, nicht auf der Startseite", async () => {
  mitSupabase();
  render(<Start kanalOeffnen={nachgebauterRaum().oeffnen} />);
  await screen.findByRole("button", { name: "Demo starten" });
  expect(aktuellerSchritt()).toBeNull();
  cleanup();
  angemeldetOhnePlaylists();
  tischRaumSpeichern({ code: "ABCD", bekannt: [], modus: "normal" });
  render(<Start kanalOeffnen={nachgebauterRaum().oeffnen} />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Playlist wählen" }),
  );
  expect(aktuellerSchritt()).toBe("5Playlist");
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
    screen.queryByRole("heading", { name: "Wähle einen Modus" }),
  ).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Playlist wählen" }));
  expect(modusZeile()).toContain("Seite B, Buzzer");
});

test("ein alter Raum ohne Modus öffnet die Lobby und spielt klassisch", async () => {
  mitSupabase();
  angemeldetOhnePlaylists();
  tischRaumSpeichern({ code: "ABCD", bekannt: [] });
  render(<Start kanalOeffnen={nachgebauterRaum().oeffnen} />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Playlist wählen" }),
  );
  expect(modusZeile()).toContain("Seite A, Klassisch");
});

test("Modus ändern im offenen Raum behält den Code und speichert den neuen Modus", async () => {
  mitSupabase();
  angemeldetOhnePlaylists();
  tischRaumSpeichern({ code: "ABCD", bekannt: [], modus: "normal" });
  render(<Start kanalOeffnen={nachgebauterRaum().oeffnen} />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Playlist wählen" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Modus ändern" }));
  fireEvent.click(screen.getByRole("button", { name: /^Buzzer/ }));
  fireEvent.click(screen.getByRole("button", { name: /^Weiter/ }));
  expect(
    screen.getByRole("heading", { name: "Playlist wählen" }),
  ).toBeDefined();
  expect(modusZeile()).toContain("Seite B, Buzzer");
  expect(tischRaumLaden()).toMatchObject({ code: "ABCD", modus: "buzzer" });
  expect(screen.getByText("ABCD")).toBeDefined();
});

test("Raum schließen führt zurück zur Modus-Wahl", async () => {
  mitSupabase();
  angemeldetOhnePlaylists();
  tischRaumSpeichern({ code: "ABCD", bekannt: [], modus: "buzzer" });
  vi.spyOn(window, "confirm").mockReturnValue(true);
  render(<Start kanalOeffnen={nachgebauterRaum().oeffnen} />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Raum schließen" }),
  );
  expect(
    await screen.findByRole("heading", { name: "Wähle einen Modus" }),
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

test("ohne Raum steht die Bühne mit Anmelden, Demo und Beitreten", async () => {
  mitSupabase();
  render(<Start kanalOeffnen={nachgebauterRaum().oeffnen} />);
  await screen.findByRole("button", { name: "Mit Spotify anmelden" });
  expect(screen.getByRole("button", { name: "Demo starten" })).toBeDefined();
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
  fireEvent.click(await screen.findByRole("button", { name: "Demo starten" }));
  expect(
    screen.queryByRole("heading", { name: "Wähle einen Modus" }),
  ).toBeNull();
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

test("mit Supabase steht die Bühne sofort da, auch wenn Spotify noch nicht geantwortet hat", async () => {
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
    await screen.findByRole("button", { name: "Mit Spotify anmelden" }),
  ).toBeDefined();
});

test("Demo beenden führt nach einer Rückfrage zurück zu Anmelden und Demo", async () => {
  vi.stubEnv("NEXT_PUBLIC_SPOTIFY_CLIENT_ID", "abc");
  render(<Start />);
  fireEvent.click(await screen.findByRole("button", { name: "Demo starten" }));
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  fireEvent.click(screen.getByRole("button", { name: "Demo beenden" }));
  expect(confirm).toHaveBeenCalledWith("Spiel beenden?");
  expect(screen.queryByRole("button", { name: "Demo starten" })).toBeNull();
  confirm.mockReturnValue(true);
  fireEvent.click(screen.getByRole("button", { name: "Demo beenden" }));
  expect(screen.getByRole("button", { name: "Demo starten" })).toBeDefined();
});
