"use client";

import { useState } from "react";
import Knopf from "@/app/ui/knopf";
import { MODUS_NAME, ModusSymbol } from "@/app/ui/modus-wahl";
import { nameLesen } from "@/lib/raum/spieler";
import type { SpielModus } from "@/lib/spiel";

// Nach dem Modus: am Tisch oder online. Erst danach entsteht der Raum mit Code (ADR 0013).
export default function OrtWahl({
  modus,
  onTisch,
  onOnline,
  onModusAendern,
}: {
  modus: SpielModus;
  onTisch: () => void;
  onOnline: (dj: string) => void;
  onModusAendern: () => void;
}) {
  // Name des DJs für einen Online-Raum (ADR 0008), null: „Online“ noch nicht gewählt.
  const [djEingabe, setDjEingabe] = useState<string | null>(null);
  const djName = djEingabe === null ? null : nameLesen(djEingabe);

  return (
    <div className="w-full max-w-4xl text-left">
      <h2 className="mb-2 font-schild text-[32px] sm:text-[44px]">
        Wo spielt ihr?
      </h2>
      <p className="mb-8 flex items-center gap-2 text-licht/70">
        <ModusSymbol modus={modus} className="size-5 text-akzent" />
        <span>
          Modus: <b className="font-semibold text-licht">{MODUS_NAME[modus]}</b>{" "}
          <button
            type="button"
            className="text-akzent underline outline-akzent focus-visible:outline-2 focus-visible:outline-offset-2"
            onClick={onModusAendern}
          >
            ändern
          </button>
        </span>
      </p>
      <div className="grid gap-6 sm:grid-cols-2">
        <button
          type="button"
          className="flex flex-col gap-2 rounded-xl border-2 border-transparent bg-flaeche p-7 text-left outline-akzent hover:border-akzent focus-visible:outline-2 focus-visible:outline-offset-2"
          onClick={onTisch}
        >
          <span className="font-schild text-[32px] leading-none font-bold">
            Am Tisch
          </span>
          <span className="text-licht/70">
            Alle in einem Raum, der Laptop spielt den Ton.
          </span>
        </button>
        <button
          type="button"
          aria-expanded={djEingabe !== null}
          className="flex flex-col gap-2 rounded-xl border-2 border-transparent bg-flaeche p-7 text-left outline-akzent hover:border-akzent focus-visible:outline-2 focus-visible:outline-offset-2"
          onClick={() => setDjEingabe(djEingabe ?? "")}
        >
          <span className="font-schild text-[32px] leading-none font-bold">
            Online
          </span>
          <span className="text-licht/70">
            Jeder bei sich, du teilst den Ton über den Browser.
          </span>
        </button>
      </div>
      {djEingabe !== null && (
        <div className="mt-6 flex max-w-[560px] flex-col gap-3">
          <label htmlFor="dj-name" className="font-semibold">
            Dein Name
          </label>
          <input
            id="dj-name"
            className="rounded-lg bg-flaeche px-4 py-3 text-xl outline-akzent focus-visible:outline-2"
            value={djEingabe}
            onChange={(e) => setDjEingabe(e.target.value)}
          />
          <Knopf disabled={!djName} onClick={() => onOnline(djName!)}>
            Online-Raum eröffnen
          </Knopf>
        </div>
      )}
    </div>
  );
}
