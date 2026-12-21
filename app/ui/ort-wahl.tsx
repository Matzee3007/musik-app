"use client";

import { useState } from "react";
import Knopf from "@/app/ui/knopf";
import { ModusZeile } from "@/app/ui/modus-wahl";
import { nameLesen } from "@/lib/raum/spieler";
import type { SpielModus } from "@/lib/spiel";

// Ein Ort als großer Track: Nummer, Name, Satz, rechts die Fakten (mock-final.html, „Ort“).
function Ort({
  nummer,
  name,
  text,
  fakten,
  gewaehlt,
  ausgeklappt,
  onClick,
  children,
}: {
  nummer: string;
  name: string;
  text: string;
  fakten: string[];
  gewaehlt?: boolean;
  ausgeklappt?: boolean;
  onClick: () => void;
  children?: React.ReactNode;
}) {
  return (
    <li
      className={`last:border-b last:border-b-linie ${gewaehlt ? "border-t-2 border-akzent" : "border-t border-rand"}`}
    >
      <button
        type="button"
        aria-expanded={ausgeklappt}
        className="group grid w-full grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 gap-y-2 py-4 text-left outline-akzent focus-visible:outline-2 focus-visible:outline-offset-2 lg:grid-cols-[11rem_minmax(0,1fr)_14rem] lg:py-6"
        onClick={onClick}
      >
        <span
          aria-hidden
          className={`font-ziffer text-[82.56px] leading-[0.8] lg:text-[118.9px] font-medium tabular-nums ${gewaehlt ? "text-akzent" : ""}`}
        >
          {nummer}
        </span>
        <span className="flex min-w-0 flex-col items-start gap-2">
          <span className="flex flex-wrap items-center gap-3 font-schild text-[39.81px] leading-none font-semibold tracking-[-0.015em] lg:text-[57.33px]">
            <span className="decoration-akzent decoration-2 underline-offset-8 group-hover:underline">
              {name}
            </span>
            {gewaehlt && (
              <span className="inline-flex items-center gap-1 font-sans text-base font-semibold tracking-normal text-akzent">
                <svg
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  className="size-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
                Gewählt
              </span>
            )}
          </span>
          <span>{text}</span>
        </span>
        <span className="col-start-2 flex flex-col text-[13.33px] text-gedaempft lg:col-start-3 lg:pt-2 lg:text-right lg:text-base">
          {fakten.map((f) => (
            <span key={f}>{f}</span>
          ))}
        </span>
      </button>
      {children}
    </li>
  );
}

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
    <div className="flex w-full flex-col gap-10 text-left">
      <div className="flex flex-col gap-3">
        <h2 className="font-schild text-[39.81px] leading-[1.04] font-semibold tracking-[-0.015em] lg:text-[57.33px]">
          Wo spielt ihr?
        </h2>
        <ModusZeile modus={modus} onAendern={onModusAendern} />
      </div>
      <ol>
        <Ort
          nummer="01"
          name="Am Tisch"
          text="Alle sitzen im selben Raum. Der Laptop ist der Tisch und spielt den Ton, die Karten sind auf den Handys."
          fakten={["Ein Laptop für alle", "Karten auf den Handys"]}
          onClick={onTisch}
        />
        <Ort
          nummer="02"
          name="Online"
          text="Jeder spielt am eigenen Gerät. Du streamst den Ton über den Browser zu den anderen."
          fakten={["Jeder bei sich", "Ton kommt von dir"]}
          gewaehlt={djEingabe !== null}
          ausgeklappt={djEingabe !== null}
          onClick={() => setDjEingabe(djEingabe ?? "")}
        >
          {djEingabe !== null && (
            <div className="flex flex-col items-start gap-4 pb-6 lg:pl-[calc(11rem+16px)]">
              <div className="flex w-full flex-col gap-2">
                <label htmlFor="dj-name" className="font-semibold">
                  Dein Name
                </label>
                <input
                  id="dj-name"
                  className="h-12 w-full max-w-80 rounded-[4px] border border-rand bg-grund px-4 text-[19.2px] outline-akzent focus-visible:outline-2 focus-visible:outline-offset-2"
                  value={djEingabe}
                  onChange={(e) => setDjEingabe(e.target.value)}
                />
                <p className="text-[13.33px] text-gedaempft">
                  Die anderen sehen ihn, wenn sie beitreten.
                </p>
              </div>
              <Knopf disabled={!djName} onClick={() => onOnline(djName!)}>
                Online-Raum eröffnen
              </Knopf>
            </div>
          )}
        </Ort>
      </ol>
    </div>
  );
}
