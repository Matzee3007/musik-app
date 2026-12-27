import { expect, test, type Page } from "@playwright/test";
import { alleSchliessen, raumEroeffnen, Spieler, Tisch } from "./hilfen/raum";

// Anforderungen aus dem Design (docs/plaene/2026-10-22-design-spielshow.md und 2026-10-22-design-ueberarbeitung.md),
// die sich messen lassen.
// Tisch und Spieler kommen von den Bots, damit alleSchliessen ihre Kontexte auch nach einem Fehlschlag schließt.

test.afterEach(alleSchliessen);

test("Grund, Text und Schrift der Spielshow", async ({ page }) => {
  await page.goto("/");
  const body = page.locator("body");
  await expect(body).toHaveCSS("background-color", "rgb(21, 24, 26)");
  await expect(body).toHaveCSS("color", "rgb(245, 248, 249)");
  expect(await body.evaluate((e) => getComputedStyle(e).fontFamily)).toMatch(
    /Hanken Grotesk/,
  );
});

// Startseite, Modus, Ort, Lobby und Playlist (Plan 2026-12-21-redesign-plattenseite). Spotify ist nachgebaut, damit
// die Playlists ohne echte Anmeldung erscheinen.
const playlists = [
  "80er Party",
  "Indie Abend mit einem ziemlich langen Namen für die Kachel im Raster",
  "Rock Hymnen",
].map((name, i) => ({
  id: `p${i}`,
  name,
  owner: { id: "dj" },
  items: { total: 30 },
  images: null,
}));

// Player von Spotify ohne Ton: meldet sich bereit und nimmt jeden Befehl an.
const SDK = `window.Spotify = { Player: class {
  addListener(ereignis, hoerer) { if (ereignis === "ready") this.bereit = hoerer; return true; }
  async connect() { setTimeout(() => this.bereit({ device_id: "g1" })); return true; }
  disconnect() {}
  async activateElement() {} async pause() {} async resume() {} async seek() {}
} };
window.onSpotifyWebPlaybackSDKReady();`;

// Mit song hat jede Playlist fünf Songs mit diesen Angaben, und der Player ist nachgebaut.
async function spotifyNachbauen(
  seite: Page,
  song?: { titel: string; jahr: number },
) {
  await seite.route("https://api.spotify.com/v1/**", (r) =>
    r.fulfill({ status: 204, body: "" }),
  );
  await seite.route("https://api.spotify.com/v1/me", (r) =>
    r.fulfill({ json: { id: "dj" } }),
  );
  await seite.route("https://api.spotify.com/v1/me/playlists**", (r) =>
    r.fulfill({ json: { items: playlists, next: null } }),
  );
  await seite.addInitScript(() =>
    localStorage.setItem(
      "musik-app:spotify-token",
      JSON.stringify({
        accessToken: "a1",
        refreshToken: "r1",
        ablauf: Date.now() + 3_600_000,
      }),
    ),
  );
  if (!song) return;
  await seite.route("https://api.spotify.com/v1/playlists/**", (r) =>
    r.fulfill({
      json: {
        next: null,
        items: [0, 1, 2, 3, 4].map((i) => ({
          is_local: false,
          item: {
            type: "track",
            id: `t${i}`,
            name: song.titel,
            artists: [{ name: "Interpret" }],
            album: { release_date: String(song.jahr), images: [] },
            external_ids: { isrc: `GBUM7102900${i}` },
          },
        })),
      },
    }),
  );
  await seite.route("**/api/erscheinungsjahr**", (r) =>
    r.fulfill({ json: { jahre: {} } }),
  );
  await seite.route("https://sdk.scdn.co/**", (r) =>
    r.fulfill({ contentType: "text/javascript", body: SDK }),
  );
}

// Der Tisch im Spiel (ADR 0019): MacBook, 16:9-Monitor und kleiner Laptop, in jedem Zustand ohne Scrollen.
async function passtOhneScrollen(seite: Page) {
  const fenster = seite.viewportSize()!;
  const [breite, hoch] = await seite.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.scrollHeight,
  ]);
  expect(breite).toBeLessThanOrEqual(fenster.width);
  expect(hoch).toBeLessThanOrEqual(fenster.height);
}

