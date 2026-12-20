import Knopf from "@/app/ui/knopf";
import type { SpielModus } from "@/lib/spiel";

// Ein Modus gilt für alle Spiele, bis der DJ ihn auf der Playlist-Seite ändert (ADR 0012, Mock-Variante A).
const MODI: {
  modus: SpielModus;
  name: string;
  text: string;
  fakten: string[];
  symbol: React.ReactNode;
}[] = [
  {
    modus: "normal",
    name: "Klassisch",
    text: "Das Rad wählt eine Kategorie, ein Song läuft. Alle raten, wer richtig liegt, hakt selbst ab.",
    fakten: ["Alle gleichzeitig", "Spielzeit frei"],
    symbol: (
      <>
        <circle cx="12" cy="13" r="9" />
        <line x1="12" y1="13" x2="12" y2="4" />
        <line x1="12" y1="13" x2="20.2" y2="16.5" />
        <line x1="12" y1="13" x2="3.8" y2="16.5" />
        <circle cx="12" cy="13" r="1.6" />
        <path d="M10 1.5h4L12 4z" />
      </>
    ),
  },
  {
    modus: "buzzer",
    name: "Buzzer",
    text: "Wer zuerst buzzert, sagt die Antwort ins Mikrofon. Ist sie richtig, darf nur diese Person abhaken.",
    fakten: ["30 Sekunden je Song", "Mikrofon nötig"],
    symbol: (
      <>
        <path d="M5 15a7 4.5 0 0 1 14 0" />
        <rect x="3" y="15" width="18" height="4" rx="1.5" />
        <line x1="12" y1="8" x2="12" y2="5" />
        <line x1="6.5" y1="9.5" x2="5" y2="7.5" />
        <line x1="17.5" y1="9.5" x2="19" y2="7.5" />
      </>
    ),
  },
];

export function ModusSymbol({
  modus,
  className,
}: {
  modus: SpielModus;
  className: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {MODI.find((m) => m.modus === modus)!.symbol}
    </svg>
  );
}

export const MODUS_NAME: Record<SpielModus, string> = {
  normal: "Klassisch",
  buzzer: "Buzzer",
};

export default function ModusWahl({
  zurueck,
  onWaehlen,
  onZurueck,
}: {
  // Text des Knopfs unten, z. B. „Abmelden“ oder „Demo beenden“.
  zurueck: string;
  onWaehlen: (modus: SpielModus) => void;
  onZurueck: () => void;
}) {
  return (
    <div className="w-full max-w-4xl text-left">
      <h2 className="mb-2 font-schild text-[32px] sm:text-[44px]">
        Wie wollt ihr spielen?
      </h2>
      <p className="mb-8 text-licht/70">
        Den Modus kannst du später auf der Playlist-Seite ändern.
      </p>
      <div className="grid gap-6 sm:grid-cols-2">
        {MODI.map((m) => (
          <button
            key={m.modus}
            type="button"
            className="flex min-h-72 flex-col gap-3.5 rounded-xl border-2 border-transparent bg-flaeche p-7 text-left outline-akzent hover:border-akzent focus-visible:outline-2 focus-visible:outline-offset-2"
            onClick={() => onWaehlen(m.modus)}
          >
            <ModusSymbol modus={m.modus} className="size-16 text-akzent" />
            <span className="mt-1.5 font-schild text-[40px] leading-none font-bold">
              {m.name}
            </span>
            <span className="text-lg leading-snug text-licht/85">{m.text}</span>
            <span className="mt-auto flex flex-wrap gap-x-4 gap-y-1 border-t border-licht/10 pt-3.5 text-[15px] text-licht/70">
              {m.fakten.map((f) => (
                <span key={f}>{f}</span>
              ))}
            </span>
            <span className="font-semibold text-akzent">
              {m.name} spielen →
            </span>
          </button>
        ))}
      </div>
      <div className="mt-12 border-t border-licht/10 pt-6">
        <Knopf art="neben" onClick={onZurueck}>
          {zurueck}
        </Knopf>
      </div>
    </div>
  );
}
