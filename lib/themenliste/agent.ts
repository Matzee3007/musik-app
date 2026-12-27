// Der Agent hinter der Themenliste (ADR 0017): Das Modell übersetzt ein Thema in eine Suche, der Code führt sie aus.
import {
  GENRES,
  songsSuchen,
  vergleichstext,
  type Genre,
  type KatalogSong,
  type Suchfilter,
} from "./katalog.ts";
import { listeAus, MINDESTENS } from "./liste.ts";
import type { Chat, Nachricht } from "./ollama.ts";

// So oft bessert das Modell eine Suche selbst nach, bevor der DJ entscheidet.
export const VERSUCHE_HOECHSTENS = 4;

export type Vorschlag = {
  art: "liste" | "zu-wenige";
  filter: Suchfilter;
  treffer: number;
  songs: KatalogSong[];
};

export type Themengespraech = {
  // Ohne Rückmeldung der erste Vorschlag, danach ändert der DJ damit die letzte Suche.
  // Scheitert der Aufruf, bleibt das Gespräch auf dem Stand davor. signal bricht ab.
  vorschlagen(rueckmeldung?: string, signal?: AbortSignal): Promise<Vorschlag>;
};

const ANWEISUNG =
  "Du übersetzt das Thema eines DJs in eine Suche im Songkatalog. Rufe genau einmal suche_vorschlagen auf. " +
  "Nutze so wenige Filter wie möglich, nur solche, die das Thema verlangt. " +
  "Nennt das Thema einen Künstler oder eine Band, fülle interpreten und sonst nur, was das Thema ausdrücklich verlangt, " +
  "also weder genres noch laender. Bei Klassikern eines Künstlers entfallen von und bis. " +
  "Geht es um einen Gegenstand oder ein Gefühl, suche nur über Titelwörter und fülle dabei beide Sprachen. " +
  "Titelwörter sind Wörter, die wirklich in Songtiteln stehen, nie die Beschreibung des Themas: " +
  "Herkunft gehört in laender, Musikrichtung in genres, Zeit in von und bis. " +
  "Ein Jahrzehnt endet auf 9: 90er heißt von: 1990 und bis: 1999. " +
  "Verlangt das Thema ohne Künstler nur Klassiker oder bekannte Songs, nutze nur von: 1950 und bis: 2000, die bekanntesten kommen " +
  "ohnehin zuerst. " +
  "Gibt der DJ eine Rückmeldung, ändere die letzte Suche entsprechend und lass den Rest gleich.";

const texte = (description: string) => ({
  type: "array",
  items: { type: "string" },
  description,
});

const WERKZEUG = "suche_vorschlagen";
const WERKZEUGE = [
  {
    type: "function",
    function: {
      name: WERKZEUG,
      description:
        "Durchsucht den Songkatalog. Verschiedene Filter gelten gemeinsam (UND), mehrere Werte in einem Filter " +
        "als ODER. Schlägt dem DJ genau eine Suche vor.",
      parameters: {
        type: "object",
        properties: {
          interpreten: texte(
            "Künstler oder Bands mit vollem Namen, nur wenn der DJ sie nennt, z. B. Queen",
          ),
          genres: { type: "array", items: { type: "string", enum: GENRES } },
          laender: texte("Herkunft des Interpreten, z. B. DE, AT, GB, US"),
          sprachen: texte(
            "Sprache des Textes, z. B. de, en. Fehlt bei vielen Songs.",
          ),
          von: { type: "integer", description: "frühestes Jahr" },
          bis: { type: "integer", description: "spätestes Jahr" },
          titelwoerter_deutsch: texte(
            "ganze deutsche Wörter im Titel, z. B. Sonne, Sonnenschein",
          ),
          titelwoerter_englisch: texte(
            "dieselben Wörter auf Englisch, z. B. sun, sunshine. Immer beide Felder füllen.",
          ),
        },
      },
    },
  },
];

