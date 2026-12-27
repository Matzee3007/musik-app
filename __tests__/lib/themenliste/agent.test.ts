import { expect, test } from "vitest";
import { song } from "../../hilfen/katalog-song";
import {
  kuenstlerFehlt,
  nurKuenstler,
  suchText,
  themengespraech,
  vorschlagText,
} from "@/lib/themenliste/agent";
import {
  GENRES,
  type KatalogSong,
  type Suchfilter,
} from "@/lib/themenliste/katalog";
import type { Chat, Nachricht } from "@/lib/themenliste/ollama";

// Songs mit eigenem Interpreten, damit die Grenze je Interpret nicht greift.
const songs = (anzahl: number, teil: Partial<KatalogSong>): KatalogSong[] =>
  Array.from({ length: anzahl }, (_, i) =>
    song({
      id: `${teil.jahr}-${i}`,
      titel: `Geheimtitel ${i}`,
      interpreten: [`Geheimband ${teil.jahr}-${i}`],
      ...teil,
    }),
  );

const ruf = (eingabe: unknown, name = "suche_vorschlagen"): Nachricht => ({
  role: "assistant",
  content: "",
  tool_calls: [{ function: { name, arguments: eingabe } }],
});

// Ein Modell, das vorbereitete Antworten nacheinander gibt. Die letzte wiederholt es. anfragen hält fest, was es sah.
function modell(...antworten: Nachricht[]) {
  const anfragen: string[] = [];
  const chat: Chat = async (nachrichten, werkzeuge) => {
    anfragen.push(JSON.stringify({ nachrichten, werkzeuge }));
    return antworten[Math.min(anfragen.length, antworten.length) - 1];
  };
  return { chat, anfragen };
}

test("ein guter Vorschlag braucht einen Versuch", async () => {
  const katalog = songs(60, { jahr: 1985 });
  const { chat, anfragen } = modell(ruf({ von: 1980, bis: 1989 }));
  const vorschlag = await themengespraech({
    thema: "Musik der 80er",
    katalog,
    chat,
  }).vorschlagen();
  expect(vorschlag).toEqual({
    art: "liste",
    filter: { von: 1980, bis: 1989 },
    treffer: 60,
    songs: katalog,
  });
  expect(anfragen).toHaveLength(1);
  expect(anfragen[0]).toContain("Musik der 80er");
});

test("bessert bei zu wenigen Songs selbst nach", async () => {
  const katalog = [
    ...songs(5, { jahr: 1985, sprachen: ["de"] }),
    ...songs(35, { jahr: 1986, laender: ["DE"] }),
  ];
  const { chat, anfragen } = modell(
    ruf({ sprachen: ["de"], von: 1980 }),
    ruf({ laender: ["DE"], von: 1980 }),
  );
  const vorschlag = await themengespraech({
    thema: "Deutsche Musik der 80er",
    katalog,
    chat,
  }).vorschlagen();
  expect(vorschlag).toMatchObject({
    art: "liste",
    filter: { laender: ["DE"], von: 1980 },
  });
  expect(vorschlag.filter.sprachen).toBeUndefined();
  expect(vorschlag.songs).toHaveLength(35);
  expect(anfragen).toHaveLength(2);
  expect(anfragen[1]).toContain("Nur 5 Songs");
});

test("beim Nachbessern fällt nichts weg, was die erste Suche verlangt, bis der DJ es ändert", async () => {
  const erste = {
    genres: ["pop"],
    laender: ["SE"],
    von: 1990,
    bis: 1999,
    titelwoerter_deutsch: ["Regen"],
  };
  const passend: Partial<KatalogSong> = {
    jahr: 1995,
    titel: "Regen",
    genres: ["pop"],
    laender: ["SE"],
  };
  const katalog = [
    ...songs(5, passend),
    ...songs(40, { ...passend, jahr: 1985 }),
    ...songs(40, { ...passend, jahr: 1996, genres: ["rock"] }),
    ...songs(40, { ...passend, jahr: 1997, laender: ["GB"] }),
    ...songs(40, { ...passend, jahr: 1998, titel: "Sonne" }),
  ];
  const weiter = [
    { ...erste, genres: ["rock"] },
    { ...erste, von: 1980, bis: 2000 },
    { ...erste, laender: undefined },
    { ...erste, titelwoerter_deutsch: [] },
    { von: 1980 },
  ];
  for (const zweite of weiter) {
    const { chat } = modell(ruf(erste), ruf(zweite), ruf({ von: 1980 }));
    const gespraech = themengespraech({
      thema: "Schwedischer Regen-Pop der 90er",
      katalog,
      chat,
    });
    expect(await gespraech.vorschlagen()).toMatchObject({
      art: "zu-wenige",
      filter: erste,
      treffer: 5,
    });
    const frei = await gespraech.vorschlagen("alles ab 1980");
    expect(frei.art).toBe("liste");
    expect(frei.filter).toEqual({ von: 1980 });
  }
});

