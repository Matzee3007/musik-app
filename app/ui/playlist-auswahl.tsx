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
      <svg
        viewBox="0 0 28 22"
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
        aria-hidden
      >
        <path d="M3 11l8 8L25 3" />
      </svg>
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
  onWaehlen,
}: {
  playlists: Playlist[] | null;
  gewaehlt: Wahl;
  demoSongs: number;
  // Nur auf dem Rechner mit Songkatalog und Ollama (ADR 0017), sonst fehlt der Eintrag.
  onThemenliste?: () => void;
  onWaehlen: (wahl: Playlist | "demo") => void;
}) {
  return (
    <>
      {" "}
      {onThemenliste && (
        <div className="liste einzeln">
          <button type="button" className="neuliste" onClick={onThemenliste}>
            <span className="plus">
              <svg
                viewBox="0 0 24 24"
                width="28"
                height="28"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                aria-hidden
              >
                <path d="M12 3v18M3 12h18" />
              </svg>
            </span>
            <span>
              <b>Themenliste erstellen</b> <small>z. B. „Rock der 80er“</small>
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
