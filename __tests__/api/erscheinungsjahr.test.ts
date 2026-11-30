import { afterEach, expect, test, vi } from "vitest";
import { antwort } from "../hilfen/antwort";
import { GET } from "@/app/api/erscheinungsjahr/route";

afterEach(() => {
  vi.unstubAllGlobals();
});

const anfrage = (isrcs: string) =>
  new Request(`http://127.0.0.1:3000/api/erscheinungsjahr?isrcs=${isrcs}`);

test("liefert die Jahre zu mehreren ISRCs aus einer Anfrage", async () => {
  const abruf = vi.fn(async () =>
    antwort({
      count: 1,
      recordings: [
        { isrcs: ["GBUM71029604"], "first-release-date": "1975-11-21" },
      ],
    }),
  );
  vi.stubGlobal("fetch", abruf);
  const r = await GET(anfrage("GBUM71029604,USSM19922509"));
  expect(r.status).toBe(200);
  expect(await r.json()).toEqual({
    jahre: { GBUM71029604: 1975, USSM19922509: null },
  });
  expect(abruf).toHaveBeenCalledTimes(1);
});

test("lehnt alles ab, was keine Liste gültiger ISRCs ist, ohne MusicBrainz zu fragen", async () => {
  const abruf = vi.fn();
  vi.stubGlobal("fetch", abruf);
  const zuViele = Array(26).fill("GBUM71029604").join(",");
  for (const isrcs of [
    "../../artist",
    "",
    "gbum71029604",
    "GBUM7102960",
    "GBUM71029604,",
    "GBUM71029604 OR isrc:X",
    zuViele,
  ]) {
    expect((await GET(anfrage(isrcs))).status).toBe(400);
  }
  expect(
    (await GET(new Request("http://127.0.0.1:3000/api/erscheinungsjahr")))
      .status,
  ).toBe(400);
  expect(abruf).not.toHaveBeenCalled();
});

test("reicht ein überlastetes MusicBrainz als 503 weiter", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => antwort({ error: "busy" }, 503)),
  );
  const r = await GET(anfrage("GBUM71029604"));
  expect(r.status).toBe(503);
  expect(await r.json()).toEqual({ fehler: "beschäftigt" });
});
