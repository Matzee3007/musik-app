import Haken from "@/app/ui/haken";
import type { Playlist } from "@/lib/spotify/playlists";

// Was gespielt wird: eine Playlist, die Demo oder noch nichts.
export type Wahl = Playlist | "demo" | null;

function Zeile({
  bild,
  name,
  zusatz,
  an,
  onWaehlen,
}: {
  bild: React.ReactNode;
  name: string;
  zusatz: string;
  an: boolean;
  onWaehlen: () => void;
}) {
  return (
    <label>
      <input type="radio" name="liste" checked={an} onChange={onWaehlen} />
      {bild}
      <span>
        <b>{name}</b> <small>{zusatz}</small>
      </span>
      <Haken />
    </label>
  );
}

// Playlists des DJs in der Regie der Raum-Seite. Ein Klick wählt und startet gleich das Vorbereiten in der Fußleiste.
// playlists null: Spotify hat noch nicht geantwortet, erst eine leere Liste heißt "keine Playlist".
export default function PlaylistAuswahl({
  playlists,
  gewaehlt,
  demoSongs,
  onThemenliste,
  onKiInfo,
  kiWartet = false,
  onWaehlen,
}: {
  playlists: Playlist[] | null;
  gewaehlt: Wahl;
  demoSongs: number;
  // Nur mit Spotify-Anmeldung, sonst fehlt der Eintrag. onKiInfo öffnet die Anleitung für die lokale KI (ADR 0017).
  onThemenliste?: () => void;
  onKiInfo?: () => void;
  // Die App hat Ollama gefragt und wartet auf die Antwort.
  kiWartet?: boolean;
  onWaehlen: (wahl: Playlist | "demo") => void;
}) {
  return (
    <>
      {" "}
      {onThemenliste && (
        <div className="liste einzeln mitinfo">
          <button type="button" className="neuliste" onClick={onThemenliste}>
            <span className="plus">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                aria-hidden
              >
                <path d="M12 3v18M3 12h18" />
              </svg>
            </span>
            <span>
              <b>KI-generierte Playlist erstellen</b>{" "}
              <small>
                {kiWartet
                  ? "Ollama wird gesucht …"
                  : "lokales KI-Modell benötigt"}
              </small>
            </span>
          </button>
          <button
            type="button"
            className="neben info"
            aria-label="So nutzt du eine lokale KI"
            onClick={onKiInfo}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              aria-hidden
            >
              <circle cx="12" cy="12" r="9.5" />
              <path d="M12 11v6M12 7v.1" />
            </svg>
            <span className="tipp" aria-hidden>
              So nutzt du eine lokale KI
            </span>
          </button>
        </div>
      )}
      <fieldset className="liste">
        <legend>Playlist</legend>
        <div>
          {playlists?.length === 0 && (
            <p>
              Du hast noch keine eigene Playlist mit Songs. Leg in Spotify eine
              an und lade die Seite neu.
            </p>
          )}
          {playlists?.map((p) => (
            <Zeile
              key={p.id}
              bild={
                p.cover ? (
                  // Ein Bild von Spotify: next/image bräuchte eine Freigabe der Adresse und spart hier nichts.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.cover} alt="" loading="lazy" className="bild" />
                ) : (
                  <span className="plus d" aria-hidden>
                    {/* Nach Zeichen, nicht nach UTF-16-Einheiten: sonst zerfällt ein Emoji am Anfang. */}
                    {[...p.name][0]}
                  </span>
                )
              }
              name={p.name}
              zusatz={`${p.anzahlSongs} Songs`}
              an={gewaehlt !== "demo" && gewaehlt?.id === p.id}
              onWaehlen={() => onWaehlen(p)}
            />
          ))}
          <Zeile
            bild={
              <span className="plus d" aria-hidden>
                D
              </span>
            }
            name="Demo"
            zusatz={`${demoSongs} Songs, ohne Musik`}
            an={gewaehlt === "demo"}
            onWaehlen={() => onWaehlen("demo")}
          />
        </div>
      </fieldset>
    </>
  );
}
