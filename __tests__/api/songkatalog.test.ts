import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { GET } from "@/app/api/songkatalog/route";

// Außerhalb einer echten Anfrage wirft connection().
vi.mock("next/server", () => ({ connection: async () => {} }));

let ordner: string;
beforeEach(async () => {
  ordner = await mkdtemp(join(tmpdir(), "songkatalog-"));
  vi.spyOn(process, "cwd").mockReturnValue(ordner);
});
afterEach(() => {
  vi.restoreAllMocks();
});

test("liefert den Songkatalog von diesem Rechner", async () => {
  await mkdir(join(ordner, "daten"));
  await writeFile(join(ordner, "daten/songkatalog.json"), '[{"id":"Q1"}]');
  const antwort = await GET();
  expect(antwort.status).toBe(200);
  expect(antwort.headers.get("Content-Type")).toBe("application/json");
  expect(await antwort.json()).toEqual([{ id: "Q1" }]);
});

test("ohne Songkatalog, z. B. auf Vercel, gibt es 404", async () => {
  expect((await GET()).status).toBe(404);
});