const LISTEN: Partial<Record<string, RegExp>> = {
  interpreten: /[\p{L}\p{N}]/u,
  genres: new RegExp(`^(${GENRES.join("|")})$`),
  laender: /^[A-Z]{2}$/,
  sprachen: /^[a-z]{2}$/,
  // Ohne Buchstaben oder Ziffer bliebe vom Titelwort nichts übrig, und die Suche träfe alle Songs.
  titelwoerter_deutsch: /[\p{L}\p{N}]/u,
  titelwoerter_englisch: /[\p{L}\p{N}]/u,
};

// Der DJ sieht die Suche. Nennt die KI von sich aus Interpreten, verrät sie Lösungen (ADR 0007). Ein Teil des Namens
// genügt: „Grönemeyer“ für Herbert Grönemeyer.
function genannt(name: string, gesagt: string): boolean {
  const worte = (text: string) => vergleichstext(text).trim().split(" ");
  // Auch im Genitiv: „Drakes Klassiker“.
  const text = worte(gesagt).flatMap((w) => [w, w.replace(/s$/, "")]);
  const teile = worte(name);
  return (
    teile.some(
      (w) => !["the", "die", "der", "and"].includes(w) && text.includes(w),
    ) ||
    // „AC/DC“ und „ACDC“: benachbarte Wörter zusammen verglichen.
    worte(gesagt).some((_, i, alle) =>
      [1, 2, 3, 4].some(
        (n) => alle.slice(i, i + n).join("") === teile.join(""),
      ),
    )
  );
}

// Das Modell kann alles Mögliche schicken. Liefert den geprüften Filter oder als Text, was falsch ist.
function filterPruefen(
  antwort: Nachricht,
  gesagt: string,
): Suchfilter | string {
  const ruf = antwort.tool_calls?.[0]?.function;
  if (ruf?.name !== WERKZEUG) return `Rufe das Werkzeug ${WERKZEUG} auf.`;
  const eingabe = ruf.arguments;
  if (typeof eingabe !== "object" || eingabe === null) {
    return "Gib mindestens einen Filter an.";
  }
  const filter: Record<string, unknown> = {};
  for (const [name, roh] of Object.entries(eingabe)) {
    // Das Modell schickt einen einzelnen Wert manchmal ohne Liste.
    const wert = LISTEN[name] && typeof roh === "string" ? [roh] : roh;
    // Ein leerer Filter schränkt nicht ein.
    if (wert === null || (Array.isArray(wert) && wert.length === 0)) continue;
    const muster = LISTEN[name];
    const gueltig = muster
      ? Array.isArray(wert) &&
        wert.every((w) => typeof w === "string" && muster.test(w))
      : (name === "von" || name === "bis") &&
        /^\d{4}$/.test(JSON.stringify(wert));
    if (!gueltig) {
      return `Der Filter ${name} ist ungültig: ${JSON.stringify(wert)}.`;
    }
    // Alle Genres aufzuzählen schränkt nicht ein und verliert Songs ohne Genre.
    if (name === "genres" && new Set(wert as string[]).size === GENRES.length) {
      continue;
    }
    filter[name] = wert;
  }
  const { von, bis, interpreten } = filter as Suchfilter;
  const fremd = interpreten?.find((name) => !genannt(name, gesagt));
  if (fremd) {
    return `${fremd} nennt der DJ nicht. Suche ohne interpreten.`;
  }
  // „Klassiker“ macht das Modell trotz Anweisung zu 1950 bis 2000, dann fehlte Drake ganz.
  if (
    interpreten &&
    bis === 2000 &&
    (von ?? 1950) === 1950 &&
    !gesagt.includes("2000")
  ) {
    delete filter.von;
    delete filter.bis;
  }
  if (von && bis && von > bis)
    return "Der Zeitraum ist ungültig: von liegt nach bis.";
  return Object.keys(filter).length > 0
    ? filter
    : "Gib mindestens einen Filter an.";
}

const HERKUNFT = ["laender", "sprachen"] as const;
const TITELWOERTER = ["titelwoerter_deutsch", "titelwoerter_englisch"] as const;
type Namen = typeof HERKUNFT | typeof TITELWOERTER;

const hat = (filter: Suchfilter, namen: Namen) =>
  namen.some((name) => filter[name]);

