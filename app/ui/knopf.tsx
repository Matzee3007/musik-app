// Knopf für Nebenaktionen im Inhalt (Speichern, Richtig/Falsch, Ton). Nie gefüllt: Gefüllt weiß ist nur der
// HauptKnopf der Spalte (docs/adr/0015-gestaltung-aktionsspalte.md). "haupt" hebt sich mit hellem Rahmen ab.
export default function Knopf({
  onClick,
  children,
  art = "haupt",
  disabled,
}: {
  onClick: () => void;
  children: React.ReactNode;
  art?: "haupt" | "neben";
  disabled?: boolean;
}) {
  const farbe =
    art === "haupt"
      ? "border-2 border-licht text-licht hover:enabled:bg-ebene"
      : "border-rand text-licht hover:enabled:bg-ebene";
  return (
    <button
      className={`${farbe} inline-flex min-h-12 items-center justify-center gap-2 rounded-[4px] border px-6 font-semibold transition-colors outline-fokus focus-visible:outline-3 focus-visible:outline-offset-2 active:enabled:translate-y-px disabled:opacity-40`}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
