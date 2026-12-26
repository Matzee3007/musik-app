import {
  geduldigAbrufen,
  jsonOderFehler,
  type Umgebung,
} from "@/lib/spotify/abruf";

type Treffer = {
  id: string;
  name: string;
  artists: { name: string }[];
  is_playable?: boolean;
};

// "Beyoncé" und "Beyonce", "The Cars" und "Cars", "Creep (Live)" und "Creep - Remastered" sollen gleich sein.
function vergleichsform(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’]/g, "")
    .replace(/\s*[([].*?[)\]]/g, "")
    .replace(/ - .*$/, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/^the /, "");
}

// Solche Fassungen haben oft ein anderes Erscheinungsjahr oder keinen Gesang.
const ANDERE_FASSUNG = /\b(live|remix|karaoke|instrumental|acoustic)\b/gi;
const zusaetze = (titel: string) => titel.match(ANDERE_FASSUNG)?.length ?? 0;

// Findet zu einem Song aus dem Songkatalog die Track-ID bei Spotify, null ohne passenden Treffer. Eine zweite, freiere
// Suche lohnt nicht: Sie brachte bei 192 Songs einen Treffer mehr (Plan 2026-12-26-themenliste-in-der-app).
export async function songSuchen(
  song: { titel: string; interpreten: string[] },
  accessToken: string,
  umgebung?: Umgebung,
): Promise<string | null> {
  const ohneZeichen = (text = "") => text.replace(/"/g, "");
  const parameter = new URLSearchParams({
    q: `track:"${ohneZeichen(song.titel)}" artist:"${ohneZeichen(song.interpreten[0])}"`,
    type: "track",
    limit: "10",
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
  const titel = vergleichsform(song.titel);
  const interpreten = song.interpreten.map(vergleichsform);
  const passende = tracks.items.filter(
    (t) =>
      t.is_playable !== false &&
      vergleichsform(t.name) === titel &&
      t.artists.some((a) => interpreten.includes(vergleichsform(a.name))),
  );
  const normale = passende.find(
    (t) => zusaetze(t.name) <= zusaetze(song.titel),
  );
  return (normale ?? passende[0])?.id ?? null;
}
