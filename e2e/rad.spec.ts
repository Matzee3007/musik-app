import { expect, test } from "@playwright/test";
import { alleSchliessen, Tisch } from "./hilfen/raum";

// Das Bild der Felder ist quadratisch. Seine Ecken ragten beim Drehen aus der Seite, eine Scrollleiste blinkte und alles
// wackelte (ADR 0019). Playwright versteckt Scrollleisten sonst.
test.use({ launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] } });

test.afterEach(alleSchliessen);

for (const [width, height] of [
  [1512, 830],
  [2560, 1300],
]) {
  test(`Rad verrückt beim Drehen nichts (${width}×${height})`, async ({
    browser,
  }) => {
    const tisch = await Tisch.eroeffnen(browser);
    await tisch.seite.setViewportSize({ width, height });
    await tisch.demoStarten();
    await tisch.seite.getByRole("button", { name: "Rad drehen" }).click();
    // Je Bild: Größe der Seite und Lage des Rads.
    const lagen = await tisch.seite.evaluate(async () => {
      const rad = document.querySelector('[aria-label="Rad"]')!;
      const gesehen = new Set<string>();
      const ende = performance.now() + 4000;
      while (performance.now() < ende) {
        await new Promise(requestAnimationFrame);
        const { scrollHeight, scrollWidth } = document.documentElement;
        const { x, y } = rad.getBoundingClientRect();
        gesehen.add(
          [scrollHeight, scrollWidth, Math.round(x), Math.round(y)].join(" "),
        );
      }
      return [...gesehen];
    });
    expect(lagen).toHaveLength(1);
  });
}
