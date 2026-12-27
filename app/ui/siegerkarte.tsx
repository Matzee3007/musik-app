import FeldName, { kategorieVon } from "@/app/ui/feld-name";
import Haken from "@/app/ui/haken";
import { bingoLinie } from "@/lib/bingo";
import type { Karte } from "@/lib/karte";

function Zelle({
  feld,
  treffer,
}: {
  feld: Karte[number];
  // Platz in der vollen Reihe, danach leuchten die Felder nacheinander auf. -1: nicht in der Reihe.
  treffer: number;
}) {
  return (
    <div
      className={`zelle ${treffer >= 0 ? "treffer" : feld.abgehakt ? "zu" : ""}`}
      style={
        {
          "--k": kategorieVon(feld.kategorie).farbe,
          "--i": treffer,
        } as React.CSSProperties
      }
    >
      {feld.abgehakt && <Haken />}
      <FeldName id={feld.kategorie} />
    </div>
  );
}

// Karte eines Gewinners mit hervorgehobener Reihe.
export default function Siegerkarte({
  name,
  karte,
}: {
  name: string;
  karte: Karte;
}) {
  const reihe = bingoLinie(karte) ?? [];
  return (
    <div className="siegkarte anim" role="img" aria-label={`Karte von ${name}`}>
      {karte.map((feld, i) => (
        <Zelle key={i} feld={feld} treffer={reihe.indexOf(i)} />
      ))}
    </div>
  );
}

// Online liegt rechts die eigene Karte, deshalb hier nur die volle Reihe.
export function VolleReihe({ name, karte }: { name: string; karte: Karte }) {
  const reihe = bingoLinie(karte) ?? [];
  return (
    <div
      className="fuenf"
      role="img"
      aria-label={`Die volle Reihe von ${name}`}
    >
      {reihe.map((index, i) => (
        <Zelle key={index} feld={karte[index]} treffer={i} />
      ))}
    </div>
  );
}
