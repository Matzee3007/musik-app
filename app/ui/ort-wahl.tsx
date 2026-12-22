"use client";

import { useState } from "react";
import {
  Auswahl,
  Auswahlen,
  Frage,
  HauptKnopf,
  Inhalt,
  Satz,
  Spalte,
  TextKnopf,
} from "@/app/ui/aktionsspalte";
import { nameLesen } from "@/lib/raum/spieler";
import type { SpielModus } from "@/lib/spiel";

// Nach dem Modus: am Tisch oder online. Erst „Weiter“ eröffnet den Raum mit Code (ADR 0013). Online braucht der DJ
// einen Namen (ADR 0008). Der Modus steht in der Kopfzeile (start.tsx).
export default function OrtWahl({
  onTisch,
  onOnline,
  onModusAendern,
}: {
  modus: SpielModus;
  onTisch: () => void;
  onOnline: (dj: string) => void;
  onModusAendern: () => void;
}) {
  const [ort, setOrt] = useState<"tisch" | "online" | null>(null);
  const [djEingabe, setDjEingabe] = useState("");
  const djName = nameLesen(djEingabe);
  const bereit = ort === "tisch" || (ort === "online" && djName !== null);

  return (
    <>
      <Spalte>
        <Satz>Wähle rechts, wo ihr spielt.</Satz>
        <HauptKnopf
          disabled={!bereit}
          onClick={() => (ort === "tisch" ? onTisch() : onOnline(djName!))}
        >
          Weiter
        </HauptKnopf>
        <TextKnopf onClick={onModusAendern}>← Zurück</TextKnopf>
      </Spalte>
      <Inhalt>
        <Frage>Wo spielt ihr?</Frage>
        <Auswahlen>
          <Auswahl
            titel="Am Tisch"
            text="Ihr sitzt zusammen. Der Laptop spielt den Ton, jeder hat seine Karte auf dem Handy."
            gewaehlt={ort === "tisch"}
            onClick={() => setOrt("tisch")}
          />
          <Auswahl
            titel="Online"
            text="Jeder sitzt am eigenen Gerät. Du streamst den Ton über den Browser an alle."
            gewaehlt={ort === "online"}
            onClick={() => setOrt("online")}
          />
        </Auswahlen>
        {ort === "online" && (
          <div className="grid max-w-md gap-2">
            <label htmlFor="dj-name" className="font-bold">
              Dein Name
            </label>
            <input
              id="dj-name"
              className="h-[52px] w-full rounded-[10px] border-2 border-licht/80 bg-grund px-4 text-lg outline-fokus focus-visible:border-licht focus-visible:outline-3 focus-visible:outline-offset-3"
              value={djEingabe}
              onChange={(e) => setDjEingabe(e.target.value)}
            />
            <p className="text-[15px] text-gedaempft">
              Die anderen sehen ihn, wenn sie beitreten.
            </p>
          </div>
        )}
      </Inhalt>
    </>
  );
}
