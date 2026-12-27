import type { Runde } from "@/lib/spiel";

// Gespielte Songs, neueste zuerst. Bekommt nur aufgelöste Runden (gespieltMitAktueller), sonst verriete sie den
// laufenden Song.
export default function Zeitleiste({ runden }: { runden: readonly Runde[] }) {
  if (runden.length === 0) return <p>Noch kein Song gespielt.</p>;
  return (
    // Mit tabIndex lässt sich die Liste auch mit der Tastatur scrollen.
    <ol tabIndex={0} aria-label="Gespielte Songs, neueste zuerst">
      {runden.map((r) => (
        <li key={r.nummer}>
          <time dateTime={new Date(r.beginn).toISOString()}>
            {new Date(r.beginn).toLocaleTimeString("de-DE", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </time>
          <div>
            <b>{r.song.titel}</b>
            <small>
              {r.song.interpret}, {r.song.jahr}
            </small>
            <span className="kate">
              <i aria-hidden style={{ background: r.kategorie.farbe }} />
              {r.kategorie.name}
            </span>
          </div>
        </li>
      ))}
    </ol>
  );
}
