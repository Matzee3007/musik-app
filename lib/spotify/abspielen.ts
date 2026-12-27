import { SpotifyFehler, type Abruf } from "@/lib/spotify/abruf";

// Startet einen Song von vorn auf einem Spotify-Gerät, bei uns dem Player im Browser des Tisches.
export async function trackAbspielen(
  p: { deviceId: string; trackId: string; accessToken: string },
  abruf: Abruf = fetch,
): Promise<void> {
  const antwort = await abruf(
    `https://api.spotify.com/v1/me/player/play?device_id=${p.deviceId}`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${p.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        uris: [`spotify:track:${p.trackId}`],
        position_ms: 0,
      }),
    },
  );
  // Erfolg ist 204 ohne Inhalt, deshalb nicht jsonOderFehler.
  if (!antwort.ok) {
    const { error } = (await antwort.json().catch(() => ({}))) as {
      error?: { reason?: string };
    };
    throw new SpotifyFehler(
      antwort.status,
      `Spotify antwortet mit ${antwort.status}`,
      error?.reason,
    );
  }
}

const MELDUNGEN: Record<number, string> = {
  401: "Spotify-Anmeldung abgelaufen. Melde dich neu an.",
  404: "Spotify findet diesen Tisch nicht. Lade die Seite neu.",
  429: "Spotify nimmt gerade keine Anfragen mehr an. Versuch es später noch einmal.",
};

// Was der DJ liest, wenn ein Befehl an Spotify scheitert. Mit Nummer, damit sich die Ursache finden lässt.
export function abspielMeldung(fehler: unknown): string {
  if (!(fehler instanceof SpotifyFehler)) return "Spotify reagiert nicht.";
  const { status, grund } = fehler;
  const text = MELDUNGEN[status] ?? "Spotify spielt den Song nicht ab.";
  return `${text} (Fehler ${status}${grund ? `, ${grund}` : ""})`;
}