for (const [width, height] of [
  [1280, 720],
  [1280, 800],
  [1512, 830],
  [2560, 1300],
]) {
  test(`Tisch passt im Spiel bei ${width}×${height} ohne Scrollen, die Tafel bleibt gleich groß`, async ({
    browser,
  }) => {
    const tisch = await Tisch.eroeffnen(browser);
    const seite = tisch.seite;
    await seite.setViewportSize({ width, height });
    await tisch.demoStarten();
    const tafeln = new Set<string>();
    const pruefen = async () => {
      await passtOhneScrollen(seite);
      const tafel = seite.getByRole("region", { name: "Tisch" });
      tafeln.add(JSON.stringify(await tafel.boundingBox()));
    };
    await seite.getByRole("button", { name: "Rad drehen" }).waitFor();
    await pruefen();
    await seite.getByRole("button", { name: "Rad drehen" }).click();
    await pruefen();
    const loesung = seite.getByRole("button", { name: "Lösung anzeigen" });
    await loesung.waitFor({ timeout: 15_000 });
    await pruefen();
    await loesung.click();
    await seite.getByRole("button", { name: "Nächste Runde" }).waitFor();
    await pruefen();
    expect(tafeln.size).toBe(1);
  });
}

// Ollama ist nachgebaut, damit der Test ohne lokale KI läuft und jeden Zustand der Anleitung zeigt (ADR 0017).
for (const [width, height] of [
  [1280, 720],
  [1512, 830],
  [2560, 1300],
]) {
  test(`Anleitung für die lokale KI passt bei ${width}×${height} in jedem Zustand`, async ({
    browser,
  }) => {
    const kontext = await browser.newContext({ viewport: { width, height } });
    const seite = await kontext.newPage();
    let modelle: object[] | null = null;
    let gefragt = 0;
    // Hält die erste Antwort zurück, solange der Test „wird geprüft“ misst.
    const freigabe = Promise.withResolvers<void>();
    await seite.route("http://127.0.0.1:11434/api/tags", (r) => {
      gefragt++;
      return modelle
        ? r.fulfill({ json: { models: modelle } })
        : freigabe.promise.then(() => r.abort());
    });
    await spotifyNachbauen(seite);
    await seite.goto("/");
    await seite.getByRole("button", { name: "Raum eröffnen" }).click();
    await seite.getByText("Rock Hymnen").waitFor();
    expect(gefragt).toBe(0);

    const info = seite.getByRole("button", {
      name: "So nutzt du eine lokale KI",
    });
    const tipp = seite.locator(".tipp");
    await expect(tipp).toBeHidden();
    await info.hover();
    await expect(tipp).toBeInViewport({ ratio: 1 });
    await info.click();

    const passt = async (name: string) => {
      await passtOhneScrollen(seite);
      const innen = await seite.locator(".anleitung").evaluate((e) => {
        const unten = e.getBoundingClientRect().bottom;
        const letzter = e.querySelector("li:last-child")!;
        return {
          ueber: e.scrollHeight - e.clientHeight,
          rest: unten - letzter.getBoundingClientRect().bottom,
        };
      });
      expect(innen.ueber, name).toBeLessThanOrEqual(0);
      expect(innen.rest, name).toBeGreaterThanOrEqual(0);
    };
    const meldung = seite.locator(".meldung");
    for (const rechner of ["Windows", "Mac"]) {
      await seite.getByRole("radio", { name: rechner }).check();
      await passt(`offen ${rechner}`);
    }
    await seite.getByRole("button", { name: "Verbindung prüfen" }).click();
    await seite.getByText("Wird gerade geprüft").waitFor();
    await passt("wird geprüft");
    freigabe.resolve();
    await expect(meldung).toHaveText(/^Keine Verbindung/);
    await passt("keine Verbindung");
    modelle = [{ name: "klein", capabilities: ["completion"] }];
    await seite.getByRole("button", { name: "Nochmal prüfen" }).click();
    await expect(meldung).toHaveText(/kein Modell mit „tools“/);
    await passt("Modell fehlt");
    modelle = [{ name: "abc:9b", capabilities: ["tools"] }];
    await seite.getByRole("button", { name: "Nochmal prüfen" }).click();
    await expect(seite.getByLabel("KI-Modell")).toHaveValue("abc:9b");
    await passt("bereit");
    // Mit der Tastatur: Unten links liegt lokal das Symbol von Next.js über dem Link.
    await seite
      .getByRole("button", { name: "Zurück zu den Playlists" })
      .press("Enter");
    await seite
      .getByRole("button", { name: /^KI-generierte Playlist erstellen/ })
      .click();
    // Die nachgebaute Anmeldung hat das Recht für Playlists nicht, bis hierher reicht der Test.
    await seite
      .getByText("Die App braucht einmalig dein Okay, Playlists anzulegen.")
      .waitFor();
    await kontext.close();
  });
}

