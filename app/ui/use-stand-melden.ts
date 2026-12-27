import { useEffect, useEffectEvent } from "react";
import type { RaumKanal } from "@/lib/raum/kanal";
import type { SpielerStand } from "@/lib/raum/stand";

// Meldet den eigenen Stand an alle: einmal, sobald die Karte da ist, danach bei jeder Änderung, auf Anfrage und
// nach einem Wiederbeitritt: Was ohne Verbindung geschickt wurde, ist verloren.
// onErgebnis bekommt den Fehler, null heißt angekommen.
export function useStandMelden({
  kanal,
  name,
  stand,
  onErgebnis,
}: {
  kanal: RaumKanal | undefined;
  name: string;
  // null: noch keine Karte, oder hier spielt niemand mit.
  stand: SpielerStand | null;
  onErgebnis?: (fehler: string | null) => void;
}) {
  const ergebnis = useEffectEvent((fehler: string | null) =>
    onErgebnis?.(fehler),
  );
  // Die Felder einzeln: Ein neues Objekt mit demselben Inhalt löst keine Meldung aus.
  const spiel = stand?.spiel;
  const abgehakt = stand?.abgehakt ?? 0;
  const bingo = stand?.bingo ?? false;
  const karte = stand?.karte;
  const notiert = stand?.notiert;
  useEffect(() => {
    if (!kanal || spiel === undefined) return;
    function melden() {
      kanal!
        .senden({
          art: "spieler",
          name,
          stand: {
            spiel: spiel!,
            abgehakt,
            bingo,
            karte,
            ...(notiert !== undefined && { notiert }),
          },
        })
        .then(() => ergebnis(null))
        .catch((e: Error) => ergebnis(e.message));
    }
    melden();
    const nachrichtAb = kanal.beiNachricht((nachricht) => {
      if (nachricht.art === "anfrage") melden();
    });
    const verbundenAb = kanal.beiVerbunden(melden);
    return () => {
      nachrichtAb();
      verbundenAb();
    };
  }, [kanal, name, spiel, abgehakt, bingo, karte, notiert]);
}
