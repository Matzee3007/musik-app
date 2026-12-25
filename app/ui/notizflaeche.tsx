import { NOTIZ_LAENGE } from "@/lib/raum/notizen";

// Die Notizfläche (Glossar). Online ist sie in der Auflösung gesperrt: Dann zählt, was alle anderen schon sehen.
export default function Notizflaeche({
  text,
  onText,
  gesperrt,
}: {
  text: string;
  onText: (text: string) => void;
  gesperrt: boolean;
}) {
  return (
    <label className="flex w-full max-w-sm flex-col gap-1 text-left text-licht/70">
      Notizen
      <textarea
        rows={3}
        maxLength={NOTIZ_LAENGE}
        readOnly={gesperrt}
        value={text}
        onChange={(e) => onText(e.target.value)}
        // Auf niedrigen Handys nur 2 Zeilen, damit Karte und Notizen auch mit „Bingo!“ ohne Scrollen passen.
        className="rounded-lg bg-flaeche px-3 py-2 text-licht outline-fokus focus-visible:outline-3 [@media(max-height:800px)]:h-[calc(2lh+1rem)]"
      />
    </label>
  );
}
