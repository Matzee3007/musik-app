import { expect, test, vi } from "vitest";
import { antwort } from "../../hilfen/antwort";
import { SpotifyFehler, type Abruf } from "@/lib/spotify/abruf";
import { abspielMeldung, trackAbspielen } from "@/lib/spotify/abspielen";

test("trackAbspielen startet den Song auf dem Gerät des Tisches", async () => {
  const abruf = vi.fn<Abruf>(async () => new Response(null, { status: 204 }));
  await trackAbspielen(
    { deviceId: "d1", trackId: "t1", accessToken: "a1" },
    abruf,
  );
  const [url, init] = abruf.mock.calls[0];
  expect(url).toBe("https://api.spotify.com/v1/me/player/play?device_id=d1");
  expect(init?.method).toBe("PUT");
  expect(init?.headers).toEqual({
    Authorization: "Bearer a1",
    "Content-Type": "application/json",
  });
  expect(JSON.parse(init?.body as string)).toEqual({
    uris: ["spotify:track:t1"],
    position_ms: 0,
  });
});

test("ohne Premium antwortet Spotify 403, das wird ein SpotifyFehler", async () => {
  const abruf = vi.fn<Abruf>(async () =>
    antwort({ error: { status: 403, reason: "PREMIUM_REQUIRED" } }, 403),
  );
  await expect(
    trackAbspielen({ deviceId: "d1", trackId: "t1", accessToken: "a1" }, abruf),
  ).rejects.toMatchObject({
    name: "SpotifyFehler",
    status: 403,
    grund: "PREMIUM_REQUIRED",
  });
});

// Fund bei der Abnahme: „Spotify reagiert nicht.“ verriet den Grund nicht.
test.each([
  [401, "Spotify-Anmeldung abgelaufen. Melde dich neu an. (Fehler 401)"],
  [404, "Spotify findet diesen Tisch nicht. Lade die Seite neu. (Fehler 404)"],
  [
    429,
    "Spotify nimmt gerade keine Anfragen mehr an. Versuch es später noch einmal. (Fehler 429)",
  ],
  [403, "Spotify spielt den Song nicht ab. (Fehler 403, PREMIUM_REQUIRED)"],
])("Status %i nennt dem DJ den Grund", (status, text) => {
  const grund = status === 403 ? "PREMIUM_REQUIRED" : undefined;
  expect(abspielMeldung(new SpotifyFehler(status, "x", grund))).toBe(text);
});

test("ohne Antwort von Spotify bleibt es bei der allgemeinen Meldung", () => {
  expect(abspielMeldung(new TypeError("Failed to fetch"))).toBe(
    "Spotify reagiert nicht.",
  );
});