// Funde aus dem Review von PR 149: schmales Fenster und niedriger Windows-Laptop.
test("Info-Knopf bei 1024 px anklickbar, Anleitung bei 640 px Höhe bis zum Ende lesbar", async ({
  browser,
}) => {
  const kontext = await browser.newContext({
    viewport: { width: 1024, height: 768 },
  });
  const seite = await kontext.newPage();
  await spotifyNachbauen(seite);
  await seite.goto("/");
  await seite.getByRole("button", { name: "Raum eröffnen" }).click();
  await seite
    .getByRole("button", { name: "So nutzt du eine lokale KI" })
    .click({ timeout: 5_000 });
  await seite.setViewportSize({ width: 1366, height: 640 });
  const letzter = seite.locator(".anleitung li").last();
  await letzter.scrollIntoViewIfNeeded();
  const unten = await letzter.evaluate((e) => e.getBoundingClientRect().bottom);
  const fuss = await seite
    .locator(".fuss")
    .evaluate((e) => e.getBoundingClientRect().top);
  expect(unten).toBeLessThanOrEqual(fuss);
  await kontext.close();
});

// Zufall fest: 0,999 dreht immer „Jahr ±3“, 0 immer „Titel“. Die Demo-Songs bekommen den längsten Fall vom nachgebauten
// Spotify, damit die Tafel ihn wirklich einpassen muss.
const TITEL_40 = "Donaudampfschifffahrt im Winter vor Wien";
for (const [zufall, erwartet] of [
  [0.999, "1992 bis 1998"],
  [0, TITEL_40],
] as const) {
  for (const [width, height] of [
    [1280, 800],
    [1512, 830],
    [2560, 1300],
  ]) {
    test(`Lösung „${erwartet}“ ganz lesbar bei ${width}×${height}`, async ({
      browser,
    }) => {
      const kontext = await browser.newContext({ viewport: { width, height } });
      const seite = await kontext.newPage();
      await spotifyNachbauen(seite, { titel: TITEL_40, jahr: 1995 });
      await seite.goto("/");
      await seite.getByRole("button", { name: "Raum eröffnen" }).click();
      await seite.getByText("Rock Hymnen").click();
      // Vor dem Start: Das Spiel merkt sich den Zufall.
      await seite.evaluate((z) => void (Math.random = () => z), zufall);
      await seite.getByRole("button", { name: "Spiel starten" }).click();
      await seite.getByRole("button", { name: "Rad drehen" }).click();
      await seite
        .getByRole("button", { name: "Lösung anzeigen" })
        .click({ timeout: 15_000 });
      const loesung = seite.getByRole("heading", { name: erwartet });
      await loesung.waitFor();
      await seite.evaluate(() => document.fonts.ready);
      const lage = await loesung.evaluate((e) => {
        const tafel = e.closest(".buehne")!.getBoundingClientRect();
        const r = e.getBoundingClientRect();
        return {
          ueber: e.scrollWidth - e.clientWidth,
          rechts: tafel.right - r.right,
          // Auch Song und Hinweis unter der Lösung liegen noch auf der Tafel.
          unten: tafel.bottom - e.parentElement!.getBoundingClientRect().bottom,
          oben:
            r.top -
            e.closest(".lage")!.querySelector(".kat")!.getBoundingClientRect()
              .bottom,
          schrift: parseFloat(getComputedStyle(e).fontSize),
        };
      });
      expect(lage.ueber).toBeLessThanOrEqual(0);
      expect(lage.rechts).toBeGreaterThan(0);
      expect(lage.unten).toBeGreaterThan(0);
      expect(lage.oben).toBeGreaterThanOrEqual(0);
      // Vom Sofa aus lesbar.
      expect(lage.schrift).toBeGreaterThanOrEqual(48);
      await passtOhneScrollen(seite);
      await kontext.close();
    });
  }
}

