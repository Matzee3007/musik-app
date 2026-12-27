"use client";

import { useState } from "react";
import Meldung from "@/app/ui/meldung";
import { nameLesen } from "@/lib/raum/spieler";

// Name des DJs im Online-Raum. Er geht erst beim Verlassen des Felds an alle: Supabase erlaubt je Gerät nur 5
// Änderungen in 30 Sekunden (ADR 0006).
export default function DjName({
  name,
  vergeben,
  onName,
}: {
  name: string;
  // Namen der Spieler im Raum, die kann der DJ nicht nehmen.
  vergeben: readonly string[];
  onName: (name: string) => void;
}) {
  const [eingabe, setEingabe] = useState(name);
  const [fehler, setFehler] = useState(false);

  function uebernehmen() {
    const neu = nameLesen(eingabe);
    const belegt = vergeben.some((n) => n.toLowerCase() === neu?.toLowerCase());
    setFehler(belegt);
    if (belegt) return;
    setEingabe(neu ?? name);
    if (neu && neu !== name) onName(neu);
  }

  return (
    <div className="feld">
      <label htmlFor="dj-name">Dein Name</label>
      <input
        id="dj-name"
        maxLength={20}
        autoComplete="off"
        value={eingabe}
        onChange={(e) => setEingabe(e.target.value)}
        onBlur={uebernehmen}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      />
      {fehler && <Meldung>Name schon vergeben</Meldung>}
    </div>
  );
}
