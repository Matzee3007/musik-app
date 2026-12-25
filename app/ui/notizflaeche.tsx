import { useId } from "react";
import { NOTIZ_LAENGE } from "@/lib/raum/notizen";

// Die Notizfläche (Glossar). Online ist sie in der Auflösung gesperrt: Dann zählt, was alle anderen schon sehen.
export default function Notizflaeche({
  text,
  onText,
  gesperrt,
  fehler = null,
}: {
  text: string;
  onText: (text: string) => void;
  gesperrt: boolean;
  // Die Notiz kam nicht bei den anderen an (Plan 2026-12-25-notizen-in-der-aufloesung).
  fehler?: string | null;
}) {
  const id = useId();
  return (
    <div className="grid w-full content-start gap-1 text-left">
      {/* Der Hinweis steht neben dem Label, nicht darin: Das Feld heißt weiter „Notizen“. */}
      <div className="flex flex-wrap justify-between gap-x-3 text-licht/70">
        <label htmlFor={id}>Notizen</label>
        {gesperrt && (
          <span className="inline-flex items-center gap-1.5 text-sm text-gedaempft">
            <svg
              aria-hidden
              viewBox="0 0 24 24"
              className="size-3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="5" y="11" width="14" height="10" rx="2" />
              <path d="M8 11V7a4 4 0 0 1 8 0v4" />
            </svg>
            Gesperrt bis zur nächsten Runde
          </span>
        )}
      </div>
      <textarea
        id={id}
        rows={3}
        maxLength={NOTIZ_LAENGE}
        readOnly={gesperrt}
        value={text}
        onChange={(e) => onText(e.target.value)}
        // Auf niedrigen Handys nur 2 Zeilen, damit Karte und Notizen auch mit „Bingo!“ ohne Scrollen passen.
        className="rounded-lg border border-transparent bg-flaeche px-3 py-2 text-licht outline-fokus read-only:cursor-default read-only:border-rand/60 read-only:bg-transparent read-only:text-licht/75 focus-visible:outline-3 [@media(max-height:800px)]:h-[calc(2lh+1rem)]"
      />
      {fehler && (
        <p role="alert" className="text-sm text-signal">
          Notiz nicht gesendet: {fehler}
        </p>
      )}
    </div>
  );
}
