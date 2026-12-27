// Rechte Spalte, die der DJ über das Menü öffnet, statt Spielstand oder eigener Karte.
export default function SpalteOffen({
  titel,
  onSchliessen,
  children,
}: {
  titel: string;
  onSchliessen: () => void;
  children: React.ReactNode;
}) {
  return (
    <aside className="stand auf" aria-label={titel}>
      <header>
        <h2>{titel}</h2>
        <button type="button" className="klein" onClick={onSchliessen}>
          Schließen
        </button>
      </header>
      {children}
    </aside>
  );
}
