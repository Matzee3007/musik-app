// Fortschrittslinie von der Anmeldung bis zur Playlist (mock-final.html, aus Variante V3). Erledigte Schritte tragen
// einen Haken und für Screenreader „erledigt“, der aktuelle eine dicke Linie in Seladon und aria-current.
const SCHRITTE = ["Spotify", "Modus", "Ort", "Lobby", "Playlist"];

export default function Fortschritt({
  schritt,
}: {
  schritt: 1 | 2 | 3 | 4 | 5;
}) {
  return (
    <ol
      aria-label="Fortschritt"
      className="grid w-full grid-cols-5 gap-1 text-left"
    >
      {SCHRITTE.map((name, i) => {
        const nummer = i + 1;
        const erledigt = nummer < schritt;
        const aktuell = nummer === schritt;
        return (
          <li
            key={name}
            aria-current={aktuell ? "step" : undefined}
            className={`flex min-w-0 flex-col gap-1 text-[13.33px] leading-tight ${
              aktuell
                ? "border-t-4 border-akzent pt-1.5 font-semibold text-licht"
                : erledigt
                  ? "border-t-2 border-rand pt-2 text-licht"
                  : "border-t-2 border-linie pt-2 text-gedaempft"
            }`}
          >
            <span className="flex h-[18px] items-center tabular-nums">
              {erledigt ? (
                <svg
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  className="size-[18px]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
              ) : (
                nummer
              )}
            </span>
            <span className="truncate">
              {name}
              {erledigt && <span className="sr-only">, erledigt</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
