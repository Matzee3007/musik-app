import type { KategorieId } from "@/lib/kategorien";
import type { Runde } from "@/lib/spiel";

// Die Felder im Bild public/rad/felder.webp: Das erste steht ungedreht am Zeiger, die anderen folgen im Uhrzeigersinn.
// Reihenfolge und Farben legt das Blender-Skript fest (NAMEN in rad_modern.py, ADR 0019).
export const RAD_FELDER: readonly KategorieId[] = [
  "jahrPlusMinus3",
  "titel",
  "interpret",
  "jahrzehnt",
  "jahr",
];

// Drehwinkel im Uhrzeigersinn, bei dem das Feld der Kategorie am Zeiger steht.
// Fünf volle Umdrehungen je Runde, damit das Rad jede Runde vorwärts dreht.
export function radWinkel(nummer: number, id: KategorieId): number {
  return nummer * 1800 - (RAD_FELDER.indexOf(id) * 360) / RAD_FELDER.length;
}

// Abbremsen wie mit Reibung: kurz anschieben, dann gleichmäßig langsamer (aus dem Mock).
function weg(x: number): number {
  const anschub = 0.09;
  const reibung = 2.6;
  const s0 = (reibung * anschub) / (1 - anschub) / 2;
  if (x < anschub) return (s0 * (x / anschub) ** 2) / (1 + s0);
  const u = (x - anschub) / (1 - anschub);
  return (s0 + 1 - (1 - u) ** reibung) / (1 + s0);
}
const KURVE = `linear(${Array.from({ length: 61 }, (_, i) => weg(i / 60).toFixed(5)).join(",")})`;

// Safari kennt linear() erst ab 17.2. Ein unbekannter Wert hieße: keine Drehung, und der Browser meldet nie, dass das
// Rad steht. Gelesen wird das erst beim Drehen, also nur im Browser.
function kurve(): string {
  return typeof CSS !== "undefined" &&
    !CSS.supports("transition-timing-function", "linear(0, 1)")
    ? "cubic-bezier(0.15, 0.65, 0.25, 1)"
    : KURVE;
}

export default function RadAnsicht({
  runde,
  onStillstand,
  links = false,
}: {
  runde: Runde | null;
  onStillstand?: () => void;
  // Startseite: Das Rad steht am rechten Rand, der Zeiger links (am Handy unten).
  links?: boolean;
}) {
  return (
    <div
      role="img"
      aria-label="Rad"
      className="rad"
      onTransitionEnd={onStillstand}
    >
      <div className="boden3d" />
      <div className="fassung" />
      <div className="felder">
        <div
          className={links ? "scheibe links" : "scheibe"}
          style={{
            transform: `rotate(${runde ? radWinkel(runde.nummer, runde.kategorie.id) : 0}deg)`,
            transition: runde ? `transform 4.4s ${kurve()}` : "none",
          }}
        />
      </div>
      <div className="lichtrad" />
      <div className="nabe3d" />
      <div className={links ? "zeiger links" : "zeiger"} />
    </div>
  );
}
