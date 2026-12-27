import FeldName, { kategorieVon } from "@/app/ui/feld-name";
import Haken from "@/app/ui/haken";
import { bingoLinie } from "@/lib/bingo";
import type { Karte } from "@/lib/karte";

// Die eigene Karte zum Abhaken. Nur Felder, die gerade gehen, leuchten in ihrer Farbe, bei Bingo die volle Reihe.
export default function Spielkarte({
  karte,
  frei,
  zuletzt = null,
  onFeldKlick,
}: {
  karte: Karte;
  frei: (index: number) => boolean;
  // Das Feld dieser Runde, sein Haken ist farbig.
  zuletzt?: number | null;
  onFeldKlick: (index: number) => void;
}) {
  const reihe = bingoLinie(karte);
  return (
    <section className="karte" aria-label="Karte">
      {karte.map((feld, index) => {
        const { name, farbe } = kategorieVon(feld.kategorie);
        const jetzt = !feld.abgehakt && frei(index);
        const bingo = reihe?.includes(index);
        return (
          <button
            key={index}
            type="button"
            aria-label={`Feld ${name}`}
            aria-pressed={feld.abgehakt}
            aria-disabled={(!feld.abgehakt && !jetzt) || undefined}
            data-bingo={bingo || undefined}
            onClick={() => onFeldKlick(index)}
            style={{ "--k": farbe } as React.CSSProperties}
            className={`zelle ${bingo ? "treffer" : feld.abgehakt ? "zu" : ""} ${jetzt ? "frei" : ""} ${index === zuletzt && !bingo ? "neu anim" : ""}`}
          >
            {feld.abgehakt && <Haken />}
            <FeldName id={feld.kategorie} />
          </button>
        );
      })}
    </section>
  );
}