// Beim Nachbessern gilt weiter, was die erste Suche verlangt. Sonst würde aus „Deutschpop“ beliebige Musik.
// Nur Herkunft und Titelwörter dürfen sich ändern, wenn die erste Suche sie hatte. Neue Filter fänden nur weniger.
function nachbessern(erste: Suchfilter, neu: Suchfilter): Suchfilter {
  const quelle = (namen: Namen) =>
    hat(erste, namen) && hat(neu, namen) ? neu : erste;
  const { laender, sprachen } = quelle(HERKUNFT);
  const { titelwoerter_deutsch, titelwoerter_englisch } = quelle(TITELWOERTER);
  return {
    ...erste,
    laender,
    sprachen,
    titelwoerter_deutsch,
    titelwoerter_englisch,
  };
}

// Sagt dem Modell, was es noch ändern darf.
function hinweis(erste: Suchfilter): string {
  const herkunft = hat(erste, HERKUNFT)
    ? " Suche die Herkunft über laender statt sprachen oder umgekehrt. Die Herkunft darf nicht wegfallen."
    : "";
  const titelwoerter = hat(erste, TITELWOERTER)
    ? " Nimm mehr oder andere Titelwörter, die zum Thema passen."
    : "";
  return `${herkunft}${titelwoerter} Alle anderen Filter bleiben gleich.`;
}

export function themengespraech(p: {
  thema: string;
  katalog: readonly KatalogSong[];
  chat: Chat;
  // Nach jedem Versuch des Modells, mit der Eingabe und der Zahl der Songs.
  onVersuch?: (filter: unknown, songs: number) => void;
}): Themengespraech {
  const { thema, katalog, chat, onVersuch = () => {} } = p;
  const nachrichten: Nachricht[] = [
    { role: "system", content: ANWEISUNG },
    { role: "user", content: `Thema: ${thema}` },
  ];
  let gesehen: Suchfilter = {};
  // Alles, was der DJ geschrieben hat.
  let gesagt = thema;
  return {
    async vorschlagen(rueckmeldung, signal) {
      const davor = nachrichten.length;
      try {
        if (rueckmeldung) {
          gesagt += ` ${rueckmeldung}`;
          // Der Code hat die Suche des Modells vielleicht ergänzt, das Modell kennt sonst nur seine eigene.
          const suche =
            Object.keys(gesehen).length > 0
              ? `Der DJ sah diese Suche: ${JSON.stringify(gesehen)}. `
              : "";
          nachrichten.push({
            role: "user",
            content: `${suche}Rückmeldung des DJs: ${rueckmeldung}`,
          });
        }
        let vorschlag: Vorschlag = {
          art: "zu-wenige",
          filter: {},
          treffer: 0,
          songs: [],
        };
        let erste: Suchfilter | undefined;
        const gesucht = new Set<string>();
        for (let versuch = 1; versuch <= VERSUCHE_HOECHSTENS; versuch++) {
          signal?.throwIfAborted();
          const antwort = await chat(nachrichten, WERKZEUGE, signal);
          nachrichten.push(antwort);
          const geprueft = filterPruefen(antwort, gesagt);
          if (typeof geprueft === "string") {
            onVersuch(antwort.tool_calls?.[0]?.function.arguments, 0);
            nachrichten.push({
              role: "tool",
              tool_name: WERKZEUG,
              content: geprueft,
            });
            continue;
          }
          erste ??= geprueft;
          const filter = nachbessern(erste, geprueft);
          // Verglichen wird, was das Modell selbst schickt: Eine vom Code ergänzte Suche ist noch keine Wiederholung.
          const suche = JSON.stringify(Object.entries(geprueft).sort());
          const wiederholt = gesucht.has(suche);
          gesucht.add(suche);
          const treffer = songsSuchen(katalog, filter);
          const songs = listeAus(treffer, filter);
          const genug = songs.length >= MINDESTENS;
          onVersuch(filter, songs.length);
          if (songs.length >= vorschlag.songs.length) {
            vorschlag = {
              art: genug ? "liste" : "zu-wenige",
              filter,
              treffer: treffer.length,
              songs,
            };
          }
          nachrichten.push({
            role: "tool",
            tool_name: WERKZEUG,
            content: genug
              ? `${treffer.length} Treffer. Warte auf den DJ.`
              : `Nur ${songs.length} Songs, mindestens ${MINDESTENS} sind nötig.` +
                hinweis(erste),
          });
          const aenderbar = hat(erste, HERKUNFT) || hat(erste, TITELWOERTER);
          if (genug || wiederholt || !aenderbar) break;
        }
        gesehen = vorschlag.filter;
        return vorschlag;
      } catch (fehler) {
        // Sonst sähe das Modell beim neuen Versuch dieselbe Rückmeldung doppelt.
        nachrichten.length = davor;
        throw fehler;
      }
    },
  };
}

