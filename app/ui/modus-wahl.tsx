import { LINK } from "@/app/ui/knopf";
import type { SpielModus } from "@/lib/spiel";

// Ein Modus gilt für alle Spiele, bis der DJ ihn auf der Playlist-Seite ändert (ADR 0012). Wie eine Platte:
// Klassisch ist Seite A, Buzzer Seite B, ihre Schritte stehen als Trackliste darunter (mock-final.html, „Modus“).
const MODI: {
  modus: SpielModus;
  name: string;
  seite: "A" | "B";
  notiz: string;
  tracks: [string, string][];
  symbol: React.ReactNode;
}[] = [
  {
    modus: "normal",
    name: "Klassisch",
    seite: "A",
    notiz: "Seite A, alle raten gleichzeitig",
    tracks: [
      ["Das Rad wählt eine Kategorie", "1 von 5"],
      ["Ein Song aus deiner Playlist läuft", "Spielzeit frei"],
      ["Alle raten gleichzeitig", ""],
      ["Wer richtig liegt, hakt ein Feld ab", "Karte 5×5"],
    ],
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
    seite: "B",
    notiz: "Seite B, wer zuerst buzzert, antwortet",
    tracks: [
      ["Ein Song läuft", "30 Sekunden je Song"],
      ["Wer zuerst buzzert, sagt die Antwort", "Mikrofon nötig"],
      ["Eine KI im Browser prüft sie", ""],
      ["Nur diese Person hakt ab", ""],
    ],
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

export const SEITE: Record<SpielModus, string> = {
  normal: "Seite A, Klassisch",
  buzzer: "Seite B, Buzzer",
};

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
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {MODI.find((m) => m.modus === modus)!.symbol}
    </svg>
  );
}

// Zeile „Modus · Seite B, Buzzer · ändern“ auf den Seiten nach der Modus-Wahl.
export function ModusZeile({
  modus,
  onAendern,
}: {
  modus: SpielModus;
  onAendern?: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
      <span className="text-[13.33px] text-gedaempft">Modus</span>
      <b className="font-semibold">{SEITE[modus]}</b>
      {onAendern && (
        <button
          type="button"
          aria-label="Modus ändern"
          className={LINK}
          onClick={onAendern}
        >
          ändern
        </button>
      )}
    </div>
  );
}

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
    <div className="flex w-full flex-col gap-10 text-left">
      <div className="flex flex-col gap-3">
        <h2 className="font-schild text-[39.81px] leading-[1.04] font-semibold tracking-[-0.015em] text-balance lg:text-[57.33px]">
          Wie wollt ihr spielen?
        </h2>
        <p className="max-w-[44ch] text-[19.2px]">
          Den Modus kannst du später auf der Playlist-Seite noch ändern.
        </p>
      </div>
      <div className="flex flex-col gap-10 lg:grid lg:grid-cols-[7fr_5fr] lg:items-start lg:gap-16">
        {MODI.map((m, i) => {
          const buzzer = m.modus === "buzzer";
          return (
            <button
              key={m.modus}
              type="button"
              className={`group flex w-full flex-col gap-4 text-left outline-akzent focus-visible:outline-2 focus-visible:outline-offset-4 ${i > 0 ? "lg:mt-24" : ""}`}
              onClick={() => onWaehlen(m.modus)}
            >
              <span
                className={`flex items-end gap-4 pt-4 ${buzzer ? "border-t-2 border-signal" : "border-t border-rand"}`}
              >
                <span
                  aria-hidden
                  className={`flex-none font-ziffer text-[118.9px] leading-[0.78] font-medium tabular-nums ${i > 0 ? "" : "lg:text-[171.2px]"}`}
                >
                  {m.seite}
                </span>
                <span className="flex min-w-0 flex-col gap-0.5 pb-0.5">
                  <span
                    className={`flex items-center gap-2 font-schild text-[39.81px] leading-none font-semibold tracking-[-0.015em] decoration-akzent decoration-2 underline-offset-8 group-hover:underline ${i > 0 ? "lg:text-[47.78px]" : "lg:text-[68.8px]"}`}
                  >
                    <ModusSymbol
                      modus={m.modus}
                      className={`size-8 flex-none ${buzzer ? "text-signal" : ""}`}
                    />
                    {m.name}
                  </span>
                  <span className="text-[13.33px] text-gedaempft">
                    {m.notiz}
                  </span>
                </span>
              </span>
              <span className="flex flex-col">
                {m.tracks.map(([text, angabe], t) => (
                  <span
                    key={text}
                    className="grid min-h-11 grid-cols-[2.6em_minmax(0,1fr)_auto] items-baseline gap-3 border-t border-linie py-2"
                  >
                    <span className="font-ziffer text-[19.2px] leading-[1.2] font-medium text-gedaempft tabular-nums">
                      {m.seite}
                      {t + 1}
                    </span>
                    <span>{text}</span>
                    <span className="text-right text-[13.33px] whitespace-nowrap text-gedaempft tabular-nums">
                      {angabe}
                    </span>
                  </span>
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <div>
        <button type="button" className={LINK} onClick={onZurueck}>
          {zurueck}
        </button>
      </div>
    </div>
  );
}
