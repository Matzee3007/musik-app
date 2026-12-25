import { useEffect, useMemo, useState } from "react";
import type { RaumKanal } from "@/lib/raum/kanal";
import {
  NOTIZ_LAENGE,
  notizenDerRunde,
  notizMerken,
  type Notiz,
} from "@/lib/raum/notizen";

// Notizen in der Auflösung (Plan 2026-12-25-notizen-in-der-aufloesung, ADR 0016): Vor der Auflösung verlässt kein Text
// das Gerät. Bei der Auflösung wird der eigene Text festgehalten und geschickt, auf Anfrage und nach einem
// Wiederbeitritt noch einmal. Liefert ab der Auflösung alle Notizen dieser Runde, die eigene eingeschlossen.
export function useNotizenDerRunde({
  kanal,
  name,
  spiel,
  runde,
  text,
  an,
}: {
  kanal: RaumKanal | undefined;
  name: string;
  spiel: string;
  runde: { nummer: number; aufgeloest: boolean } | null;
  text: string;
  // Online und im Modus normal.
  an: boolean;
}): Notiz[] {
  const [empfangen, setEmpfangen] = useState<readonly Notiz[]>([]);

  // Beim Wechsel auf die Auflösung gleich beim Rendern festhalten, ohne Effekt: Spätere Änderungen am Text zählen nicht.
  const stelle = an && runde?.aufgeloest ? `${spiel}-${runde.nummer}` : null;
  const [fest, setFest] = useState<{
    stelle: string | null;
    notiz: Notiz | null;
  }>({ stelle: null, notiz: null });
  if (fest.stelle !== stelle) {
    const getrimmt = text.trim().slice(0, NOTIZ_LAENGE);
    setFest({
      stelle,
      notiz:
        stelle && runde && getrimmt
          ? { name, spiel, runde: runde.nummer, text: getrimmt }
          : null,
    });
  }
  const eigene = fest.stelle === stelle ? fest.notiz : null;

  useEffect(() => {
    if (!kanal || !eigene) return;
    function senden() {
      // Scheitert das, wiederholt der nächste Wiederbeitritt.
      kanal!.senden({ art: "notiz", notiz: eigene! }).catch(() => {});
    }
    senden();
    const nachrichtAb = kanal.beiNachricht((nachricht) => {
      if (nachricht.art === "anfrage") senden();
    });
    const verbundenAb = kanal.beiVerbunden(senden);
    return () => {
      nachrichtAb();
      verbundenAb();
    };
  }, [kanal, eigene]);

  useEffect(() => {
    if (!kanal) return;
    return kanal.beiNachricht((nachricht) => {
      if (nachricht.art === "notiz")
        setEmpfangen((alt) => notizMerken(alt, nachricht.notiz));
    });
  }, [kanal]);

  return useMemo(() => {
    if (!stelle || !runde) return [];
    const alle = eigene ? notizMerken(empfangen, eigene) : empfangen;
    return notizenDerRunde(alle, spiel, runde.nummer);
  }, [stelle, runde, eigene, empfangen, spiel]);
}
