"use client";

import { useState } from "react";
import {
  Frage,
  HauptKnopf,
  Inhalt,
  NebenKnopf,
  Satz,
  Spalte,
  TextKnopf,
} from "@/app/ui/aktionsspalte";
import type { Playlist } from "@/lib/spotify/playlists";

// Eine Zeile der Auswahl: Bild, Name, Zusatz und „Auswählen“.
function Zeile({
  bild,
  name,
  zusatz,
  an,
  onClick,
}: {
  bild: React.ReactNode;
  name: string;
  zusatz: string;
  an: boolean;
  onClick: () => void;
}) {
  return (
    <li className="min-w-0">
      <button
        type="button"
        aria-pressed={an}
        className={`grid min-h-[76px] w-full grid-cols-[48px_minmax(0,1fr)_auto] items-center gap-3.5 rounded-xl text-left outline-fokus transition-colors focus-visible:outline-3 focus-visible:outline-offset-3 ${
          an
            ? "border-[3px] border-akzent bg-ebene px-[13px] py-[9px]"
            : "border-2 border-rand/70 bg-flaeche px-3.5 py-2.5 hover:border-licht/80 hover:bg-ebene"
        }`}
        onClick={onClick}
      >
        {bild}
        <span className="min-w-0">
          <span className="line-clamp-2 text-lg leading-6 font-bold break-words">
            {name}
          </span>
          <span className="text-[15px] text-gedaempft tabular-nums">
            {zusatz}
          </span>
        </span>
        <span
          className={`rounded-lg px-2.5 py-1 text-sm font-bold whitespace-nowrap ${an ? "bg-akzent text-grund" : "text-gedaempft"}`}
        >
          {an ? "✓ Ausgewählt" : "Auswählen"}
        </span>
      </button>
    </li>
  );
}

const ZEICHEN =
  "flex size-12 items-center justify-center rounded-md border border-linie bg-ebene font-schild text-2xl";

// Playlists des DJs als Auswahl-Zeilen mit kleinem Cover, ab lg in zwei Spalten, die von oben nach unten zählen.
// Eine Zeile wählt, erst „Weiter“ übernimmt sie (Plan 2026-12-22-redesign-aktionsspalte, Aufgabe 4).
// playlists null: Spotify hat noch nicht geantwortet, erst eine leere Liste heißt "keine Playlist".
export default function PlaylistAuswahl({
  playlists,
  hinweis,
  onModusAendern,
  onThemenliste,
  onWaehlen,
  onDemo,
  onAbmelden,
}: {
  playlists: Playlist[] | null;
  hinweis?: React.ReactNode;
  // Im Raum: zurück zur Modus-Wahl (ADR 0012).
  onModusAendern?: () => void;
  // Nur auf dem Rechner mit Songkatalog und Ollama (ADR 0017), sonst fehlt der Eintrag.
  onThemenliste?: () => void;
  onWaehlen: (p: Playlist) => void;
  onDemo: () => void;
  onAbmelden: () => void;
}) {
  const [gewaehlt, setGewaehlt] = useState<Playlist | "themenliste" | null>(
    null,
  );
  const themenliste = gewaehlt === "themenliste";
  const anzahl = (playlists?.length ?? 0) + (onThemenliste ? 1 : 0);
  return (
    <>
      <Spalte>
        <Satz>
          {themenliste
            ? "Weiter geht es mit deinem Thema für die Themenliste."
            : "Wähle rechts eine Playlist. Dann werden ihre Songs vorbereitet."}
        </Satz>
        <HauptKnopf
          disabled={!gewaehlt}
          onClick={() => {
            if (gewaehlt === "themenliste") onThemenliste?.();
            else if (gewaehlt) onWaehlen(gewaehlt);
          }}
        >
          Weiter
        </HauptKnopf>
        {onModusAendern && (
          <NebenKnopf onClick={onModusAendern}>Modus ändern</NebenKnopf>
        )}
        <p className="flex flex-wrap items-center gap-x-1.5">
          Erst ausprobieren?{" "}
          <TextKnopf onClick={onDemo}>Demo starten</TextKnopf>
        </p>
        <TextKnopf onClick={onAbmelden}>Abmelden</TextKnopf>
        {hinweis}
      </Spalte>
      <Inhalt>
        <Frage>Playlist wählen</Frage>
        {playlists?.length === 0 && (
          <p className="max-w-md text-gedaempft">
            Du hast noch keine eigene Playlist mit Songs. Leg in Spotify eine an
            und lade die Seite neu.
          </p>
        )}
        {playlists && anzahl > 0 && (
          <ol
            className="grid gap-2.5 lg:grid-flow-col lg:grid-cols-2 lg:gap-x-3.5 lg:[grid-template-rows:repeat(var(--zeilen),auto)]"
            style={{ "--zeilen": Math.ceil(anzahl / 2) } as React.CSSProperties}
          >
            {onThemenliste && (
              <Zeile
                bild={
                  <span aria-hidden className={ZEICHEN}>
                    +
                  </span>
                }
                name="Themenliste erstellen"
                zusatz="Nenne ein Thema, z. B. „Rock der 80er“"
                an={themenliste}
                onClick={() => setGewaehlt("themenliste")}
              />
            )}
            {playlists.map((p) => (
              <Zeile
                key={p.id}
                bild={
                  p.cover ? (
                    // Ein Bild von Spotify: next/image bräuchte eine Freigabe der Adresse und spart hier nichts.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={p.cover}
                      alt=""
                      loading="lazy"
                      className="size-12 rounded-md bg-ebene object-cover"
                    />
                  ) : (
                    <span className={ZEICHEN}>
                      {/* Nach Zeichen, nicht nach UTF-16-Einheiten: sonst zerfällt ein Emoji am Anfang. */}
                      {[...p.name][0]}
                    </span>
                  )
                }
                name={p.name}
                zusatz={`${p.anzahlSongs} Songs`}
                an={!themenliste && gewaehlt?.id === p.id}
                onClick={() => setGewaehlt(p)}
              />
            ))}
          </ol>
        )}
      </Inhalt>
    </>
  );
}
