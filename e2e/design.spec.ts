import { expect, test, type Page } from "@playwright/test";
import { alleSchliessen, raumEroeffnen, Spieler, Tisch } from "./hilfen/raum";

// Anforderungen aus dem Design (docs/plaene/2026-10-22-design-spielshow.md und 2026-10-22-design-ueberarbeitung.md),
// die sich messen lassen.
// Tisch und Spieler kommen von den Bots, damit alleSchliessen ihre Kontexte auch nach einem Fehlschlag schließt.

test.afterEach(alleSchliessen);

// Höhe des Inhalts: Ist sie größer als das Fenster, muss man scrollen.
function hoehe(seite: Page) {
  return seite.evaluate(() => document.documentElement.scrollHeight);
}

test("Grund, Text und Schrift der Spielshow", async ({ page }) => {
  await page.goto("/");
  const body = page.locator("body");
  await expect(body).toHaveCSS("background-color", "rgb(21, 24, 26)");
  await expect(body).toHaveCSS("color", "rgb(255, 255, 255)");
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

test("Felder am Handy zeigen ihr Wort ganz", async ({ browser }) => {
  const tisch = await Tisch.eroeffnen(browser);
  const anna = await Spieler.beitreten(browser, tisch.code, "Anna");
  await anna.seite.setViewportSize({ width: 360, height: 780 });
  await tisch.demoStarten();
  await expect(anna.felder()).toHaveCount(25);
  // Das Wort muss innerhalb des Polsters bleiben. scrollWidth genügt nicht: Zentrierter Text ragt nach beiden
  // Seiten hinaus, und nur der Teil rechts zählt.
  const zuBreit = await anna.felder().evaluateAll(
    (felder) =>
      felder.filter((feld) => {
        const text = document.createRange();
        // Nur das Wort, das erste Kind des Felds, ohne den Stempel.
        text.selectNodeContents(feld.firstChild!);
        const stil = getComputedStyle(feld);
        const innen =
          feld.clientWidth -
          parseFloat(stil.paddingLeft) -
          parseFloat(stil.paddingRight);
        return text.getBoundingClientRect().width > innen;
      }).length,
  );
  expect(zuBreit).toBe(0);
});

for (const [breite, hoch] of [
  [390, 844],
  [360, 780],
]) {
  test(`Handy ${breite}×${hoch} mit und ohne Notizen passt ohne Scrollen`, async ({
    browser,
  }) => {
    const tisch = await Tisch.eroeffnen(browser);
    const anna = await Spieler.beitreten(browser, tisch.code, "Anna");
    await anna.seite.setViewportSize({ width: breite, height: hoch });
    await tisch.demoStarten();
    await expect(anna.felder()).toHaveCount(25);
    await expect(
      anna.seite.getByRole("button", { name: "Notizen aus" }),
    ).toBeVisible();
    expect(await hoehe(anna.seite)).toBeLessThanOrEqual(hoch);
    // Ohne Notizen werden die Felder höher (2 : 3) und müssen trotzdem passen.
    await anna.seite.getByRole("button", { name: "Notizen aus" }).click();
    await expect(
      anna.seite.getByRole("button", { name: "Notizen an" }),
    ).toBeVisible();
    expect(await hoehe(anna.seite)).toBeLessThanOrEqual(hoch);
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
