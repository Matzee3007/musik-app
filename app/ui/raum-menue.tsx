"use client";

import { useEffect, useRef, useState } from "react";

// Menü oben rechts: öffnen, schließen mit Escape oder einem Klick daneben. waehlen() schließt es vor der Aktion.
export function Menue({
  code,
  children,
}: {
  // Im Spiel steht der Raum-Code neben dem Knopf.
  code?: string;
  children: (waehlen: (aktion: () => void) => () => void) => React.ReactNode;
}) {
  const [offen, setOffen] = useState(false);
  const huelle = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!offen) return;
    function taste(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      // Online buzzert Escape, der Buzzer hört am window. Hier schließt die Taste nur das Menü.
      e.stopPropagation();
      setOffen(false);
    }
    function zeiger(e: PointerEvent) {
      if (!huelle.current?.contains(e.target as Node)) setOffen(false);
    }
    document.addEventListener("keydown", taste);
    document.addEventListener("pointerdown", zeiger);
    return () => {
      document.removeEventListener("keydown", taste);
      document.removeEventListener("pointerdown", zeiger);
    };
  }, [offen]);

  const waehlen = (aktion: () => void) => () => {
    setOffen(false);
    aktion();
  };

  return (
    <div className="rechts" ref={huelle}>
      {code && (
        <p>
          Raum <b className="d">{code}</b>
        </p>
      )}
      <button
        type="button"
        className="klein"
        aria-expanded={offen}
        onClick={() => setOffen(!offen)}
      >
        Menü
      </button>
      {offen && <div className="menue">{children(waehlen)}</div>}
    </div>
  );
}

// Auf der Raum-Seite. Ein Eintrag fehlt, wenn es seine Aktion hier nicht gibt.
export default function RaumMenue({
  code,
  onAbmelden,
  onSchliessen,
}: {
  // Nur, wenn der Raum-Code nicht groß auf der Bühne steht.
  code?: string;
  onAbmelden?: () => void;
  onSchliessen?: () => void;
}) {
  return (
    <Menue code={code}>
      {(waehlen) => (
        <>
          {onAbmelden && (
            <>
              <button
                type="button"
                className="klein"
                onClick={waehlen(onAbmelden)}
              >
                Von Spotify abmelden
              </button>
              {onSchliessen && (
                <>
                  <p>Der Raum bleibt offen.</p>
                  <hr />
                </>
              )}
            </>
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
