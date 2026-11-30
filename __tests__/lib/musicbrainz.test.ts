import { expect, test, vi } from "vitest";
import { antwort } from "../hilfen/antwort";
import {
  erscheinungsjahreLaden,
  jahrAusMusicBrainz,
  MusicBrainzBeschaeftigt,
  USER_AGENT,
} from "@/lib/musicbrainz";
import type { Abruf } from "@/lib/spotify/abruf";

test("jahrAusMusicBrainz liest das Jahr aus first-release-date", () => {
  expect(
    jahrAusMusicBrainz({
      recordings: [{ "first-release-date": "1975-11-21" }],
    }),
  ).toBe(1975);
});

test("jahrAusMusicBrainz nimmt das früheste Jahr und übergeht Aufnahmen ohne Datum", () => {
  expect(
    jahrAusMusicBrainz({
      recordings: [
        { "first-release-date": "1981" },
        { "first-release-date": "" },
        {},
        { "first-release-date": "1977-06" },
      ],
    }),
  ).toBe(1977);
  expect(jahrAusMusicBrainz({ recordings: [{}] })).toBeNull();
  expect(jahrAusMusicBrainz({ recordings: [] })).toBeNull();
});

const suche = (
  recordings: { isrcs?: string[]; "first-release-date"?: string }[],
  count = recordings.length,
) => antwort({ count, recordings });

test("erscheinungsjahreLaden sucht alle ISRCs in einer Anfrage und ordnet die Jahre zu", async () => {
  const abruf = vi.fn<Abruf>(async () =>
    suche([
      { isrcs: ["GBUM71029604"], "first-release-date": "1975-11-21" },
      { isrcs: ["GBUM71029604", "X2"], "first-release-date": "1974" },
      { isrcs: ["X2"], "first-release-date": "1999" },
      { isrcs: ["X3"] },
    ]),
  );
  expect(
    await erscheinungsjahreLaden(["GBUM71029604", "X2", "X3", "X4"], abruf),
  ).toEqual({ GBUM71029604: 1974, X2: 1974, X3: null, X4: null });
  expect(abruf).toHaveBeenCalledTimes(1);
  const [url, init] = abruf.mock.calls[0];
  expect(url).toBe(
    "https://musicbrainz.org/ws/2/recording?query=" +
      encodeURIComponent("isrc:GBUM71029604 OR isrc:X2 OR isrc:X3 OR isrc:X4") +
      "&limit=100&fmt=json",
  );
  expect(init?.headers).toEqual({
    "User-Agent": USER_AGENT,
    Accept: "application/json",
  });
  expect(USER_AGENT).toMatch(/^musik-app\/\S+ \( .+ \)$/);
});

test("mehr als 100 Aufnahmen: teilt die Gruppe und fragt beide Hälften mit Pause", async () => {
  const abruf = vi
    .fn<Abruf>()
    .mockResolvedValueOnce(
      suche([{ isrcs: ["A"], "first-release-date": "1990" }], 101),
    )
    .mockResolvedValueOnce(
      suche([{ isrcs: ["A"], "first-release-date": "1980" }]),
    )
    .mockResolvedValueOnce(
      suche([{ isrcs: ["C"], "first-release-date": "2001" }]),
    );
  const warten = vi.fn(async () => {});
  expect(await erscheinungsjahreLaden(["A", "B", "C"], abruf, warten)).toEqual({
    A: 1980,
    B: null,
    C: 2001,
  });
  const query = (n: number) =>
    decodeURIComponent(String(abruf.mock.calls[n][0]).split(/query=|&/)[1]);
  expect(query(1)).toBe("isrc:A OR isrc:B");
  expect(query(2)).toBe("isrc:C");
  expect(String(abruf.mock.calls[1][0])).not.toContain("offset");
  expect(warten.mock.calls).toEqual([[1100], [1100]]);
});

test("eine Antwort ohne count oder recordings fällt als Fehler auf", async () => {
  for (const body of [{ recordings: [] }, { count: 0 }, { error: "x" }]) {
    await expect(
      erscheinungsjahreLaden(
        ["A"],
        vi.fn<Abruf>(async () => antwort(body)),
      ),
    ).rejects.toThrow("unerwartete Antwort");
  }
});

test("überlastetes MusicBrainz ergibt einen eigenen Fehler", async () => {
  const busy = vi.fn<Abruf>(async () => antwort({ error: "busy" }, 503));
  await expect(erscheinungsjahreLaden(["X"], busy)).rejects.toBeInstanceOf(
    MusicBrainzBeschaeftigt,
  );
});

test("andere Fehler fallen auf, statt als nicht gefunden durchzurutschen", async () => {
  const kaputt = vi.fn<Abruf>(async () => antwort({}, 500));
  await expect(erscheinungsjahreLaden(["X"], kaputt)).rejects.toThrow("500");
});