// Verlangt die Suche nur Künstler und höchstens einen Zeitraum? Dann kann auch die Spotify-Suche sie beantworten.
export function nurKuenstler(filter: Suchfilter): boolean {
  const { genres, laender, sprachen } = filter;
  return (
    !!filter.interpreten?.length &&
    !hat(filter, TITELWOERTER) &&
    [genres, laender, sprachen].every((werte) => !werte?.length)
  );
}

// Hat der Songkatalog zu einem der genannten Künstler zu wenige Songs? Dann hilft die Spotify-Suche. Je Künstler gezählt,
// sonst bestünde „Queen und Grönemeyer“ fast nur aus Queen.
export function kuenstlerFehlt(
  katalog: readonly KatalogSong[],
  filter: Suchfilter,
): boolean {
  return (
    nurKuenstler(filter) &&
    filter.interpreten!.some(
      (name) =>
        songsSuchen(katalog, { ...filter, interpreten: [name] }).length <
        MINDESTENS,
    )
  );
}

const GENRE_NAMEN: Record<Genre, string> = {
  rock: "Rock",
  pop: "Pop",
  hiphop: "Hip-Hop",
  elektro: "Elektro",
  metal: "Metal",
  schlager: "Schlager",
  soul: "Soul",
  punk: "Punk",
  reggae: "Reggae",
  country: "Country",
  disco: "Disco",
  rnb: "R&B",
};
const land = new Intl.DisplayNames("de", { type: "region" });
const sprache = new Intl.DisplayNames("de", { type: "language" });

function zeitraum({ von, bis }: Suchfilter): string {
  if (von && bis) return von === bis ? `${von}` : `${von} bis ${bis}`;
  if (von) return `ab ${von}`;
  return bis ? `bis ${bis}` : "";
}

// Die Suche in Worten, z. B. „Rock, 1980 bis 1989“. Ohne Filter leer.
export function suchText(filter: Suchfilter): string {
  const oder = (werte: readonly string[] | undefined, davor = "") =>
    werte?.length ? davor + werte.join(" oder ") : "";
  const titelwoerter = [
    ...(filter.titelwoerter_deutsch ?? []),
    ...(filter.titelwoerter_englisch ?? []),
  ];
  return [
    oder(filter.interpreten, "Songs von "),
    oder(filter.genres?.map((g) => GENRE_NAMEN[g])),
    oder(filter.laender?.map((l) => land.of(l) ?? l)),
    oder(filter.sprachen?.map((s) => (sprache.of(s) ?? s).toLowerCase())),
    zeitraum(filter),
    oder(
      titelwoerter.map((w) => `„${w}“`),
      "im Titel ",
    ),
  ]
    .filter((teil) => teil !== "")
    .join(", ");
}

// Was der DJ vor der Freigabe sieht: Filter und Zahlen, nie Titel oder Interpreten (ADR 0007).
export function vorschlagText(vorschlag: Vorschlag): string {
  const { art, filter, treffer, songs } = vorschlag;
  const suche = suchText(filter);
  if (suche === "") return "keine brauchbare Suche gefunden";
  const zahlen =
    art === "liste"
      ? `${songs.length} Songs auf der Liste`
      : `nur ${songs.length} Songs, mindestens ${MINDESTENS} sind nötig`;
  return `${suche}: ${treffer.toLocaleString("de-DE")} Treffer, ${zahlen}`;
}
