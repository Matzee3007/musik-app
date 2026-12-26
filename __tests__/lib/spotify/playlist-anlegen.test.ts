import { expect, test, vi } from "vitest";
import { antwort } from "../../hilfen/antwort";
import type { Abruf } from "@/lib/spotify/abruf";
import {
  playlistErstellen,
  songsHinzufuegen,
} from "@/lib/spotify/playlist-anlegen";

const spotify = (body: object, status = 201) =>
  vi.fn<Abruf>(async () => antwort(body, status));
const gesendet = (abruf: ReturnType<typeof spotify>) => {
  const [url, init] = abruf.mock.calls[0];
  return { url, method: init?.method, body: JSON.parse(init?.body as string) };
};

test("verlangt eine private Playlist mit der Kennung für Themenlisten", async () => {
  const abruf = spotify({ id: "p1" });
  expect(await playlistErstellen("Rock der 80er", "a1", { abruf })).toBe("p1");
  expect(gesendet(abruf)).toEqual({
    url: "https://api.spotify.com/v1/me/playlists",
    method: "POST",
    body: {
      name: "Rock der 80er",
      public: false,
      description: "Themenliste aus Musik-Bingo",
    },
  });
  expect(abruf.mock.calls[0][1]?.headers).toMatchObject({
    Authorization: "Bearer a1",
  });
});

test("ein langer Name wird auf 100 Zeichen gekürzt", async () => {
  const abruf = spotify({ id: "p1" });
  await playlistErstellen("x".repeat(120), "a1", { abruf });
  expect(gesendet(abruf).body.name).toHaveLength(100);
});

test("fügt alle Songs in einer Anfrage hinzu", async () => {
  const abruf = spotify({ snapshot_id: "s" });
  const ids = Array.from({ length: 100 }, (_, i) => `t${i}`);
  await songsHinzufuegen("p1", ids, "a1", { abruf });
  expect(abruf).toHaveBeenCalledTimes(1);
  expect(gesendet(abruf)).toEqual({
    url: "https://api.spotify.com/v1/playlists/p1/items",
    method: "POST",
    body: { uris: ids.map((id) => `spotify:track:${id}`) },
  });
});

test("ohne das Recht kommt SpotifyFehler 403", async () => {
  const abruf = spotify({}, 403);
  const fehler = { name: "SpotifyFehler", status: 403 };
  await expect(playlistErstellen("x", "a1", { abruf })).rejects.toMatchObject(
    fehler,
  );
  await expect(
    songsHinzufuegen("p1", ["t1"], "a1", { abruf }),
  ).rejects.toMatchObject(fehler);
});
