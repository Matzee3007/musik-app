"use client";

import { useEffect, useRef, useState } from "react";

// Menü oben rechts auf der Raum-Seite. Ein Eintrag fehlt, wenn es seine Aktion hier nicht gibt.
export default function RaumMenue({
  onAbmelden,
  onSchliessen,
}: {
  onAbmelden?: () => void;
  onSchliessen?: () => void;
}) {
  const [offen, setOffen] = useState(false);
  const huelle = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!offen) return;
    function taste(e: KeyboardEvent) {
      if (e.key === "Escape") setOffen(false);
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
      <button
        type="button"
        className="klein"
        aria-expanded={offen}
        onClick={() => setOffen(!offen)}
      >
        Menü
      </button>
      {offen && (
        <div className="menue">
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
        </div>
      )}
    </div>
  );
}
