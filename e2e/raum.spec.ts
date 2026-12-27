import { expect, test } from "@playwright/test";
import { raumEroeffnen, raumSchliessen } from "./hilfen/raum";

// Tisch und zwei Handys als getrennte Browser-Kontexte, verbunden über das echte Supabase.
test("Spieler treten bei, laden neu und erfahren, dass der Raum geschlossen ist", async ({
  browser,
}) => {
  const tisch = await (await browser.newContext()).newPage();
  const code = await raumEroeffnen(tisch);

  const handy1 = await (await browser.newContext()).newPage();
  await handy1.goto(`/raum/${code}`);
  await handy1.getByLabel("Dein Name").fill("Anna");
  await handy1.getByRole("button", { name: "Beitreten" }).click();
  await expect(
    handy1.getByText(new RegExp(`^Du bist im Raum ${code} als Anna`)),
  ).toBeVisible();
  await expect(tisch.getByText("Anna", { exact: true })).toBeVisible();

  const handy2 = await (await browser.newContext()).newPage();
  await handy2.goto(`/raum/${code}`);
  await handy2.getByLabel("Dein Name").fill("anna");
  await handy2.getByRole("button", { name: "Beitreten" }).click();
  await expect(handy2.getByText("Name schon vergeben")).toBeVisible();

  await handy1.reload();
  await expect(
    handy1.getByText(new RegExp(`^Du bist im Raum ${code} als Anna`)),
  ).toBeVisible();
  await expect(handy1.getByLabel("Dein Name")).toHaveCount(0);

  await raumSchliessen(tisch);
  await expect(
    handy1.getByRole("heading", { name: "Raum geschlossen" }),
  ).toBeVisible();
});

// Raum-Seite (ADR 0019): Wer beitritt, steht groß neben dem Code.
test("Anna tritt bei: Die Raum-Seite zeigt sie, ihr Handy wartet auf das Spiel", async ({
  browser,
}) => {
  const tisch = await (await browser.newContext()).newPage();
  const code = await raumEroeffnen(tisch);
  const spieler = tisch.getByRole("list").filter({ hasText: "Anna" });

  const handy = await (await browser.newContext()).newPage();
  await handy.goto(`/raum/${code}`);
  await handy.getByLabel("Dein Name").fill("Anna");
  await handy.getByRole("button", { name: "Beitreten" }).click();

  await expect(spieler.getByRole("listitem")).toHaveText("Anna");
  await expect(
    tisch.getByRole("heading", { name: "Einer ist da" }),
  ).toBeVisible();
  await expect(
    handy.getByRole("heading", { name: "Warte auf das Spiel" }),
  ).toBeVisible();
  await expect(
    tisch.getByRole("button", { name: "Spiel starten" }),
  ).toBeInViewport();
});

// Prüf-Schwerpunkt 1 des Plans: Lädt der DJ auf der Raum-Seite neu, bleibt der Raum mit Code und Modus, Anna bleibt drin.
test("DJ lädt auf der Raum-Seite neu: gleicher Code und Modus, Anna bleibt im Raum", async ({
  browser,
}) => {
  const tisch = await (await browser.newContext()).newPage();
  const code = await raumEroeffnen(tisch);
  const handy = await (await browser.newContext()).newPage();
  await handy.goto(`/raum/${code}`);
  await handy.getByLabel("Dein Name").fill("Anna");
  await handy.getByRole("button", { name: "Beitreten" }).click();
  await expect(
    tisch.getByRole("heading", { name: "Einer ist da" }),
  ).toBeVisible();

  await tisch.reload();
  await expect(tisch.getByText(code, { exact: true })).toBeVisible();
  await expect(tisch.getByText("Lokal, klassisches Bingo")).toBeVisible();
  await expect(
    tisch.getByRole("heading", { name: "Einer ist da" }),
  ).toBeVisible({
    timeout: 30_000,
  });
  await expect(
    handy.getByText(new RegExp(`^Du bist im Raum ${code} als Anna`)),
  ).toBeVisible();
  await expect(
    handy.getByRole("heading", { name: "Raum geschlossen" }),
  ).toHaveCount(0);
});
