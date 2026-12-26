import { expect, test, vi } from "vitest";
import { antwort } from "../../hilfen/antwort";
import type { Abruf } from "@/lib/spotify/abruf";
import { songSuchen } from "@/lib/spotify/song-suche";

const track = (
  id: string,
  name: string,
  artist: string,
  teil: object = {},
) => ({
  id,
  name,
  artists: [{ name: artist }],
  ...teil,
});

function suche(titel: string, interpreten: string[], ...items: object[]) {
  const abruf = vi.fn<Abruf>(async () => antwort({ tracks: { items } }));
  return { abruf, id: songSuchen({ titel, interpreten }, "a1", { abruf }) };
}

test("fragt mit Titel und erstem Interpreten, ohne Anführungszeichen aus dem Titel", async () => {
  const { abruf, id } = suche(
    'Under "Pressure"',
    ["Queen", "David Bowie"],
    track("t1", "Under Pressure", "Queen"),
  );
  expect(await id).toBe("t1");
  const [adresse, init] = abruf.mock.calls[0];
  const url = new URL(adresse);
  expect(url.origin + url.pathname).toBe("https://api.spotify.com/v1/search");
  expect(Object.fromEntries(url.searchParams)).toEqual({
    q: 'track:"Under Pressure" artist:"Queen"',
    type: "track",
    limit: "10",
    market: "from_token",
  });
  expect(init?.headers).toEqual({ Authorization: "Bearer a1" });
});

test.each([
  ["Under Pressure", "Queen", "Under Pressure - Remastered 2011", "Queen"],
  ["Halo", "Beyoncé", "Halo", "Beyonce"],
  ["Drive", "The Cars", "Drive", "Cars"],
  ["Rock & Roll", "Led Zeppelin", "Rock and Roll", "Led Zeppelin"],
  [
    "I’m Gonna Be (500 Miles)",
    "The Proclaimers",
    "I'm Gonna Be",
    "The Proclaimers",
  ],
])("%s von %s passt zu %s von %s", async (titel, von, name, artist) => {
  expect(await suche(titel, [von], track("t1", name, artist)).id).toBe("t1");
});

test("ein passender Interpret genügt, derselbe Titel von jemand anderem nicht", async () => {
  const treffer = track("t1", "Low", "T-Pain");
  expect(await suche("Low", ["Flo Rida", "T-Pain"], treffer).id).toBe("t1");
  expect(await suche("Low", ["David Bowie"], treffer).id).toBeNull();
});

test("Songs, die sich nicht abspielen lassen, zählen nicht", async () => {
  const gesperrt = track("t1", "Low", "Flo Rida", { is_playable: false });
  expect(await suche("Low", ["Flo Rida"], gesperrt).id).toBeNull();
  const frei = track("t2", "Low", "Flo Rida", { is_playable: true });
  expect(await suche("Low", ["Flo Rida"], gesperrt, frei).id).toBe("t2");
});

test.each([
  "Live",
  "Radio Remix",
  "Karaoke Version",
  "Instrumental",
  "Acoustic",
])(
  "die normale Fassung geht vor „%s“, sonst wird sie genommen",
  async (zusatz) => {
    const andere = track("t1", `Creep - ${zusatz}`, "Radiohead");
    const normal = track("t2", "Creep", "Radiohead");
    expect(await suche("Creep", ["Radiohead"], andere, normal).id).toBe("t2");
    expect(await suche("Creep", ["Radiohead"], andere).id).toBe("t1");
  },
);

test("ein Zusatz, der schon im Titel steht, ist kein Makel", async () => {
  expect(
    await suche(
      "Live and Let Die",
      ["Wings"],
      track("t1", "Live and Let Die", "Wings"),
      track("t2", "Live and Let Die - 2018 Remaster", "Wings"),
    ).id,
  ).toBe("t1");
});

test("ein Fehler von Spotify kommt als SpotifyFehler durch", async () => {
  const abruf = vi.fn<Abruf>(async () => antwort({}, 401));
  await expect(
    songSuchen({ titel: "Low", interpreten: ["Flo Rida"] }, "a1", { abruf }),
  ).rejects.toMatchObject({ name: "SpotifyFehler", status: 401 });
});

test("der genau gleiche Titel geht vor einem anderen Song mit Klammerzusatz", async () => {
  const kurz = track("t1", "Stay", "David Guetta");
  const lang = track("t2", "Stay (Don't Go Away)", "David Guetta");
  const von = ["David Guetta"];
  expect(await suche("Stay", von, lang, kurz).id).toBe("t1");
  expect(await suche("Stay (Don’t Go Away)", von, kurz, lang).id).toBe("t2");
  // Zusätze wie „(feat. …)“ kennt der Songkatalog nicht, deshalb zählt der Treffer ohne genau gleichen Titel weiter.
  expect(await suche("Stay", von, lang).id).toBe("t2");
});

test("ein gesuchter Remix geht vor der normalen Fassung", async () => {
  expect(
    await suche(
      "Ain't It Funny (Murder Remix)",
      ["Jennifer Lopez"],
      track("t1", "Ain't It Funny", "Jennifer Lopez"),
      track("t2", "Ain't It Funny (Murder Remix)", "Jennifer Lopez"),
    ).id,
  ).toBe("t2");
});
