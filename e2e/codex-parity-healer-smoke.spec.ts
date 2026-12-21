import { expect, test } from "@playwright/test";

test("healer smoke: erkennt die Hauptüberschrift", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Musik-Bingo aus deinen Playlists",
    }),
  ).toBeVisible();
});
