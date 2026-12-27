// Fehler und Hinweise: heller Streifen mit Warndreieck (mock-ergaenzung.html).
export default function Meldung({ children }: { children: React.ReactNode }) {
  return (
    <p className="meldung" role="alert">
      <Warndreieck />
      <span>{children}</span>
    </p>
  );
}

export function Warndreieck() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M12 3.5 22 20.5H2zM12 10v4.5M12 17.6v.1" />
    </svg>
  );
}
