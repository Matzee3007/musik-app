import { useId } from "react";
import { NOTIZ_LAENGE } from "@/lib/raum/notizen";

// Die Notizfläche am Handy (Glossar), ganz unten unter der Karte. text null: ausgeschaltet, dann wird die Karte größer.
export default function Notizflaeche({
  text,
  onText,
  onAnAus,
}: {
  text: string | null;
  onText: (text: string) => void;
  onAnAus: () => void;
}) {
  const id = useId();
  const schalter = (
    <button type="button" className="link" onClick={onAnAus}>
      {text === null ? "Notizen an" : "Notizen aus"}
    </button>
  );
  if (text === null) return <div className="nzeile">{schalter}</div>;
  return (
    <div className="notiz">
      <div className="nzeile">
        <label htmlFor={id}>Notiz</label>
        {schalter}
      </div>
      <textarea
        id={id}
        maxLength={NOTIZ_LAENGE}
        value={text}
        onChange={(e) => onText(e.target.value)}
      />
    </div>
  );
}
