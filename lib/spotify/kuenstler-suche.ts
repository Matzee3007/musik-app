import {
  geduldigAbrufen,
  jsonOderFehler,
  type Umgebung,
} from "@/lib/spotify/abruf";
import { kurzform, zusaetze, type Treffer } from "@/lib/spotify/song-suche";
import { interpretenMitNamen } from "@/lib/themenliste/katalog";
import { HOECHSTENS } from "@/lib/themenliste/liste";

// Mehr Songs gibt Spotify je Anfrage nicht heraus.
const JE_SEITE = 10;
// Schont das Kontingent bei Spotify, dessen Höhe niemand kennt.
const SEITEN_JE_KUENSTLER = 20;
const SEITEN_HOECHSTENS = 40;
const PAUSE_MS = 100;

const warteMs = (ms: number) =>
  new Promise<void>((fertig) => setTimeout(fertig, ms));

function zeitraum(von?: number, bis?: number): string {
  if (!von && !bis) return "";
  return ` year:${von ?? 1900}-${bis ?? new Date().getFullYear()}`;
}

const titelVon = (t: Treffer) => kurzform(t.name) || t.name;

// 0 für „Innuendo“, 1 für „Innuendo - Remastered 2011“, mehr für „Live“ oder „Remix“.
const fassung = (t: Treffer) =>
  2 * zusaetze(t.name) + (/ - |[([]/.test(t.name) ? 1 : 0);

// Die Songs eines Künstlers, jeder einmal, die Fassung ohne Zusatz geht vor.
function songsVon(name: string, treffer: readonly Treffer[]): Treffer[] {
  const alle = new Set(treffer.flatMap((t) => t.artists.map((a) => a.name)));
  const gemeint = interpretenMitNamen(name, alle);
  const jeTitel = new Map<string, Treffer>();
  for (const t of treffer) {
    if (t.is_playable === false) continue;
    if (!t.artists.some((a) => gemeint.includes(a.name))) continue;
    const bisher = jeTitel.get(titelVon(t));
    if (!bisher || fassung(t) < fassung(bisher)) jeTitel.set(titelVon(t), t);
  }
  return [...jeTitel.values()];
}

// Ein Duett finden beide Künstler, vielleicht in verschiedenen Fassungen.
const derselbeSong = (a: Treffer, b: Treffer) =>
  titelVon(a) === titelVon(b) &&
  a.artists.some((x) => b.artists.some((y) => x.name === y.name));

// Songs der genannten Künstler aus der Spotify-Suche, für Künstler mit zu wenigen Songs im Songkatalog (ADR 0017).
// Mehrere Künstler wechseln sich ab. null: abgebrochen.
export async function kuenstlerSongs(
  p: { namen: readonly string[]; von?: number; bis?: number },
  tokenHolen: () => Promise<string>,
  umgebung: Umgebung = {},
  abgebrochen: () => boolean = () => false,
): Promise<string[] | null> {
  const { warten = warteMs } = umgebung;
  const seiten = Math.min(
    SEITEN_JE_KUENSTLER,
    Math.floor(SEITEN_HOECHSTENS / p.namen.length),
  );
  const listen: Treffer[][] = [];
  for (const name of p.namen) {
    const treffer: Treffer[] = [];
    let songs: Treffer[] = [];
    for (let seite = 0; seite < seiten && songs.length < HOECHSTENS; seite++) {
      if (seite > 0 || listen.length > 0) await warten(PAUSE_MS);
      const accessToken = await tokenHolen();
      if (abgebrochen()) return null;
      const parameter = new URLSearchParams({
        q: `artist:"${name.replace(/"/g, "")}"${zeitraum(p.von, p.bis)}`,
        type: "track",
        limit: `${JE_SEITE}`,
        offset: `${seite * JE_SEITE}`,
        market: "from_token",
      });
      const antwort = await geduldigAbrufen(
        `https://api.spotify.com/v1/search?${parameter}`,
        { headers: { Authorization: `Bearer ${accessToken}` } },
        umgebung,
      );
      const { tracks } = await jsonOderFehler<{ tracks: { items: Treffer[] } }>(
        antwort,
      );
      if (tracks.items.length === 0) break;
      treffer.push(...tracks.items);
      songs = songsVon(name, treffer);
    }
    listen.push(songs);
  }
  if (abgebrochen()) return null;
  const laengste = Math.max(...listen.map((l) => l.length));
  const liste: Treffer[] = [];
  for (let i = 0; i < laengste; i++) {
    for (const song of listen.flatMap((l) => l.slice(i, i + 1))) {
      if (!liste.some((s) => derselbeSong(s, song))) liste.push(song);
    }
  }
  return liste.slice(0, HOECHSTENS).map((t) => t.id);
}
