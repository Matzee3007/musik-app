import {
  geduldigAbrufen,
  jsonOderFehler,
  type Umgebung,
} from "@/lib/spotify/abruf";
import { THEMENLISTE_BESCHREIBUNG } from "@/lib/spotify/playlists";

const NAME_HOECHSTENS = 100;

async function senden<T>(
  method: "POST" | "PUT",
  pfad: string,
  body: object,
  accessToken: string,
  umgebung?: Umgebung,
): Promise<T> {
  const antwort = await geduldigAbrufen(
    `https://api.spotify.com/v1${pfad}`,
    {
      method,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    },
    umgebung,
  );
  return jsonOderFehler<T>(antwort);
}

// Legt eine leere Playlist im Konto des DJs an und liefert ihre ID. Spotify legte sie am 2026-12-26 trotz
// "public: false" öffentlich an (ADR 0017), verlangt wird es trotzdem.
export async function playlistErstellen(
  name: string,
  accessToken: string,
  umgebung?: Umgebung,
): Promise<string> {
  const { id } = await senden<{ id: string }>(
    "POST",
    "/me/playlists",
    {
      name: name.slice(0, NAME_HOECHSTENS),
      public: false,
      description: THEMENLISTE_BESCHREIBUNG,
    },
    accessToken,
    umgebung,
  );
  return id;
}

// Ersetzt den Inhalt der Playlist: Geht nur die Antwort verloren, verdoppelt ein neuer Versuch keine Songs. Spotify nimmt
// höchstens 100 Songs je Anfrage, mehr hat eine Themenliste nie.
export async function songsSetzen(
  playlistId: string,
  trackIds: string[],
  accessToken: string,
  umgebung?: Umgebung,
): Promise<void> {
  await senden(
    "PUT",
    `/playlists/${playlistId}/items`,
    { uris: trackIds.map((id) => `spotify:track:${id}`) },
    accessToken,
    umgebung,
  );
}
