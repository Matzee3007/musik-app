import Studio, { type Licht } from "@/app/ui/studio";

// Rahmen aller Ansichten am Handy (ADR 0019): oben Name und Raum, darunter das farbige Feld und die Karte.
export default function Handy({
  name = "Musik-Bingo",
  code,
  licht = "neutral",
  farbe,
  grosseKarte = false,
  children,
}: {
  name?: string;
  code?: string | null;
  licht?: Licht;
  // Farbe der Kategorie, die gerade dran ist.
  farbe?: string;
  // Ohne Notizen ist in den Feldern Platz für größere Schrift.
  grosseKarte?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Studio licht={licht}>
      <main
        className={grosseKarte ? "handy ohne-n" : "handy"}
        style={farbe ? ({ "--k": farbe } as React.CSSProperties) : undefined}
      >
        <header className="hkopf">
          <span>{name}</span>
          {code && <span>Raum {code}</span>}
        </header>
        {children}
      </main>
    </Studio>
  );
}

// Das Feld oben: was dran ist und was man jetzt tut. aus: keine Kategorie, die Tafel ist dunkel.
export function HandyFeld({
  titel,
  name = titel,
  art,
  children,
}: {
  titel: string;
  // Was vorgelesen wird, wenn der Titel allein nicht reicht.
  name?: string;
  art?: "aus" | "sieg";
  children: React.ReactNode;
}) {
  return (
    <section
      className={`hfeld ${art ?? ""} ${titel.length > 12 ? "klein-h" : ""}`}
    >
      <h1 className="d" aria-label={name === titel ? undefined : name}>
        {titel}
      </h1>
      <p aria-live="polite">{children}</p>
    </section>
  );
}
