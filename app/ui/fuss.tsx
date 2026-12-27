// Inhalt der Fußleiste: links der Stand, rechts die eine Hauptaktion (ADR 0019).
export default function Fuss({
  links,
  aktion,
}: {
  links?: React.ReactNode;
  aktion: React.ReactNode;
}) {
  return (
    <>
      <div className="links">{links}</div>
      <div className="aktion">{aktion}</div>
    </>
  );
}

export function HauptAktion({
  disabled,
  onClick,
  children,
}: {
  disabled?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      className="haupt haupt-knopf"
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