test("beim Nachbessern kommt kein neuer Filter dazu", async () => {
  const { chat, anfragen } = modell(
    ruf({ sprachen: ["de"] }),
    ruf({ laender: ["DE"], titelwoerter_deutsch: ["Liebe"], bis: 1980 }),
  );
  const vorschlag = await themengespraech({
    thema: "Deutsche Musik",
    katalog: songs(40, { jahr: 1985, laender: ["DE"] }),
    chat,
  }).vorschlagen();
  expect(vorschlag.art).toBe("liste");
  expect(vorschlag.filter).toEqual({ laender: ["DE"] });
  expect(anfragen[1]).toContain("laender statt sprachen");
  expect(anfragen[1]).not.toContain("andere Titelwörter");
});

test("gibt nach vier Versuchen auf und zeigt den besten", async () => {
  const { chat, anfragen } = modell(
    ruf({ laender: ["SE"] }),
    ruf({ laender: ["DE"] }),
    ruf({ laender: ["GB"] }),
    ruf({ laender: ["US"] }),
  );
  const vorschlag = await themengespraech({
    thema: "Musik von irgendwo",
    katalog: [
      ...songs(5, { jahr: 1985, laender: ["SE"] }),
      ...songs(9, { jahr: 1986, laender: ["DE"] }),
    ],
    chat,
  }).vorschlagen();
  expect(vorschlag).toMatchObject({
    art: "zu-wenige",
    filter: { laender: ["DE"] },
    treffer: 9,
  });
  expect(anfragen).toHaveLength(4);
});

test("hört auf, wenn das Modell dieselbe Suche wiederholt", async () => {
  const { chat, anfragen } = modell(
    ruf({ laender: ["SE"], von: 1980 }),
    ruf({ von: 1980, laender: ["SE"] }),
  );
  const vorschlag = await themengespraech({
    thema: "Schwedische Musik ab 1980",
    katalog: songs(5, { jahr: 1985, laender: ["SE"] }),
    chat,
  }).vorschlagen();
  expect(vorschlag).toMatchObject({ art: "zu-wenige", treffer: 5 });
  expect(anfragen).toHaveLength(2);
});

test("hört sofort auf, wenn es nichts zu ändern gibt", async () => {
  const { chat, anfragen } = modell(ruf({ von: 1980, bis: 1989 }));
  const vorschlag = await themengespraech({
    thema: "Musik der 80er",
    katalog: songs(5, { jahr: 1985 }),
    chat,
  }).vorschlagen();
  expect(vorschlag).toMatchObject({ art: "zu-wenige", treffer: 5 });
  expect(anfragen).toHaveLength(1);
});

test("lässt das Modell die Herkunft weg, darf es noch einmal suchen", async () => {
  const { chat, anfragen } = modell(
    ruf({ genres: ["pop"], sprachen: ["de"] }),
    ruf({ genres: ["pop"] }),
    ruf({ genres: ["pop"], laender: ["DE"] }),
  );
  const vorschlag = await themengespraech({
    thema: "Deutschpop",
    katalog: songs(40, { jahr: 1995, genres: ["pop"], laender: ["DE"] }),
    chat,
  }).vorschlagen();
  expect(vorschlag).toMatchObject({
    art: "liste",
    filter: { genres: ["pop"], laender: ["DE"] },
  });
  expect(anfragen).toHaveLength(3);
  expect(anfragen[2]).toContain("Die Herkunft darf nicht wegfallen");
});

test("mit der Rückmeldung erfährt das Modell, welche Suche der DJ gesehen hat", async () => {
  const { chat, anfragen } = modell(
    ruf({ genres: ["pop"], sprachen: ["de"] }),
    ruf({ laender: ["DE"] }),
  );
  const gespraech = themengespraech({
    thema: "Deutschpop",
    katalog: songs(40, { jahr: 1995, genres: ["pop"], laender: ["DE"] }),
    chat,
  });
  await gespraech.vorschlagen();
  await gespraech.vorschlagen("auch die 2000er");
  const { nachrichten } = JSON.parse(anfragen[2]) as {
    nachrichten: Nachricht[];
  };
  expect(nachrichten.at(-1)?.content).toBe(
    'Der DJ sah diese Suche: {"genres":["pop"],"laender":["DE"]}. Rückmeldung des DJs: auch die 2000er',
  );
});

