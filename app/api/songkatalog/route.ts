import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { connection } from "next/server";

// GET /api/songkatalog → der Songkatalog dieses Rechners (npm run songkatalog), frei nutzbare Daten aus Wikidata.
// Auf Vercel gibt es die Datei nicht, dort bleibt es bei 404 und die App bietet keine Themenlisten an (ADR 0017).
export async function GET(): Promise<Response> {
  // Erst bei der Anfrage lesen, sonst könnte schon der Build die Antwort festhalten.
  await connection();
  try {
    const katalog = await readFile(
      join(process.cwd(), "daten", "songkatalog.json"),
    );
    return new Response(new Uint8Array(katalog), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (fehler) {
    if ((fehler as NodeJS.ErrnoException).code !== "ENOENT") throw fehler;
    return Response.json({ fehler: "kein Songkatalog" }, { status: 404 });
  }
}
