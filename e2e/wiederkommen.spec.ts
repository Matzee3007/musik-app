import { expect, test } from "@playwright/test";
import { raumEroeffnen } from "./hilfen/raum";

// Ein Handy verliert das Netz (wie bei gesperrtem Bildschirm) und kommt zurück, ohne neu zu laden.
test("ein Handy, das zurückkommt, wird am Tisch wieder normal", async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const tisch = await (await browser.newContext()).newPage();
  const code = await raumEroeffnen(tisch);

  const handyKontext = await browser.newContext();
  const handy = await handyKontext.newPage();
  await handy.goto(`/raum/${code}`);
  await handy.getByLabel("Dein Name").fill("Anna");
  await handy.getByRole("button", { name: "Beitreten" }).click();
  // In der Lobby trägt die Zeile der Spielerliste den Zustand.
  const anna = tisch.getByRole("listitem").filter({ hasText: "Anna" });
  await expect(anna).not.toHaveAttribute("aria-disabled");

  await handyKontext.setOffline(true);
  await expect(anna).toHaveAttribute("aria-disabled", "true", {
    timeout: 90_000,
  });

  await handyKontext.setOffline(false);
  await expect(anna).not.toHaveAttribute("aria-disabled", { timeout: 60_000 });
});