test("die Rückmeldung des DJs geht ins selbe Gespräch", async () => {
  const { chat, anfragen } = modell(
    ruf({ von: 1990, bis: 1999 }),
    ruf({ von: 1990, bis: 1999, laender: ["DE"] }),
  );
  const gespraech = themengespraech({
    thema: "Deutschpop der 90er",
    katalog: songs(40, { jahr: 1995, laender: ["DE"] }),
    chat,
  });
  await gespraech.vorschlagen();
  const zweiter = await gespraech.vorschlagen("nur aus Deutschland");
  expect(zweiter.filter.laender).toEqual(["DE"]);
  expect(anfragen[1]).toContain("Deutschpop der 90er");
  expect(anfragen[1]).toContain('"arguments":{"von":1990,"bis":1999}');
  expect(anfragen[1]).toContain("nur aus Deutschland");
});

test("falsche Eingaben des Modells brechen nicht ab, das Modell erfährt den Fehler", async () => {
  const falsch: [Nachricht, string][] = [
    [ruf({ genres: ["deutschpop"] }), "genres"],
    [ruf({ von: "neunzig" }), "von"],
    [ruf({ von: 90, bis: 99 }), "von"],
    [ruf({ von: 1999, bis: 1990 }), "von liegt nach bis"],
    [ruf({ laender: ["Deutschland"] }), "laender"],
    [ruf({ titelwoerter_deutsch: ["-"] }), "titelwoerter_deutsch"],
    [ruf({ titelwoerter_englisch: [" "] }), "titelwoerter_englisch"],
    [ruf({}), "Filter"],
    [ruf("Regen"), "Filter"],
    [ruf({ von: 1980 }, "songs_loeschen"), "suche_vorschlagen"],
    [{ role: "assistant", content: "Gern!" }, "suche_vorschlagen"],
  ];
  for (const [antwort, hinweis] of falsch) {
    const { chat, anfragen } = modell(antwort, ruf({ von: 1980 }));
    const versuche: number[] = [];
    const vorschlag = await themengespraech({
      thema: "Musik der 80er",
      katalog: songs(40, { jahr: 1985 }),
      chat,
      onVersuch: (_, anzahl) => versuche.push(anzahl),
    }).vorschlagen();
    expect(vorschlag.art).toBe("liste");
    expect(versuche).toEqual([0, 40]);
    const { nachrichten } = JSON.parse(anfragen[1]) as {
      nachrichten: Nachricht[];
    };
    expect(nachrichten.at(-1)?.content).toContain(hinweis);
  }
});

test("die KI sieht keine Songs und kein Spotify", async () => {
  const { chat, anfragen } = modell(
    ruf({ laender: ["SE"], von: 1980 }),
    ruf({ sprachen: ["sv"], von: 1980 }),
  );
  const gespraech = themengespraech({
    thema: "Musik der 80er",
    katalog: [
      ...songs(5, { jahr: 1985, laender: ["SE"] }),
      ...songs(35, { jahr: 1986, sprachen: ["sv"] }),
    ],
    chat,
  });
  await gespraech.vorschlagen();
  await gespraech.vorschlagen("passt noch nicht");
  expect(anfragen).toHaveLength(3);
  expect(anfragen.join()).not.toMatch(/Geheim|spotify/i);
});

test("der Vorschlag verrät dem DJ Filter und Zahlen, aber keine Lösung", () => {
  const text = vorschlagText({
    art: "liste",
    filter: {
      genres: ["rock", "hiphop"],
      laender: ["DE"],
      sprachen: ["de"],
      von: 1980,
      bis: 1989,
      titelwoerter_deutsch: ["Regen"],
      titelwoerter_englisch: ["rain"],
    },
    treffer: 1623,
    songs: songs(100, { jahr: 1985 }),
  });
  expect(text).toBe(
    "Rock oder Hip-Hop, Deutschland, deutsch, 1980 bis 1989, im Titel „Regen“ oder „rain“: " +
      "1.623 Treffer, 100 Songs auf der Liste",
  );
});

test("der Vorschlag sagt, wenn es zu wenige Songs sind", () => {
  expect(
    vorschlagText({
      art: "zu-wenige",
      filter: { von: 1990 },
      treffer: 12,
      songs: songs(12, { jahr: 1995 }),
    }),
  ).toBe("ab 1990: 12 Treffer, nur 12 Songs, mindestens 30 sind nötig");
  expect(
    vorschlagText({ art: "zu-wenige", filter: {}, treffer: 0, songs: [] }),
  ).toBe("keine brauchbare Suche gefunden");
});

