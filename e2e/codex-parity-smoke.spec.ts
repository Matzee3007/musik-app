import { expect, test } from "@playwright/test";

test.describe("Startseite ohne Anmeldung", () => {
  test("zeigt die Startseite passend zur Supabase-Konfiguration", async ({
    page,
  }) => {
    // 1. Öffne die Startseite in einem frischen Browserkontext.
    await page.goto("/");

    // 2. Prüfe Seitentitel und Hauptüberschrift.
    await expect(page).toHaveTitle("Musik-Bingo");
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Musik-Bingo aus deinen Playlists",
      }),
    ).toBeVisible();

    // 3. Prüfe, dass Anmelden und Demo sichtbar sind.
    for (const name of ["Mit Spotify anmelden", "Demo starten"]) {
      const aktion = page.getByRole("button", { name });
      await expect(aktion).toBeVisible();
    }

    // 4. Prüfe den passenden Zustand ohne oder mit Supabase-Konfiguration.
    const ohneSupabase = page.getByText(
      "Supabase ist hier nicht eingerichtet, gespielt wird ohne Raum.",
    );
    if (await ohneSupabase.isVisible()) {
      await expect(
        page.getByRole("button", { name: "Beitreten" }),
      ).toBeDisabled();
    } else {
      const raumCode = page.getByRole("textbox", { name: "Raum-Code" });
      await expect(raumCode).toBeVisible();
      await expect(raumCode).toHaveValue("");
      await expect(
        page.getByRole("button", { name: "Beitreten" }),
      ).toBeDisabled();
    }
  });
});
