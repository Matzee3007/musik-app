import type { Karte } from "@/lib/karte";
import { KATEGORIEN } from "@/lib/kategorien";

export default function KarteAnsicht({
  karte,
  onFeldKlick,
  ausgegraut,
  hervorgehoben,
  felder,
}: {
  karte: Karte;
  onFeldKlick: (index: number) => void;
  // Am Handy: Felder, die gerade nicht abgehakt werden dürfen. Der Klick kommt trotzdem an.
  ausgegraut?: (index: number) => boolean;
  // Am Handy: die Reihe mit Bingo.
  hervorgehoben?: number[];
  // Am Handy hochkant, ohne Notizen noch höher. Ohne Angabe (Laptop) quadratisch.
  felder?: "hoch" | "hoeher";
}) {
  const form =
    felder === "hoeher"
      ? "aspect-[2/3]"
      : felder === "hoch"
        ? "aspect-[3/4]"
        : "aspect-square";
  return (
    <section aria-label="Karte" className="grid grid-cols-5 gap-1.5">
      {karte.map((feld, index) => {
        const kategorie = KATEGORIEN.find((k) => k.id === feld.kategorie)!;
        const bingo = hervorgehoben?.includes(index);
        const grau = ausgegraut?.(index) ?? false;
        // Antippbar: frei und nicht grau. Nur diese Felder sind farbig (Plan 2026-12-22-redesign-aktionsspalte).
        const jetzt = !feld.abgehakt && !grau;
        return (
          <button
            key={index}
            aria-label={`Feld ${kategorie.name}`}
            aria-pressed={feld.abgehakt}
            aria-disabled={grau || undefined}
            data-bingo={bingo || undefined}
            data-jetzt={jetzt || undefined}
            onClick={() => onFeldKlick(index)}
            style={
              jetzt
                ? { backgroundColor: kategorie.farbe }
                : { color: feld.abgehakt ? undefined : kategorie.farbe }
            }
            className={`relative flex ${form} items-center justify-center overflow-hidden rounded-lg p-1 text-center text-[13px] leading-tight font-bold hyphens-auto outline-fokus focus-visible:outline-3 focus-visible:outline-offset-2 data-bingo:ring-4 data-bingo:ring-akzent data-bingo:ring-offset-2 data-bingo:ring-offset-grund sm:text-sm ${
              jetzt
                ? "border-[3px] border-licht text-grund"
                : feld.abgehakt
                  ? "border border-linie bg-ebene text-licht/70 line-through"
                  : "border border-linie bg-flaeche"
            }`}
          >
            {/* Das Wort zuerst: Der Browser-Test misst das erste Kind. */}
            <span className="relative z-10">{kategorie.name}</span>
            {feld.abgehakt && (
              <span
                data-haken
                aria-hidden
                className="absolute top-0.5 right-1.5 text-[15px] font-bold text-licht no-underline"
              >
                ✓
              </span>
            )}
          </button>
        );
      })}
    </section>
  );
}