test("30 Songs reichen, 29 nicht", async () => {
  const art = async (anzahl: number) => {
    const { chat } = modell(ruf({ von: 1980 }));
    const katalog = songs(anzahl, { jahr: 1985 });
    const thema = "Musik der 80er";
    return (await themengespraech({ thema, katalog, chat }).vorschlagen()).art;
  };
  expect(await art(30)).toBe("liste");
  expect(await art(29)).toBe("zu-wenige");
});

test("alle Genres zusammen sind kein Filter", async () => {
  const { chat } = modell(ruf({ genres: GENRES, von: 1980 }));
  const vorschlag = await themengespraech({
    thema: "Klassiker",
    katalog: songs(40, { jahr: 1985 }),
    chat,
  }).vorschlagen();
  expect(vorschlag.filter).toEqual({ von: 1980 });
});

test("ohne gültige Suche bleibt der Filter leer, eine Rückmeldung hilft weiter", async () => {
  const text: Nachricht = { role: "assistant", content: "Gern!" };
  const { chat, anfragen } = modell(
    text,
    ruf({ von: "neunzig" }),
    text,
    text,
    ruf({ von: 1980 }),
  );
  const gespraech = themengespraech({
    thema: "Musik",
    katalog: songs(40, { jahr: 1985 }),
    chat,
  });
  expect(await gespraech.vorschlagen()).toEqual({
    art: "zu-wenige",
    filter: {},
    treffer: 0,
    songs: [],
  });
  expect(anfragen).toHaveLength(4);
  expect((await gespraech.vorschlagen("ab 1980")).art).toBe("liste");
});

test("suchText beschreibt die Suche für den DJ, ohne Filter ist er leer", () => {
  expect(
    suchText({ genres: ["pop"], sprachen: ["de"], von: 1990, bis: 1999 }),
  ).toBe("Pop, deutsch, 1990 bis 1999");
  expect(
    suchText({ genres: ["rock"], laender: ["GB"], von: 1980, bis: 1989 }),
  ).toBe("Rock, Vereinigtes Königreich, 1980 bis 1989");
  expect(suchText({})).toBe("");
});

test("nach einem Fehler sieht das Modell die Rückmeldung beim neuen Versuch nur einmal", async () => {
  const { chat, anfragen } = modell(ruf({ von: 1990, bis: 1999 }));
  let aus = false;
  const gespraech = themengespraech({
    thema: "Rock",
    katalog: songs(40, { jahr: 1995 }),
    chat: async (...p) => {
      if (aus) throw new Error("Ollama läuft nicht.");
      return chat(...p);
    },
  });
  await gespraech.vorschlagen();
  aus = true;
  await expect(gespraech.vorschlagen("zehn Jahre früher")).rejects.toThrow();
  aus = false;
  await gespraech.vorschlagen("zehn Jahre früher");
  expect(anfragen.at(-1)!.split("zehn Jahre früher")).toHaveLength(2);
});

test("nach dem Abbrechen fragt der Agent das Modell nicht weiter", async () => {
  const abbruch = new AbortController();
  let fragen = 0;
  const gespraech = themengespraech({
    thema: "Deutschpop",
    katalog: [],
    chat: async () => {
      fragen++;
      abbruch.abort();
      return ruf({ laender: ["DE"] });
    },
  });
  await expect(
    gespraech.vorschlagen(undefined, abbruch.signal),
  ).rejects.toMatchObject({ name: "AbortError" });
  expect(fragen).toBe(1);
});

// Fund bei der Abnahme: „Drake Klassiker“ ergab Hip-Hop von 1950 bis 2000.
test("nennt das Thema einen Interpreten, kommen nur seine Songs", async () => {
  const drake = songs(40, { jahr: 2016, interpreten: ["Drake"] });
  const { chat } = modell(ruf({ interpreten: ["Drake"] }));
  const vorschlag = await themengespraech({
    thema: "Drake Klassiker",
    katalog: [...songs(60, { jahr: 1995 }), ...drake],
    chat,
  }).vorschlagen();
  expect(vorschlag.art).toBe("liste");
  expect(vorschlag.songs).toEqual(drake);
  expect(suchText(vorschlag.filter)).toBe("Songs von Drake");
});

test("Interpreten, die der DJ nicht nennt, lehnt der Code ab, sie verrieten Lösungen", async () => {
  const { chat, anfragen } = modell(
    ruf({ interpreten: ["Backstreet Boys"] }),
    ruf({ von: 1990, bis: 1999 }),
  );
  const vorschlag = await themengespraech({
    thema: "Boybands der 90er",
    katalog: songs(40, { jahr: 1995 }),
    chat,
  }).vorschlagen();
  expect(vorschlag.filter).toEqual({ von: 1990, bis: 1999 });
  expect(anfragen[1]).toContain("nennt der DJ nicht");
});

