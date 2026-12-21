// Einheitlicher Knopf: "haupt" für den nächsten Schritt im Spiel, "neben" für alles andere.
// Eckig mit 4 px Radius und mindestens 48 px hoch (docs/adr/0014-gestaltung-plattenseite.md).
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
      ? "border-akzent bg-akzent text-grund hover:enabled:border-licht hover:enabled:bg-licht"
      : "border-rand text-licht hover:enabled:bg-ebene";
  return (
    <button
      className={`${farbe} inline-flex min-h-12 items-center justify-center gap-2 rounded-[4px] border px-6 font-semibold transition-colors outline-akzent focus-visible:outline-2 focus-visible:outline-offset-2 active:enabled:translate-y-px disabled:opacity-40`}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
