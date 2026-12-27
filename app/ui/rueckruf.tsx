"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Handy, { HandyFeld } from "@/app/ui/handy";
import Meldung from "@/app/ui/meldung";
import { eroeffnenAbholen } from "@/lib/raum/spielart";
import { clientId } from "@/lib/spotify/konfig";
import { anmeldungAbschliessen } from "@/lib/spotify/sitzung";

// Hierher leitet Spotify nach der Anmeldung zurück, mit ?code=… oder ?error=….
export default function Rueckruf({ onFertig }: { onFertig: () => void }) {
  const [fehler, setFehler] = useState<string | null>(null);
  // React führt Effekte im Dev-Modus (StrictMode) doppelt aus, ein Code gilt aber nur einmal.
  const gestartet = useRef(false);

  useEffect(() => {
    if (gestartet.current) return;
    gestartet.current = true;
    anmeldungAbschliessen(
      new URLSearchParams(window.location.search),
      clientId() ?? "",
    )
      .then(onFertig)
      .catch((e: Error) => {
        // Ohne Anmeldung kein Raum, die Wahl auf der Startseite bleibt gemerkt.
        eroeffnenAbholen();
        setFehler(e.message);
      });
  }, [onFertig]);

  if (!fehler) {
    return (
      <Handy>
        <HandyFeld titel="Anmeldung läuft" art="aus">
          Gleich geht es zu deinen Playlists.
        </HandyFeld>
      </Handy>
    );
  }
  return (
    <Handy>
      <HandyFeld titel="Das hat nicht geklappt" art="aus">
        Auf der Startseite kannst du es noch einmal versuchen.
      </HandyFeld>
      <Meldung>{fehler}</Meldung>
      <div className="beitritt">
        <Link className="link" href="/">
          Zur Startseite
        </Link>
      </div>
    </Handy>
  );
}
