"use client";

import { useState } from "react";
import { Menue } from "@/app/ui/raum-menue";
import { AUSSCHNITTE, ausschnittName, type Ausschnitt } from "@/lib/ausschnitt";

// Menü oben rechts im Spiel. Ein Eintrag fehlt, wenn es seine Aktion hier nicht gibt.
export default function SpielMenue({
  code,
  link,
  ausschnitt,
  onAusschnitt,
  onSongs,
  onQrCode,
  beenden,
  onSchliessen,
}: {
  code?: string;
  // Online zum Verschicken, lokal gibt es stattdessen den QR-Code.
  link?: string;
  ausschnitt: Ausschnitt;
  // Nur mit Spotify.
  onAusschnitt?: (a: Ausschnitt) => void;
  onSongs: () => void;
  onQrCode?: () => void;
  beenden?: { text: string; onKlick: () => void };
  onSchliessen?: () => void;
}) {
  const [kopiert, setKopiert] = useState(false);

  async function kopieren() {
    try {
      await navigator.clipboard.writeText(link!);
      setKopiert(true);
    } catch {
      // Ohne Erlaubnis steht der Code des Raums weiter oben rechts.
    }
  }

  return (
    <Menue code={code}>
      {(waehlen) => (
        <>
          <button type="button" className="klein" onClick={waehlen(onSongs)}>
            Gespielte Songs
          </button>
          {onQrCode && (
            <button type="button" className="klein" onClick={waehlen(onQrCode)}>
              QR-Code zeigen
            </button>
          )}
          {link && (
            <button type="button" className="klein" onClick={kopieren}>
              {kopiert ? "Link kopiert" : "Link kopieren"}
            </button>
          )}
          {onAusschnitt && (
            <fieldset>
              <legend>Länge des Ausschnitts</legend>
              <div className="dauer">
                {AUSSCHNITTE.map((a) => (
                  <label key={a}>
                    <input
                      type="radio"
                      name="dauer"
                      aria-label={ausschnittName(a)}
                      checked={a === ausschnitt}
                      onChange={() => onAusschnitt(a)}
                    />
                    <span>{a === "ganz" ? "ganz" : `${a} s`}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          {(beenden || onSchliessen) && <hr />}
          {beenden && (
            <button
              type="button"
              className="klein"
              onClick={waehlen(beenden.onKlick)}
            >
              {beenden.text}
            </button>
          )}
          {onSchliessen && (
            <button
              type="button"
              className="klein"
              onClick={waehlen(onSchliessen)}
            >
              Raum schließen
            </button>
          )}
        </>
      )}
    </Menue>
  );
}
