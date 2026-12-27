import { expect, test } from "vitest";
import { song } from "../../hilfen/katalog-song";
import { listeAus } from "@/lib/themenliste/liste";

test("höchstens fünf Songs je Interpret, auch bei gemeinsamen Songs", () => {
  const solo = Array.from({ length: 5 }, (_, i) =>
    song({ id: `q${i}`, interpreten: ["Queen"] }),
  );
  const duett = song({ id: "d", interpreten: ["Queen", "David Bowie"] });
  expect(listeAus([...solo, duett])).toEqual(solo);
});

test("höchstens 100 Songs, die ersten Treffer zuerst", () => {
  const viele = Array.from({ length: 120 }, (_, i) =>
    song({ id: `${i}`, interpreten: [`I${i}`] }),
  );
  expect(listeAus(viele)).toEqual(viele.slice(0, 100));
});

test("sucht der DJ einen Interpreten, gilt die Grenze von fünf Songs nicht", () => {
  const viele = Array.from({ length: 120 }, (_, i) =>
    song({ id: `${i}`, interpreten: ["Drake"] }),
  );
  expect(listeAus(viele, { interpreten: ["Drake"] })).toHaveLength(100);
});
