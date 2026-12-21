import Knopf, { LINK } from "@/app/ui/knopf";
import { ModusZeile } from "@/app/ui/modus-wahl";
import type { SpielModus } from "@/lib/spiel";
import type { Playlist } from "@/lib/spotify/playlists";

// Playlists des DJs als nummerierte Trackliste mit kleinem Cover (mock-final.html, „Playlist“), ab lg in zwei
// Spalten, die von oben nach unten zählen.
// playlists null: Spotify hat noch nicht geantwortet, erst eine leere Liste heißt "keine Playlist".
// Im Raum steht darüber der vorher gewählte Modus (ADR 0012).
export default function PlaylistAuswahl({
  playlists,
  hinweis,
  modus,
  onModusAendern,
  onWaehlen,
  onDemo,
  onAbmelden,
}: {
  playlists: Playlist[] | null;
  hinweis?: React.ReactNode;
  modus?: SpielModus;
  onModusAendern?: () => void;
  onWaehlen: (p: Playlist) => void;
  onDemo: () => void;
  onAbmelden: () => void;
}) {
  const zeilen = Math.ceil((playlists?.length ?? 0) / 2);
  return (
    <div className="flex w-full flex-col gap-10 text-left">
      <div className="flex flex-col gap-3">
        {modus && <ModusZeile modus={modus} onAendern={onModusAendern} />}
        <h2 className="font-schild text-[39.81px] leading-[1.04] font-semibold tracking-[-0.015em] lg:text-[57.33px]">
          Playlist wählen
        </h2>
      </div>
      {hinweis}
      {playlists?.length === 0 && (
        <p className="max-w-md border-t border-linie pt-3 text-gedaempft">
          Du hast noch keine eigene Playlist mit Songs. Leg in Spotify eine an
          und lade die Seite neu.
        </p>
      )}
      {playlists && playlists.length > 0 && (
        <ol
          className="grid gap-x-10 lg:grid-flow-col lg:grid-cols-2 lg:[grid-template-rows:repeat(var(--zeilen),auto)]"
          style={{ "--zeilen": zeilen } as React.CSSProperties}
        >
          {playlists.map((p, i) => (
            <li key={p.id} className="min-w-0">
              <button
                className="group grid min-h-16 w-full grid-cols-[2.2em_48px_minmax(0,1fr)_auto] items-center gap-3 border-t border-linie py-2 text-left outline-akzent focus-visible:outline-2 focus-visible:outline-offset-2"
                onClick={() => onWaehlen(p)}
              >
                <span className="font-ziffer text-[23.04px] font-medium text-gedaempft tabular-nums">
                  {String(i + 1).padStart(2, "0")}
                </span>
                {p.cover ? (
                  // Ein Bild von Spotify: next/image bräuchte eine Freigabe der Adresse und spart hier nichts.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={p.cover}
                    alt=""
                    loading="lazy"
                    className="size-12 bg-ebene object-cover"
                  />
                ) : (
                  <span className="flex size-12 items-center justify-center border border-linie bg-ebene font-schild text-2xl font-semibold text-akzent">
                    {/* Nach Zeichen, nicht nach UTF-16-Einheiten: sonst zerfällt ein Emoji am Anfang. */}
                    {[...p.name][0]}
                  </span>
                )}
                <span className="line-clamp-2 text-[19.2px] leading-6 font-medium break-words decoration-akzent underline-offset-4 group-hover:underline">
                  {p.name}
                </span>
                <span className="text-right whitespace-nowrap tabular-nums">
                  {p.anzahlSongs} Songs
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-linie pt-4">
        <p>Erst ausprobieren? Die Demo spielt Beispielsongs.</p>
        <Knopf art="neben" onClick={onDemo}>
          Demo starten
        </Knopf>
        <button type="button" className={LINK} onClick={onAbmelden}>
          Abmelden
        </button>
      </div>
    </div>
  );
}
