import {
  erscheinungsjahreLaden,
  ISRCS_JE_ANFRAGE,
  MusicBrainzBeschaeftigt,
} from "@/lib/musicbrainz";

// ISRC: Land (2 Buchstaben), Kennung (3 Zeichen), Jahr und Nummer (7 Ziffern). Alles andere wird
// abgelehnt, damit niemand über diese Route beliebige Suchen bei MusicBrainz stellt.
const ISRC = /^[A-Z]{2}[A-Z0-9]{3}\d{7}$/;

// GET /api/erscheinungsjahr?isrcs=A,B,… → { jahre: { A: 1975, B: null } }, höchstens ISRCS_JE_ANFRAGE.
// MusicBrainz verlangt einen eigenen User-Agent, deshalb fragt der Server statt des Browsers.
export async function GET(request: Request): Promise<Response> {
  const isrcs = (new URL(request.url).searchParams.get("isrcs") ?? "").split(
    ",",
  );
  if (isrcs.length > ISRCS_JE_ANFRAGE || !isrcs.every((i) => ISRC.test(i))) {
    return Response.json({ fehler: "keine gültigen ISRCs" }, { status: 400 });
  }
  try {
    return Response.json({ jahre: await erscheinungsjahreLaden(isrcs) });
  } catch (fehler) {
    if (fehler instanceof MusicBrainzBeschaeftigt) {
      return Response.json({ fehler: "beschäftigt" }, { status: 503 });
    }
    throw fehler;
  }
}
