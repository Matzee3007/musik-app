// Wie fetch. Tests setzen nachgebaute Spotify-Antworten ein.
export type Abruf = (url: string, init?: RequestInit) => Promise<Response>;

export class SpotifyFehler extends Error {
  constructor(
    public status: number,
    message: string,
    // Kennung von Spotify, z. B. PREMIUM_REQUIRED.
    public grund?: string,
  ) {
    super(message);
    this.name = "SpotifyFehler";
  }
}

export async function jsonOderFehler<T>(antwort: Response): Promise<T> {
  if (!antwort.ok) {
    throw new SpotifyFehler(
      antwort.status,
      `Spotify antwortet mit ${antwort.status}`,
    );
  }
  return (await antwort.json()) as T;
}

// Was Tests ersetzen: das Netz und das Warten.
export type Umgebung = {
  abruf?: Abruf;
  warten?: (ms: number) => Promise<void>;
};

const warteMs = (ms: number) =>
  new Promise<void>((fertig) => setTimeout(fertig, ms));

// Spotify lässt vorerst keine Anfragen mehr zu. Die Meldung ist für den DJ.
export class SpotifyBremst extends Error {
  constructor() {
    super(
      "Spotify nimmt gerade keine Anfragen mehr an. Versuch es später noch einmal.",
    );
    this.name = "SpotifyBremst";
  }
}

const TIMEOUT_MS = 15_000;
const WIEDERHOLUNGEN = 3;
const HOECHSTENS_WARTEN_S = 30;

// Für viele Anfragen hintereinander: Bei 429 so lange warten, wie Spotify verlangt, und nochmal versuchen. Ist das
// Kontingent erschöpft, hilft Warten nicht (developer.spotify.com, „Quotas & Rate Limits“).
export async function geduldigAbrufen(
  url: string,
  init: RequestInit,
  { abruf = fetch, warten = warteMs }: Umgebung = {},
): Promise<Response> {
  for (let versuch = 0; ; versuch++) {
    const antwort = await abruf(url, {
      ...init,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (antwort.status !== 429) return antwort;
    const { error } = (await antwort.json().catch(() => ({}))) as {
      error?: { reason?: string };
    };
    // Verschweigt der Browser den Header, sind 10 Sekunden eine vorsichtige Annahme.
    const sekunden = Number(antwort.headers.get("Retry-After")) || 10;
    if (
      error?.reason === "QUOTA_EXCEEDED" ||
      sekunden > HOECHSTENS_WARTEN_S ||
      versuch === WIEDERHOLUNGEN
    ) {
      throw new SpotifyBremst();
    }
    await warten(sekunden * 1000);
  }
}