test("einen Interpreten darf der DJ auch verkürzt oder erst in der Rückmeldung nennen", async () => {
  const katalog = [
    ...songs(40, { jahr: 1985, interpreten: ["Herbert Grönemeyer"] }),
    ...songs(40, { jahr: 1986 }),
  ];
  const { chat } = modell(
    ruf({ von: 1980 }),
    ruf({ interpreten: ["Herbert Grönemeyer"] }),
  );
  const gespraech = themengespraech({ thema: "80er", katalog, chat });
  await gespraech.vorschlagen();
  const vorschlag = await gespraech.vorschlagen("nur Grönemeyer");
  expect(vorschlag.filter).toEqual({ interpreten: ["Herbert Grönemeyer"] });
  expect(vorschlag.songs).toHaveLength(40);
});

test("bei einem Interpreten gilt ein Zeitraum nur, wenn der DJ einen nennt", async () => {
  const katalog = songs(40, { jahr: 2016, interpreten: ["Drake"] });
  const filterZu = async (thema: string, von: number, bis: number) => {
    // Die echte KI schickt auch einen einzelnen Namen ohne Liste.
    const { chat } = modell(ruf({ interpreten: "Drake", von, bis }));
    return (await themengespraech({ thema, katalog, chat }).vorschlagen())
      .filter;
  };
  expect(await filterZu("Drake Klassiker", 1950, 2000)).toEqual({
    interpreten: ["Drake"],
  });
  expect(await filterZu("Drake der 2010er", 2010, 2019)).toEqual({
    interpreten: ["Drake"],
    von: 2010,
    bis: 2019,
  });
});

// Funde aus dem Review von PR 150.
test.each([
  ["Drakes Klassiker", "Drake", { von: 1950, bis: 2000 }, {}],
  ["AC/DC Klassiker", "ACDC", {}, {}],
  ["acdc", "AC/DC", {}, {}],
  ["Pink Klassiker", "P!nk", {}, {}],
  ["50 Cent Klassiker", "50 Cent", { von: 1950, bis: 2000 }, {}],
  [
    "Eminem der Nullerjahre",
    "Eminem",
    { von: 2000, bis: 2009 },
    { von: 2000, bis: 2009 },
  ],
  ["Queen bis 2000", "Queen", { bis: 2000 }, { bis: 2000 }],
])(
  "%s: %s gilt als genannt, der Zeitraum stimmt",
  async (thema, name, zeit, erwartet) => {
    const { chat } = modell(ruf({ interpreten: [name], ...zeit }));
    const { filter } = await themengespraech({
      thema,
      katalog: songs(40, { jahr: 2000, interpreten: [name] }),
      chat,
    }).vorschlagen();
    expect(filter).toEqual({ interpreten: [name], ...erwartet });
  },
);

test.each([
  [{ interpreten: ["Drake"] }, true],
  [{ interpreten: ["Drake"], von: 2019, laender: undefined }, true],
  [{ interpreten: ["Drake"], genres: ["hiphop" as const] }, false],
  [{ interpreten: ["Drake"], laender: ["CA"] }, false],
  [{ interpreten: ["Drake"], sprachen: ["en"] }, false],
  [{ interpreten: ["Drake"], titelwoerter_deutsch: ["Liebe"] }, false],
  [{ von: 2019 }, false],
  [{}, false],
])("nurKuenstler: %o ergibt %s", (filter, erwartet) => {
  expect(nurKuenstler(filter)).toBe(erwartet);
});

test("hat einer der genannten Künstler zu wenige Songs, fehlt er, auch wenn es zusammen reicht", () => {
  const katalog = [
    ...songs(60, { jahr: 1985, interpreten: ["Queen"] }),
    ...songs(40, { jahr: 2010, interpreten: ["Eminem"] }),
    ...songs(5, { jahr: 1986, interpreten: ["Herbert Grönemeyer"] }),
  ];
  const fehlt = (filter: Suchfilter) => kuenstlerFehlt(katalog, filter);
  expect(fehlt({ interpreten: ["Queen", "Grönemeyer"] })).toBe(true);
  expect(fehlt({ interpreten: ["Queen", "Eminem"] })).toBe(false);
  expect(fehlt({ interpreten: ["Queen", "Eminem"], von: 2000 })).toBe(true);
  expect(fehlt({ interpreten: ["Grönemeyer"], genres: ["pop"] })).toBe(false);
});
