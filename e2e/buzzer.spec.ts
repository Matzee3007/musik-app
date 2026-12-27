import { expect, test } from "@playwright/test";
import { alleSchliessen, Spieler, Tisch } from "./hilfen/raum";

// Künstliches Mikrofon von Chrome (piept), ohne Frage nach der Erlaubnis.
test.use({
  launchOptions: {
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  },
});

test.afterEach(alleSchliessen);

// Buzzer-Modus (ADR 0011) mit echtem Weg des Tons vom Spieler zum DJ. Das Sprachmodell (150 MB) lädt hier nicht:
// Dann entscheidet die Gruppe, der Test hängt nicht an der Erkennung.
test("Buzzer online: falsche Antwort verrät nichts, der Nächste gewinnt und hakt allein ab", async ({
  browser,
}) => {
  const dj = await Tisch.eroeffnen(browser, "Matthias", "Buzzer-Modus");
  await dj.seite.route(/huggingface\.co/, (route) => route.abort());
  await dj.demoStarten();
  const anna = await Spieler.beitreten(browser, dj.code, "Anna");
  const ben = await Spieler.beitreten(browser, dj.code, "Ben");
  await expect(ben.felder()).toHaveCount(25);

  // Buzzern, warten, bis beim DJ wirklich Ton ankommt, Antwort beenden.
  async function antworten(spieler: Spieler) {
    await spieler.seite
      .getByRole("button", { name: /^BUZZERN/ })
      .click({ timeout: 15_000 });
    await expect(
      dj.seite.getByRole("heading", { name: spieler.name, exact: true }),
    ).toBeVisible();
    await expect
      .poll(() =>
        dj.seite.getByLabel("Antwort des Spielers").evaluate((audio) => {
          const strom = (audio as HTMLAudioElement)
            .srcObject as MediaStream | null;
          return strom?.getAudioTracks()[0]?.muted;
        }),
      )
      .toBe(false);
    await spieler.seite
      .getByRole("button", { name: "Antwort beenden" })
      .click();
    await expect(
      dj.seite.getByText(/^Die KI konnte die Antwort nicht prüfen/),
    ).toBeVisible();
  }

  await dj.seite.getByRole("button", { name: "Rad drehen" }).click();
  await antworten(anna);
  await dj.seite.getByRole("button", { name: "Falsch", exact: true }).click();

  await antworten(ben);
  // Bis hierher hat kein Spieler den Song bekommen.
  expect(anna.mitlesen()).not.toContain('"song"');
  expect(ben.mitlesen()).not.toContain('"song"');
  await dj.seite.getByRole("button", { name: "Richtig", exact: true }).click();

  await expect(
    anna.seite.getByText("Ben lag richtig und hakt ein Feld ab."),
  ).toBeVisible();
  expect(anna.mitlesen()).toContain('"song"');
  await expect(anna.freieFelder()).toHaveCount(0);
  await expect(ben.freieFelder().first()).toBeVisible();
  await ben.freieFelder().first().click();
  await dj.zeigt("Ben", 1);

  expect(dj.fehler).toEqual([]);
  expect(anna.fehler).toEqual([]);
  expect(ben.fehler).toEqual([]);
});
