"use client";

import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import type { TischRaumStand } from "@/app/ui/use-tisch-raum";
import { raumSichtbar, raumSichtbarSpeichern } from "@/lib/raum/speicher";

// Farben des QR-Codes aus den Tokens licht und grund (app/globals.css): dunkel auf hell bleibt er lesbar.
// QRCodeSVG braucht Farbwerte, keine Klassen.
const QR_HELL = "#ffffff";
const QR_DUNKEL = "#131313";

// Schublade im Spiel: Code und QR-Code zum Beitreten, die Spieler und "Raum schließen". Entfällt mit dem neuen Tisch
// (Plan 2026-12-27-redesign-spielshow, Aufgabe 7).
export default function RaumKopf({
  code,
  spieler,
  fehler,
  onSchliessen,
}: {
  code: string;
  onSchliessen: () => void;
} & Pick<TischRaumStand, "spieler" | "fehler">) {
  // Ein Knopf blendet Code, QR-Code und Spieler aus, dann bleiben nur Rad und Runde. Erst nach dem Beitritt
  // gerendert, also nur im Browser: localStorage ist da.
  // Ohne gespeicherte Wahl am Handy zugeklappt, damit die Playlists oben stehen. Ohne matchMedia (Tests) offen.
  const [sichtbar, setSichtbar] = useState(() =>
    raumSichtbar(window.matchMedia?.("(min-width: 1024px)").matches ?? true),
  );

  const adresse = `${window.location.origin}/raum/${code}`;
  const qrCode = (
    <QRCodeSVG
      value={adresse}
      title={`QR-Code für Raum ${code}`}
      size={160}
      marginSize={2}
      bgColor={QR_HELL}
      fgColor={QR_DUNKEL}
      className="rounded-lg"
    />
  );
  const schliessenKnopf = (
    <button
      className="inline-flex min-h-11 items-center text-signal underline outline-fokus focus-visible:outline-3 focus-visible:outline-offset-3"
      onClick={onSchliessen}
    >
      Raum schließen
    </button>
  );

  function umschalten() {
    raumSichtbarSpeichern(!sichtbar);
    setSichtbar(!sichtbar);
  }

  // Ab md unter der Spalte „Was jetzt?“, schmaler unter dem Inhalt.
  return (
    <div className="grid content-start justify-items-start gap-3 px-5 pb-6 md:col-start-1 md:row-start-2 md:px-7">
      <button
        aria-expanded={sichtbar}
        aria-controls={sichtbar ? "raum" : undefined}
        aria-label={sichtbar ? "Raum ausblenden" : `Raum ${code} zeigen`}
        title={sichtbar ? "Raum ausblenden" : "Raum zeigen"}
        onClick={umschalten}
        className="flex h-11 min-w-11 items-center justify-center gap-2 rounded-[10px] border-2 border-rand px-2.5 outline-fokus focus-visible:outline-3 focus-visible:outline-offset-3"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
          className="size-[18px]"
        >
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <line x1="9" y1="4" x2="9" y2="20" />
        </svg>
        {!sichtbar && (
          <span className="font-schild text-xl tracking-wider">{code}</span>
        )}
      </button>
      {/* Ausgeblendet steht ein Fehler unter dem Knopf, sonst bemerkte der DJ nicht, dass die Handys nichts mehr hören. */}
      {!sichtbar && fehler && (
        <p className="text-left text-sm text-signal">{fehler}</p>
      )}
      {sichtbar && (
        <section
          id="raum"
          aria-label="Raum"
          className="grid w-full gap-3 rounded-xl border border-linie bg-grund p-4"
        >
          {/* Kompakt, damit Spalte und Raum zusammen im Spiel auf einen Laptop passen. */}
          <div className="flex items-center justify-between gap-3">
            <p className="font-schild text-5xl tracking-wider">{code}</p>
            <div className="w-20 flex-none [&>svg]:h-auto [&>svg]:w-full">
              {qrCode}
            </div>
          </div>
          {fehler && <p className="text-sm text-signal">{fehler}</p>}
          {/* "Anna 3" bleibt ein Text, die Browser-Tests suchen die Zeile so. */}
          <ul className="flex flex-wrap gap-1.5">
            {spieler.map((s) => (
              <li
                key={s.name}
                aria-disabled={s.verbunden ? undefined : true}
                className="inline-flex items-center gap-1.5 rounded-lg border border-linie px-2.5 py-1 font-medium aria-disabled:text-gedaempft aria-disabled:line-through"
              >
                {s.abgehakt === null ? s.name : `${s.name} ${s.abgehakt}`}
                {/* Online vor der Auflösung: hat etwas notiert, ohne den Text (Mock C). */}
                {s.notiert && (
                  <svg
                    role="img"
                    aria-label={`${s.name} hat notiert`}
                    viewBox="0 0 24 24"
                    className="size-[15px] flex-none"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M4 20l1-5L16.5 3.5a2.1 2.1 0 0 1 3 0l1 1a2.1 2.1 0 0 1 0 3L9 19z" />
                    <path d="M14 6l4 4" />
                  </svg>
                )}
              </li>
            ))}
          </ul>
          {schliessenKnopf}
        </section>
      )}
    </div>
  );
}
