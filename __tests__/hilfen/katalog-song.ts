import type { KatalogSong } from "@/lib/themenliste/katalog";

// Ein Song aus dem Songkatalog für Tests, nur die wichtigen Angaben überschreiben.
export function song(teil: Partial<KatalogSong>): KatalogSong {
  return {
    id: "x",
    titel: "Titel",
    interpreten: ["Interpret"],
    jahr: 1990,
    genres: [],
    interpretenGenres: [],
    laender: [],
    sprachen: [],
    bekanntheit: 5,
    ...teil,
  };
}
