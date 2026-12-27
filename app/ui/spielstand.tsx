import { fehlendeFelder, LINIEN } from "@/lib/bingo";
import type { Karte } from "@/lib/karte";
import type { SpielerStand } from "@/lib/raum/stand";

export type SpielerZeile = {
  name: string;
  // Fehlt, solange das Handy im laufenden Spiel noch nichts gemeldet hat.
  stand?: SpielerStand;
  // false: Das Handy ist gerade weg.
  verbunden?: boolean;
  // Nur online: In der Notizfläche steht schon etwas.
  notiert?: boolean;
};

const zahl = (s: SpielerZeile) => s.stand?.abgehakt ?? 0;

// Meiste Felder zuerst, bei Gleichstand nach Namen.
export function nachFeldern(
  spieler: readonly SpielerZeile[],
): readonly SpielerZeile[] {
  return spieler.toSorted(
    (a, b) => zahl(b) - zahl(a) || a.name.localeCompare(b.name, "de"),
  );
}

// Die Karte in klein. Fehlt nur noch ein Feld, ist es umrandet.
function MiniKarte({ karte }: { karte: Karte }) {
  const linie =
    fehlendeFelder(karte) === 1
      ? LINIEN.find((l) => l.filter((i) => !karte[i].abgehakt).length === 1)
      : undefined;
  const fehlt = linie?.find((i) => !karte[i].abgehakt);
  return (
    <svg className="mini" viewBox="0 0 98 98" aria-hidden>
      {karte.map((feld, i) => {
        const x = (i % 5) * 20;
        const y = Math.floor(i / 5) * 20;
        return i === fehlt ? (
          <rect
            key={i}
            className="fehlt"
            x={x + 1.2}
            y={y + 1.2}
            width="15.6"
            height="15.6"
            rx="1"
          />
        ) : (
          <rect
            key={i}
            className={feld.abgehakt ? "voll" : "leer"}
            x={x}
            y={y}
            width="18"
            height="18"
            rx="1.5"
          />
        );
      })}
    </svg>
  );
}

function Stift({ name }: { name: string }) {
  return (
    <svg
      className="stift"
      role="img"
      aria-label={`${name} hat notiert`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinejoin="round"
    >
      <path d="M4 20l1-5L16 4l4 4L9 19z" />
    </svg>
  );
}

// Wer wie viele Felder hat. zeile: kompakt über der eigenen Karte (online), sonst die ganze rechte Spalte.
export default function Spielstand({
  spieler,
  zeile = false,
  ich,
}: {
  spieler: readonly SpielerZeile[];
  zeile?: boolean;
  // Dieser Spieler heißt „Du“.
  ich?: string;
}) {
  const sortiert = nachFeldern(spieler);
  const fehlen = (s: SpielerZeile) =>
    s.stand?.karte && fehlendeFelder(s.stand.karte);

  if (zeile) {
    return (
      <ul className="reihe" aria-label="Spielstand">
        {sortiert.map((s) => (
          <li
            key={s.name}
            className={fehlen(s) === 1 ? "knapp" : undefined}
            aria-disabled={s.verbunden === false || undefined}
          >
            {s.name === ich ? "Du" : s.name}
            {s.stand && (
              <>
                {" "}
                <b>{s.stand.abgehakt}</b>
              </>
            )}
            {s.stand?.bingo ? ", Bingo" : fehlen(s) === 1 && ", noch 1 Feld"}
            {s.notiert && <Stift name={s.name} />}
          </li>
        ))}
      </ul>
    );
  }
  return (
    <aside
      className={sortiert.length > 5 ? "stand acht" : "stand"}
      aria-label="Spielstand"
    >
      <h2>Spielstand</h2>
      <p>
        {sortiert.length > 0 ? "Abgehakte Felder" : "Noch spielt niemand mit."}
      </p>
      <ol>
        {sortiert.map((s) => (
          <li
            key={s.name}
            className={fehlen(s) === 1 ? "knapp" : undefined}
            aria-disabled={s.verbunden === false || undefined}
          >
            {s.stand?.karte ? <MiniKarte karte={s.stand.karte} /> : <span />}
            <div>
              <b>{s.name}</b>
              {fehlen(s) === 1 && <small>Noch ein Feld</small>}
            </div>
            <span className="d">{s.stand?.abgehakt}</span>
          </li>
        ))}
      </ol>
    </aside>
  );
}

// Die drei Nächsten hinter dem Bingo.
export function Dahinter({
  spieler,
  gewinner,
  ich,
}: {
  spieler: readonly SpielerZeile[];
  gewinner: readonly string[];
  ich?: string;
}) {
  const teile = nachFeldern(spieler)
    .filter((s) => s.stand && !gewinner.includes(s.name))
    .slice(0, 3)
    .map((s) => `${s.name === ich ? "du" : s.name} mit ${s.stand!.abgehakt}`);
  if (teile.length === 0) return null;
  return (
    <p className="gleich">
      Dahinter:{" "}
      {new Intl.ListFormat("de", { type: "conjunction" }).format(teile)}{" "}
      {teile.length === 1 && teile[0].endsWith(" 1") ? "Feld" : "Feldern"}
    </p>
  );
}
