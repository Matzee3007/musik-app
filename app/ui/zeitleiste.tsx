import type { Runde } from "@/lib/spiel";

// Zeitleiste der gespielten Songs am Tisch (Plan 2026-12-22-redesign-aktionsspalte, Aufgabe 6). Bekommt nur
// aufgelöste Runden (gespieltMitAktueller), sonst verriete sie den laufenden Song.
export default function Zeitleiste({ runden }: { runden: Runde[] }) {
  return (
    <section aria-label="Gespielte Songs" className="grid gap-3">
      <h3 className="text-lg font-bold">Gespielte Songs</h3>
      {runden.length === 0 ? (
        <p className="text-gedaempft">Noch kein Song gespielt.</p>
      ) : (
        // Höhe begrenzt, damit der Tisch auch nach vielen Runden ohne Scrollen auf den Laptop passt.
        <ol className="max-h-56 overflow-y-auto pl-5">
          {runden.map((r) => (
            <li
              key={r.nummer}
              className="relative grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 pb-3 before:absolute before:top-2 before:-left-5 before:z-10 before:size-[9px] before:rounded-full before:bg-licht after:absolute after:inset-y-0 after:-left-[16px] after:border-l after:border-dashed after:border-rand/70"
            >
              <time
                dateTime={new Date(r.beginn).toISOString()}
                className="pt-0.5 font-mono text-[13px] text-gedaempft"
              >
                {new Date(r.beginn).toLocaleTimeString("de-DE", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </time>
              <div className="min-w-0">
                <p className="truncate font-bold">{r.song.titel}</p>
                <p className="truncate text-[15px] text-licht/75">
                  {r.song.interpret} · {r.song.jahr}
                </p>
                <p className="flex items-center gap-1.5 text-[13px] text-gedaempft">
                  <i
                    aria-hidden
                    className="inline-block size-2.5 rounded-[2px]"
                    style={{ backgroundColor: r.kategorie.farbe }}
                  />
                  {r.kategorie.name}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