test("acht Spieler passen bei 1280×720 ohne Scrollen auf den Tisch", async ({
  browser,
}) => {
  const tisch = await Tisch.eroeffnen(browser);
  await tisch.seite.setViewportSize({ width: 1280, height: 720 });
  const namen = ["Anna", "Ben", "Cem", "Dora", "Emil", "Fee", "Gus", "Hanna"];
  for (const name of namen) await Spieler.beitreten(browser, tisch.code, name);
  await tisch.demoStarten();
  for (const name of namen) await tisch.zeigt(name, 0);
  await passtOhneScrollen(tisch.seite);
  const liste = tisch.seite.getByLabel("Spielstand").getByRole("list");
  expect(
    await liste.evaluate((e) => e.scrollHeight - e.clientHeight),
  ).toBeLessThanOrEqual(0);
  for (const name of namen)
    await expect(tisch.spieler(name)).toBeInViewport({ ratio: 1 });
});

test("online stehen acht Spieler bei 1280×720 ganz im Spielstand über der Karte", async ({
  browser,
}) => {
  const dj = await Tisch.eroeffnen(browser, "Maximilian");
  await dj.seite.setViewportSize({ width: 1280, height: 720 });
  for (const name of [
    "Alexandra",
    "Benedikt",
    "Christina",
    "Dominique",
    "Elisabeth",
    "Friederike",
    "Gabriele",
  ])
    await Spieler.beitreten(browser, dj.code, name);
  await dj.demoStarten();
  const liste = dj.seite.getByRole("list", { name: "Spielstand" });
  await expect(liste.getByRole("listitem")).toHaveCount(8);
  await expect(liste.getByText("0", { exact: true })).toHaveCount(8);
  // Der längste Fall: Mehrere brauchen nur noch ein Feld.
  await liste.evaluate((e) => {
    for (const li of [...e.children].slice(0, 3)) {
      li.className = "knapp";
      li.append(", noch 1 Feld");
    }
  });
  expect(
    await liste.evaluate((e) => e.scrollHeight - e.clientHeight),
  ).toBeLessThanOrEqual(0);
  await expect(dj.seite.getByLabel("Notiz")).toBeInViewport({ ratio: 1 });
  await passtOhneScrollen(dj.seite);
});

