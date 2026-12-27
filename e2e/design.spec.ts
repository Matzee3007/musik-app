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

test("Tisch passt im Spiel ohne Scrollen auf den Laptop", async ({
  browser,
}) => {
  const tisch = await Tisch.eroeffnen(browser);
  const seite = tisch.seite;
  await seite.setViewportSize({ width: 1280, height: 800 });
  await Spieler.beitreten(browser, tisch.code, "Anna");
  await tisch.demoStarten();
  await seite.getByRole("button", { name: "Rad drehen" }).click();
  // Das Rad dreht 4 Sekunden, erst dann erscheint der Knopf.
  const loesung = seite.getByRole("button", { name: "Lösung anzeigen" });
  await loesung.waitFor({ timeout: 15_000 });
  expect(await hoehe(seite)).toBeLessThanOrEqual(800);
  // Das Rad ist der Blickfang: groß, aber ohne seitliches Scrollen. Gemessen am Behälter, denn das Rad selbst ist
  // gedreht und sein Rahmen damit größer als die Scheibe.
  const rad = await seite
    .getByRole("img", { name: "Rad" })
    .locator("..")
    .boundingBox();
  // Mit der Aktionsspalte etwa 400 px wie im Mock (Entscheidung vom 2026-12-22, Plan Aufgabe 6).
  expect(rad!.width).toBeGreaterThanOrEqual(380);
  expect(
    await seite.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(1280);
  await loesung.click();
  await seite.getByRole("button", { name: "Nächste Runde" }).waitFor();
  expect(await hoehe(seite)).toBeLessThanOrEqual(800);
});

test("Abschnitt zur Runde bleibt in jedem Zustand gleich groß", async ({
  browser,
}) => {
  const tisch = await Tisch.eroeffnen(browser);
  const seite = tisch.seite;
  await seite.setViewportSize({ width: 1280, height: 800 });
  await Spieler.beitreten(browser, tisch.code, "Anna");
  await tisch.demoStarten();
  const runde = seite.getByRole("region", { name: "Runde" });
  const groesse = async () => {
    const box = (await runde.boundingBox())!;
    return `${Math.round(box.width)}×${Math.round(box.height)}`;
  };
  const groessen = [await groesse()];
  await seite.getByRole("button", { name: "Rad drehen" }).click();
  groessen.push(await groesse());
  const loesung = seite.getByRole("button", { name: "Lösung anzeigen" });
  await loesung.waitFor({ timeout: 15_000 });
  groessen.push(await groesse());
  await loesung.click();
  await seite.getByRole("button", { name: "Nächste Runde" }).waitFor();
  groessen.push(await groesse());
  expect(new Set(groessen).size).toBe(1);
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
    await expect(seite.locator("header")).toContainText(
      /Raum [A-Z]{4} · Klassisch · Am Tisch/,
    );
    await kontext.close();
  });
}
