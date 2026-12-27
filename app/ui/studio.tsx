import { RAD_FELDER } from "@/app/ui/rad-ansicht";
import type { KategorieId } from "@/lib/kategorien";

export type Licht = KategorieId | "neutral" | "bingo" | "start";

const LICHTER: readonly Licht[] = [...RAD_FELDER, "neutral", "bingo", "start"];

// Die Bühne hinter jeder Ansicht (ADR 0019). Alle Lichter liegen übereinander, sichtbar ist eins: So blendet der Browser
// beim Wechsel der Kategorie weich über.
export default function Studio({
  licht,
  children,
}: {
  licht: Licht;
  children: React.ReactNode;
}) {
  return (
    <div className="studio">
      <div className="licht" aria-hidden>
        {LICHTER.map((l) => (
          <div key={l} data-licht={l} data-an={l === licht || undefined} />
        ))}
        <div className="boden" />
      </div>
      {children}
    </div>
  );
}
