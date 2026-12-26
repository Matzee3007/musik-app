import { jsonOderFehler, type Abruf } from "@/lib/spotify/abruf";

export type Playlist = {
  id: string;
  name: string;
  anzahlSongs: number;
  cover: string | null;
};

// Daran erkennt die App eine Themenliste (siehe Glossar), auch auf einem anderen Rechner.
export const THEMENLISTE_BESCHREIBUNG = "Themenliste aus Musik-Bingo";

// Seit Februar 2026 gibt Spotify die Songs nur bei Playlists heraus, die dem DJ gehören oder mit ihm geteilt sind.
// Bei anderen fehlt "items" meist, bei gefolgten steht es aber da, deshalb zählen Besitzer und "collaborative".
type PlaylistSeite = {
  items: {
    id: string;
    name: string;
    owner: { id: string };
    collaborative?: boolean;
    description?: string | null;
    items?: { total: number };
    // Spotify schickt bei Playlists ohne Bild null statt einer leeren Liste.
    images?: { url: string }[] | null;
  }[];
  next: string | null;
};

export async function eigenePlaylists(
  accessToken: string,
  abruf: Abruf = fetch,
): Promise<Playlist[]> {
  const headers = { Authorization: `Bearer ${accessToken}` };
  const dj = await jsonOderFehler<{ id: string }>(
    await abruf("https://api.spotify.com/v1/me", { headers }),
  );
  const playlists: Playlist[] = [];
  // Spotify liefert höchstens 50 je Seite, "next" zeigt auf die nächste oder ist null.
  let url: string | null = "https://api.spotify.com/v1/me/playlists?limit=50";
  while (url) {
    const antwort = await abruf(url, { headers });
    const seite = await jsonOderFehler<PlaylistSeite>(antwort);
    for (const p of seite.items) {
      if (p.items && (p.owner.id === dj.id || p.collaborative)) {
        playlists.push({
          id: p.id,
          name: p.name,
          anzahlSongs: p.items.total,
          // Das Cover zeigt Alben aus der Playlist, bei einer Themenliste verriete es dem DJ Songs (ADR 0007).
          cover:
            p.description === THEMENLISTE_BESCHREIBUNG
              ? null
              : (p.images?.[0]?.url ?? null),
        });
      }
    }
    url = seite.next;
  }
  return playlists;
}
