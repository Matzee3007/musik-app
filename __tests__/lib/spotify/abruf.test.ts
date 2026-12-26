import { expect, test, vi } from "vitest";
import { antwort } from "../../hilfen/antwort";
import {
  geduldigAbrufen,
  SpotifyBremst,
  type Abruf,
} from "@/lib/spotify/abruf";

const bremse = (sekunden?: number, reason?: string) =>
  new Response(JSON.stringify({ error: { status: 429, reason } }), {
    status: 429,
    headers: sekunden === undefined ? {} : { "Retry-After": `${sekunden}` },
  });

// Liefert die Antworten der Reihe nach, die letzte immer wieder.
function umgebung(...antworten: (() => Response)[]) {
  let i = 0;
  return {
    abruf: vi.fn<Abruf>(async () =>
      antworten[Math.min(i++, antworten.length - 1)](),
    ),
    warten: vi.fn(async () => {}),
  };
}
const ok = () => antwort({ da: true });

test("bei 429 wartet der Abruf so lange, wie Spotify verlangt, und versucht es nochmal", async () => {
  const u = umgebung(() => bremse(2), ok);
  expect((await geduldigAbrufen("https://x", {}, u)).status).toBe(200);
  expect(u.warten.mock.calls).toEqual([[2_000]]);
  expect(u.abruf).toHaveBeenCalledTimes(2);
});

test("verschweigt Spotify die Wartezeit, sind es 10 Sekunden", async () => {
  const u = umgebung(() => bremse(), ok);
  await geduldigAbrufen("https://x", {}, u);
  expect(u.warten.mock.calls).toEqual([[10_000]]);
});

test("nach drei Wiederholungen ist Schluss", async () => {
  const u = umgebung(() => bremse(1));
  await expect(geduldigAbrufen("https://x", {}, u)).rejects.toThrow(
    SpotifyBremst,
  );
  expect(u.abruf).toHaveBeenCalledTimes(4);
});

test.each([
  ["ein erschöpftes Kontingent", () => bremse(1, "QUOTA_EXCEEDED")],
  ["eine lange Sperre", () => bremse(31)],
])("%s bricht sofort ab, ohne zu warten", async (_, gesperrt) => {
  const u = umgebung(gesperrt);
  await expect(geduldigAbrufen("https://x", {}, u)).rejects.toThrow(
    "Spotify nimmt gerade keine Anfragen mehr an. Versuch es später noch einmal.",
  );
  expect(u.abruf).toHaveBeenCalledTimes(1);
  expect(u.warten).not.toHaveBeenCalled();
});

test("andere Antworten kommen unverändert zurück, jede Anfrage hat ein Zeitlimit", async () => {
  const u = umgebung(() => antwort({}, 403));
  const init = { method: "POST", body: "{}" };
  expect((await geduldigAbrufen("https://x", init, u)).status).toBe(403);
  const [url, gesendet] = u.abruf.mock.calls[0];
  expect(url).toBe("https://x");
  expect(gesendet).toMatchObject(init);
  expect(gesendet?.signal).toBeInstanceOf(AbortSignal);
});