// Fester Zufall: Alle bekommen dieselbe Karte, das Rad steht immer auf „Jahr ±3“, nach fünf Runden haben alle Bingo.
test("drei Gewinner: alle Karten ganz sichtbar über dem Knopf", async ({
  browser,
}) => {
  test.setTimeout(90_000);
  const fest = () => void (Math.random = () => 0.999);
  const tisch = await Tisch.eroeffnen(browser);
  await tisch.seite.setViewportSize({ width: 1280, height: 720 });
  const spieler: Spieler[] = [];
  for (const name of ["Anna", "Ben", "Cem"]) {
    const s = await Spieler.beitreten(browser, tisch.code, name);
    await s.seite.evaluate(fest);
    spieler.push(s);
  }
  await tisch.seite.evaluate(fest);
  await tisch.demoStarten();
  for (let runde = 0; runde < 5; runde++) {
    const kategorie = await tisch.drehen();
    await Promise.all(spieler.map((s) => s.abhaken(kategorie)));
  }
  await tisch.bingo().waitFor();
  const knopf = (await tisch.seite
    .getByRole("button", { name: "Neues Spiel" })
    .boundingBox())!;
  for (const { name } of spieler) {
    const karte = tisch.seite.getByRole("img", { name: `Karte von ${name}` });
    const box = (await karte.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(knopf.y);
    expect(Math.abs(box.width - box.height)).toBeLessThanOrEqual(1);
    expect(box.width).toBeGreaterThanOrEqual(150);
  }
  await passtOhneScrollen(tisch.seite);
});

test("Tisch scrollt am Handy nicht seitlich", async ({ browser }) => {
  const tisch = await Tisch.eroeffnen(browser);
  const seite = tisch.seite;
  await seite.setViewportSize({ width: 360, height: 780 });
  await tisch.demoStarten();
  expect(
    await seite.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
});

// Wörter der Karte, die über den Rand ihres Felds ragen. scrollWidth genügt nicht: Zentrierter Text ragt nach beiden
// Seiten hinaus, und nur der Teil rechts zählt.
function abgeschnitteneWoerter(spieler: Spieler) {
  return spieler.felder().evaluateAll((felder) =>
    felder.flatMap((feld) => {
      const text = document.createRange();
      text.selectNodeContents(feld.querySelector("span")!);
      const wort = text.getBoundingClientRect();
      const rand = feld.getBoundingClientRect();
      // Mit etwas Luft zum Rand, sonst sieht das Wort abgeschnitten aus.
      return wort.left < rand.left + 3 ||
        wort.right > rand.right - 3 ||
        wort.top < rand.top ||
        wort.bottom > rand.bottom
        ? [feld.textContent]
        : [];
    }),
  );
}

for (const [width, height] of [
  [390, 800],
  [360, 780],
]) {
  test(`Handy ${width}×${height}: Kategorie, Karte und Notiz ohne Scrollen, jedes Wort ganz lesbar`, async ({
    browser,
  }) => {
    const tisch = await Tisch.eroeffnen(browser);
    const anna = await Spieler.beitreten(browser, tisch.code, "Anna");
    await anna.seite.setViewportSize({ width, height });
    const pruefen = async () => {
      await passtOhneScrollen(anna.seite);
      expect(await abgeschnitteneWoerter(anna)).toEqual([]);
    };
    await tisch.demoStarten();
    await expect(anna.felder()).toHaveCount(25);
    await pruefen();
    const kategorie = await tisch.drehen();
    await expect(
      anna.seite.getByRole("heading", { name: kategorie, exact: true }),
    ).toBeInViewport({ ratio: 1 });
    await expect(anna.freieFelder()).toHaveCount(5);
    await pruefen();
    await anna.abhaken(kategorie);
    await expect(anna.seite.getByLabel("Notiz")).toBeInViewport({ ratio: 1 });
    await pruefen();
    // Ohne Notizen wird die Schrift in den Feldern größer.
    await anna.seite.getByRole("button", { name: "Notizen aus" }).click();
    await expect(
      anna.seite.getByRole("button", { name: "Notizen an" }),
    ).toBeInViewport({ ratio: 1 });
    await pruefen();
  });

  test(`Handy ${width}×${height}: Der Buzzer steht ohne Scrollen unter der Karte`, async ({
    browser,
  }) => {
    const tisch = await Tisch.eroeffnen(browser, undefined, "Buzzer-Modus");
    const anna = await Spieler.beitreten(browser, tisch.code, "Anna");
    await anna.seite.setViewportSize({ width, height });
    await tisch.demoStarten();
    await tisch.seite.getByRole("button", { name: "Rad drehen" }).click();
    const knopf = anna.seite.getByRole("button", { name: /^Buzzern/ });
    await expect(knopf).toBeEnabled({ timeout: 15_000 });
    await expect(knopf).toBeInViewport({ ratio: 1 });
    await passtOhneScrollen(anna.seite);
    expect(await abgeschnitteneWoerter(anna)).toEqual([]);
  });
}

// Nichts in der Fußleiste ragt aus ihr heraus oder unter die Hauptaktion.
async function fussPasst(seite: Page) {
  const zuWeit = await seite.locator(".fuss .links").evaluate((e) => {
    const rechts = e.getBoundingClientRect().right;
    return [...e.children].flatMap((k) => {
      const r = k.getBoundingClientRect();
      return r.right > rechts + 1 || r.bottom > window.innerHeight
        ? [k.textContent]
        : [];
    });
  });
  expect(zuWeit).toEqual([]);
}

// Mit Buzzer hat der DJ die meisten Knöpfe: Pause, Buzzern und Ton teilen neben der Zeit.
test("Online-DJ im Buzzer-Modus 1280×720: Fußleiste läuft nicht über", async ({
  browser,
}) => {
  const kontext = await browser.newContext({
    viewport: { width: 1280, height: 720 },
  });
  const seite = await kontext.newPage();
  await spotifyNachbauen(seite, { titel: "Wonderwall", jahr: 1995 });
  await seite.goto("/");
  await seite.getByRole("radio", { name: /^Online-Modus/ }).check();
  await seite.getByRole("radio", { name: /^Buzzer-Modus/ }).check();
  await seite.getByRole("button", { name: "Raum eröffnen" }).click();
  await seite.getByText("Rock Hymnen").click();
  await seite.getByRole("button", { name: "Spiel starten" }).click();
  await seite.getByRole("button", { name: "Rad drehen" }).click();
  await seite
    .getByRole("button", { name: /^Buzzern/ })
    .waitFor({ timeout: 15_000 });
  await fussPasst(seite);
  await passtOhneScrollen(seite);
  await seite.getByRole("button", { name: "Pause" }).click();
  await seite.getByRole("button", { name: "Weiterhören" }).waitFor();
  await fussPasst(seite);
  // Text und Zeit stehen in einer Zeile.
  expect(
    await seite.locator(".fuss .lied p").evaluate((p) => {
      const [text, zeit] = [...p.children].map((k) =>
        k.getClientRects().length > 0 ? k.getBoundingClientRect().height : 0,
      );
      return Math.max(text, zeit) < 30;
    }),
  ).toBe(true);
  await kontext.close();
});

// Online sieht der Spieler Tafel und Karte nebeneinander, in jeder Phase und ohne Scrollen (ADR 0019).
for (const [width, height] of [
  [1280, 720],
  [1512, 830],
  [2560, 1300],
]) {
  test(`Online-Spieler ${width}×${height}: Karte in jeder Phase ganz sichtbar`, async ({
    browser,
  }) => {
    const dj = await Tisch.eroeffnen(browser, "Dana");
    await dj.seite.setViewportSize({ width, height });
    const anna = await Spieler.beitreten(browser, dj.code, "Anna");
    await anna.seite.setViewportSize({ width, height });
    const pruefen = async () => {
      for (const seite of [dj.seite, anna.seite]) {
        await expect(
          seite.getByRole("region", { name: "Karte" }),
        ).toBeInViewport({ ratio: 1 });
        await passtOhneScrollen(seite);
        await fussPasst(seite);
      }
      expect(await abgeschnitteneWoerter(anna)).toEqual([]);
    };
    await dj.demoStarten();
    await expect(anna.felder()).toHaveCount(25);
    await pruefen();
    await dj.seite.getByRole("button", { name: "Rad drehen" }).click();
    await expect(anna.seite.getByText("Das Rad dreht sich.")).toBeVisible();
    await pruefen();
    const loesung = dj.seite.getByRole("button", { name: "Lösung anzeigen" });
    await loesung.waitFor({ timeout: 15_000 });
    await pruefen();
    await loesung.click();
    await expect(anna.freieFelder()).toHaveCount(5);
    await pruefen();
  });
}

for (const [breite, hoch] of [
  [1440, 900],
  [390, 844],
]) {
  test(`Raum-Seite mit Playlists bei ${breite} px ohne seitliches Scrollen, lange Namen höchstens zweizeilig`, async ({
    browser,
  }) => {
    const kontext = await browser.newContext({
      viewport: { width: breite, height: hoch },
    });
    const seite = await kontext.newPage();
    await spotifyNachbauen(seite);
    const breiteDerSeite = () =>
      seite.evaluate(() => document.documentElement.scrollWidth);
    // Jeder Screen hat genau eine Hauptaktion (Plan 2026-12-22-redesign-aktionsspalte).
    const hauptKnoepfe = () => seite.locator(".haupt-knopf:visible").count();
    await seite.goto("/");
    await seite.getByRole("button", { name: "Raum eröffnen" }).click();
    const lang = seite.getByText(/^Indie Abend/);
    await lang.waitFor();
    expect(await breiteDerSeite()).toBeLessThanOrEqual(breite);
    expect(await hauptKnoepfe()).toBe(1);
    const zeilen = await lang.evaluate(
      // clientHeight ist auf ganze Pixel gerundet, deshalb auch hier runden.
      (e) =>
        Math.round(e.clientHeight / parseFloat(getComputedStyle(e).lineHeight)),
    );
    expect(zeilen).toBeLessThanOrEqual(2);
    await kontext.close();
  });
}

// Startseite (ADR 0019): MacBook, 16:9-Monitor und kleiner Laptop ohne Scrollen, am Handy nur nach unten.
for (const [width, height] of [
  [390, 844],
  [1280, 720],
  [1512, 830],
  [2560, 1300],
]) {
  test(`Startseite passt bei ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await page.getByRole("button", { name: "Demo ohne Spotify" }).waitFor();
    await page.evaluate(() => document.fonts.ready);
    const groesse = await page.evaluate(() => ({
      breite: document.documentElement.scrollWidth,
      hoehe: document.documentElement.scrollHeight,
      // Läge die Seite in .start, wäre ein Überstand abgeschnitten statt gescrollt.
      inhalt: Math.max(
        ...[...document.querySelectorAll(".einstieg > *")].map(
          (e) => e.getBoundingClientRect().bottom + window.scrollY,
        ),
      ),
    }));
    expect(groesse.breite).toBeLessThanOrEqual(width);
    expect(groesse.inhalt).toBeLessThanOrEqual(groesse.hoehe);
    if (width > 900) expect(groesse.hoehe).toBeLessThanOrEqual(height);
    expect(await page.locator(".haupt-knopf:visible").count()).toBe(1);
  });
}

// Raum-Seite der Demo: Die Hauptaktion steht ohne Scrollen da, auch am Handy, das Menü ist nicht überdeckt.
for (const [breite, hoch] of [
  [1440, 900],
  [1280, 720],
  [2560, 1300],
  [390, 844],
]) {
  test(`Raum-Seite bei ${breite} px: Spiel starten ohne Scrollen sichtbar, kein seitliches Scrollen`, async ({
    browser,
  }) => {
    const kontext = await browser.newContext({
      viewport: { width: breite, height: hoch },
    });
    const seite = await kontext.newPage();
    await raumEroeffnen(seite);
    const starten = seite.getByRole("button", { name: "Spiel starten" });
    await expect(starten).toBeInViewport();
    // Der Raum-Code liegt nicht unter der Playlist-Liste.
    const code = (await seite.getByText(/^[A-Z]{4}$/).boundingBox())!;
    const liste = (await seite
      .getByRole("group", { name: "Playlist" })
      .boundingBox())!;
    expect(
      code.y + code.height <= liste.y || code.x + code.width <= liste.x,
    ).toBe(true);
    if (breite > 900) {
      expect(
        await seite.evaluate(() => document.documentElement.scrollHeight),
      ).toBeLessThanOrEqual(hoch);
    }
    expect(
      await seite.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(breite);
    for (const ziel of [starten, seite.getByRole("button", { name: "Menü" })]) {
      await ziel.scrollIntoViewIfNeeded();
      // Liegt an der Mitte des Knopfs ein anderes Element obenauf, ist er überdeckt oder abgeschnitten.
      expect(
        await ziel.evaluate((e) => {
          const r = e.getBoundingClientRect();
          return e.contains(
            document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
          );
        }),
      ).toBe(true);
    }
    // Am Tisch genau ein Hauptknopf, auch auf der Raum-Seite.
    const hauptKnoepfe = () => seite.locator(".haupt-knopf:visible").count();
    expect(await hauptKnoepfe()).toBe(1);
    await starten.click();
    await seite.getByRole("button", { name: "Rad drehen" }).waitFor();
    expect(await hauptKnoepfe()).toBe(1);
    // Auch im Spiel nennt die Kopfzeile den Raum, Nachzügler finden den Code ohne Aufklappen.
    await expect(seite.locator("header")).toContainText(/Raum [A-Z]{4}/);
    await kontext.close();
  });
}
