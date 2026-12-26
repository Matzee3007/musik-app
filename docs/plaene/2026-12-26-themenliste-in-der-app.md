---
titel: "Plan: Themenliste B, „Themenliste erstellen“ in der App"
status: abgeschlossen
erstellt: 2026-12-26
tags: [plan, phase-4, themenliste, spotify, oberflaeche]
---

# Plan: Themenliste B, „Themenliste erstellen“ in der App

**Ziel:** Der DJ nennt in der App ein Thema, bestätigt die Suche und bekommt eine Spotify-Playlist mit 30 bis
100 Songs, mit der er sofort spielen kann.

**Vorgehen:** Der Agent aus Plan A läuft im Browser und fragt Ollama direkt. Den Songkatalog liefert eine API-Route
vom Mac. Nach „Passt“ sucht Code jeden Song bei Spotify, lässt für fehlende die nächsten Treffer nachrücken und legt die
Playlist an. Danach geht es mit dem normalen Vorbereiten weiter.

**Technik:** TypeScript, Next.js 16.5 (Route Handler), React, Spotify Web API, Ollama, Vitest. Keine neue Abhängigkeit.

**Anforderung:** [[0017-themenliste-mit-lokalem-agenten|ADR 0017]], Mock
`docs/plaene/2026-12-26-themenliste-erstellen/mock.html`: Seiten aus Variante A, Eingabefeld links wie in Variante C.

**Versuch (2026-12-26): trägt, aber die Playlist wird nicht privat.** Mit dem Recht `playlist-modify-private` klappten
Anlegen und Hinzufügen (Status 201). Die Playlist erscheint in `GET /me/playlists` als eigene, ihre drei Songs lassen
sich lesen, die Songzahl in der Liste stimmt erst nach einigen Sekunden. Trotz `public: false` meldet Spotify
`public: true`, auch nach `PUT /playlists/{id}` mit Status 200. In der Spotify-Community ist das seit Jahren bekannt. Das
Cover war bei drei Songs das Album-Cover eines Songs. 20 Suchen mit 100 ms Pause dauerten 20 s, allerdings in einem
Hintergrund-Tab, den Chrome vermutlich bremst. Die Beschreibung der Playlist liefert `GET /me/playlists` mit. Entscheidung des Entwicklers:
öffentlich akzeptieren, statt des Covers nur den Anfangsbuchstaben zeigen.

**Schon gemessen (2026-12-26):** Spotify fand 184 von 192 Songs aus fünf Themen (96 %), 183 davon mit der ersten Suche.
„Deutschpop der 90er“ blieb mit 31 von 32 knapp über der Grenze. Ollama erlaubt Anfragen von `http://127.0.0.1:3000`.

## Feste Vorgaben

- Höchstens 100 Songs, höchstens 5 je Interpret, die bekanntesten zuerst. **Unter 30 gefundenen Songs entsteht keine
  Playlist.** Fehlt ein Song bei Spotify, rückt der nächste Treffer nach.
- Vor dem Spiel zeigt die App nie Titel oder Interpreten einer Themenliste
  ([[0007-keine-songliste-vor-dem-spiel|ADR 0007]]), auch nicht ihr Cover, denn es zeigt Album-Cover aus der Liste.
- Das Modell sieht nur Thema, Rückmeldungen und Trefferzahlen, nie Spotify-Daten. `lib/themenliste/` importiert aus
  `lib/spotify/` höchstens den Typ `Abruf`.
- Spotify-Token bleiben im Browser, nie in `app/api/` (`REVIEW.md`).
- „Themenliste erstellen“ erscheint nur unter `127.0.0.1` und nur, wenn Songkatalog und Ollama erreichbar sind. Auf Vercel
  fragt die App Ollama gar nicht erst an.
- Links in der Aktionsspalte stehen Satz, Eingabefeld und Knöpfe, rechts nur Inhalt, genau ein gefüllter Hauptknopf
  ([[0015-gestaltung-aktionsspalte|ADR 0015]]).
- Dateien in `lib/themenliste/`, die ein Skript startet, importieren einander relativ mit Endung (`./katalog.ts`).
- Vor jedem Commit mit Code: `bash checks.sh` endet mit Exit-Code 0.

## Prüf-Schwerpunkte

- Spotify findet nur 29 Songs: keine Playlist, der DJ sieht die Zahl und ändert das Thema (Aufgaben 3 und 8).
- Das Hinzufügen der Songs scheitert nach dem Anlegen: „Nochmal versuchen“ füllt dieselbe Playlist, es entsteht keine
  zweite (Aufgabe 8).
- Der DJ klickt „Abbrechen“, während Modell oder Spotify noch arbeiten: Das späte Ergebnis ändert nichts mehr, und es
  entsteht keine Playlist (Aufgaben 3 und 8).
- Spotify liefert zuerst eine Live-Fassung oder einen Remix: Die normale Fassung gewinnt, sonst stimmt das
  Erscheinungsjahr nicht (Aufgabe 2).
- **Bestehende Anmeldungen (Reifegrad):** Ein schon gespeichertes Token ohne das neue Recht spielt weiter. Erst
  „Themenliste erstellen“ verlangt eine neue Anmeldung (Aufgaben 1 und 9).
- **Ollama aus oder Modell fehlt:** Meldung mit dem, was hilft, das Thema bleibt im Feld (Aufgabe 8).
- **Spotify bremst (429):** warten und wiederholen, bei erschöpftem Kontingent mit Meldung aufhören (Aufgabe 2).
- **Netz weg oder Zeitlimit:** „Keine Verbindung“, „Nochmal versuchen“ geht weiter (Aufgabe 8).
- **Unsichtbar, keine Lösungen für den DJ:** Der Test liest in jedem Zustand den ganzen Seitentext und findet weder Titel
  noch Interpreten (Aufgabe 8).
- **Unsichtbar, keine Spotify-Daten an die KI:** Der Test liest alle Anfragen an das Modell nach einem ganzen Durchlauf
  mit Rückmeldung und findet weder Track-ID noch Playlist-ID, Titel oder Interpreten (Aufgabe 8).
- **Unsichtbar, das Cover verrät nichts:** Der Test gibt einer Themenliste ein Cover und verlangt `cover: null`
  (Aufgabe 4).
- **Unsichtbar, die App verlangt „privat“:** Der Test liest die Anfrage an Spotify und verlangt `public: false`, auch
  wenn Spotify es derzeit nicht umsetzt (Aufgabe 4).

## Fremde Dienste

| Dienst | Timeout | Bei Ausfall | Grenze des Tarifs | Wiederholung | Bedingungen |
|---|---|---|---|---|---|
| Spotify Suche | 15 s | Meldung, „Nochmal versuchen“ | Rate Limit und ein Kontingent je Entwicklerkonto, beide Zahlen unveröffentlicht. Bei `QUOTA_EXCEEDED` kann die Sperre lang dauern | sicher (nur Lesen), bei 429 bis zu 3-mal nach `Retry-After` | Spiele sind laut Developer Policy verboten, bewusst in Kauf genommen ([[0009-spotify-regeln-bewusst-privat\|ADR 0009]]) |
| Spotify Playlist anlegen | 15 s | Meldung, „Nochmal versuchen“ | höchstens 100 Songs je Anfrage | bei 429 sicher, das Setzen der Songs immer. Geht beim Erstellen die Antwort verloren, kann eine leere Playlist übrig bleiben | wie oben |
| Ollama (lokal) | 120 s je Antwort | Meldung mit Hilfe | Arbeitsspeicher | keine | läuft auf dem eigenen Mac |

## Dateien

| Datei | Aufgabe |
|---|---|
| `lib/spotify/pkce.ts`, `token.ts`, `sitzung.ts` | neues Recht erbitten und merken, was der DJ erlaubt hat |
| `lib/spotify/abruf.ts` | Zeitlimit und geduldige Wiederholung bei 429 |
| `lib/spotify/song-suche.ts` (neu) | zu Titel und Interpret die passende Track-ID finden |
| `lib/spotify/playlist-anlegen.ts` (neu) | Playlist erstellen und füllen |
| `lib/spotify/playlists.ts` | Themenlisten erkennen und ihr Cover weglassen |
| `lib/themenliste/auffuellen.ts` (neu) | Treffer der Reihe nach suchen, nachrücken lassen, Grenzen einhalten |
| `lib/themenliste/verfuegbar.ts` (neu) | prüfen, ob Themenlisten hier gehen, Katalog laden |
| `lib/themenliste/liste.ts`, `agent.ts` | Grenze je Interpret und Suchtext einzeln nutzbar machen |
| `app/api/songkatalog/route.ts` (neu) | den Songkatalog vom Mac ausliefern |
| `app/ui/themenliste-ansicht.tsx` (neu) | alle Seiten des Ablaufs |
| `app/ui/aktionsspalte.tsx`, `playlist-auswahl.tsx`, `start.tsx` | Eingabefeld, Eintrag, Einbau |

### Aufgabe 1: Neues Spotify-Recht

**Dateien:** Ändern: `lib/spotify/pkce.ts`, `lib/spotify/token.ts`, `lib/spotify/sitzung.ts` · Test:
`__tests__/lib/spotify/{pkce,token,sitzung}.test.ts`

**Liefert:** `Token` bekommt `rechte?: string` (Feld `scope` der Antwort).
`darfPlaylistAnlegen(token: Token): boolean` in `lib/spotify/token.ts`.

- [x] **Schritt 1: Fehlschlagende Tests**
  - `anmeldeUrl` enthält `playlist-modify-private`, nicht `playlist-modify-public`.
  - `codeTauschen` übernimmt `scope: "streaming playlist-modify-private"` als `rechte`.
  - `gueltigesToken` behält beim Erneuern die alten `rechte`, wenn Spotify kein `scope` schickt.
  - `darfPlaylistAnlegen`: mit dem Recht `true`, ohne das Recht `false`, ohne Feld `rechte` (altes Token) `false`.
- [x] **Schritt 2:** `npx vitest run __tests__/lib/spotify` → die neuen Tests schlagen fehl
- [x] **Schritt 3:** umsetzen
- [x] **Schritt 4:** `npx vitest run __tests__/lib/spotify` → PASS
- [x] **Schritt 5:** `bash checks.sh`, Commit `Request permission to create private playlists`

### Aufgabe 2: Einen Song bei Spotify finden

**Dateien:** Ändern: `lib/spotify/abruf.ts` · Neu: `lib/spotify/song-suche.ts` · Test:
`__tests__/lib/spotify/{abruf,song-suche}.test.ts`

**Liefert:**

```ts
// lib/spotify/abruf.ts
export type Umgebung = { abruf?: Abruf; warten?: (ms: number) => Promise<void> };
export class SpotifyBremst extends Error {} // Meldung für den DJ
export function geduldigAbrufen(url: string, init: RequestInit, u?: Umgebung): Promise<Response>;
// lib/spotify/song-suche.ts, liefert die Track-ID
export function songSuchen(song: { titel: string; interpreten: string[] }, accessToken: string,
  u?: Umgebung): Promise<string | null>;
```

- [x] **Schritt 1: Fehlschlagende Tests für `geduldigAbrufen`**
  - 429 mit `Retry-After: 2`, dann 200: wartet 2.000 ms und liefert die zweite Antwort. Ohne den Header 10.000 ms.
  - Viermal 429: `SpotifyBremst` nach 3 Wiederholungen.
  - 429 mit `{"error":{"reason":"QUOTA_EXCEEDED"}}` oder `Retry-After: 31`: sofort `SpotifyBremst`, ohne zu warten,
    Meldung „Spotify nimmt gerade keine Anfragen mehr an. Versuch es später noch einmal.“
  - Jede Anfrage trägt ein `signal` (Zeitlimit 15 s).
- [x] **Schritt 2: Fehlschlagende Tests für `songSuchen`**
  - fragt `/v1/search` mit `type=track`, `limit=10`, `market=from_token` und
    `q=track:"Under Pressure" artist:"Queen"`, Anführungszeichen aus dem Titel entfernt
  - „Under Pressure - Remastered 2011“ von „Queen“ passt zu „Under Pressure“, „Beyoncé“ zu „Beyonce“, „The Cars“ zu „Cars“
  - es genügt, wenn einer der Interpreten übereinstimmt; derselbe Titel von jemand anderem ergibt `null`
  - `is_playable: false` wird übergangen
  - steht „Creep - Live“ vor „Creep“, gewinnt „Creep“. Gibt es nur „Creep - Live“, wird es genommen. Ebenso bei
    `remix`, `karaoke`, `instrumental`, `acoustic`
- [x] **Schritt 3:** `npx vitest run __tests__/lib/spotify` → neue Tests schlagen fehl
- [x] **Schritt 4:** umsetzen. Vergleichsform: ohne Akzente, klein, `&` wie `and`, ohne Klammerzusatz, ohne alles ab
  ` - `, ohne `the` am Anfang, nur Buchstaben und Ziffern
- [x] **Schritt 5:** Tests → PASS, `bash checks.sh`, Commit `Find catalog songs on Spotify`

### Aufgabe 3: Nachrücken bis 100

**Dateien:** Ändern: `lib/themenliste/liste.ts` · Neu: `lib/themenliste/auffuellen.ts` · Test:
`__tests__/lib/themenliste/{liste,auffuellen}.test.ts`

**Nutzt:** `HOECHSTENS`, `JE_INTERPRET`, `listeAus` aus `liste.ts`; `songSuchen` kommt als Parameter herein.

**Liefert:**

```ts
export const GESUCHT_HOECHSTENS = 150; // schont das Kontingent
export const PAUSE_MS = 100;           // zwischen zwei Suchen
// null: abgebrochen
export function auffuellen(p: {
  treffer: readonly KatalogSong[];
  suchen: (song: KatalogSong) => Promise<string | null>;
  onFortschritt?: (gefunden: number, ziel: number) => void;
  abgebrochen?: () => boolean;
  warten?: (ms: number) => Promise<void>;
}): Promise<{ trackIds: string[]; nichtGefunden: number } | null>;
```

- [x] **Schritt 1: Fehlschlagende Tests**
  - 110 Treffer, die ersten 4 fehlen bei Spotify: 100 IDs, `nichtGefunden` 4, die Songs 101 bis 104 rücken nach
  - 40 Treffer, 11 fehlen: 29 IDs (die Grenze prüft die Ansicht)
  - 7 Songs eines Interpreten, der erste fehlt: 5 IDs von ihm, der fehlende zählt nicht mit
  - zwei Katalogsongs mit derselben Track-ID: die ID steht einmal in der Liste, der nächste Treffer rückt nach
  - 400 Treffer, keiner bei Spotify: genau 150 Suchen
  - `abgebrochen` wird nach dem 10. Song wahr: `null`, keine 11. Suche
  - `onFortschritt` meldet zuletzt `(100, 100)`, `ziel` ist die Länge von `listeAus(treffer)`
- [x] **Schritt 2:** `npx vitest run __tests__/lib/themenliste` → neue Tests schlagen fehl
- [x] **Schritt 3:** umsetzen. Die Zählung je Interpret aus `listeAus` herauslösen und in beiden nutzen
- [x] **Schritt 4:** Tests → PASS, `bash checks.sh`, Commit `Fill theme lists with songs available on Spotify`

### Aufgabe 4: Playlist anlegen

**Dateien:** Neu: `lib/spotify/playlist-anlegen.ts` · Ändern: `lib/spotify/playlists.ts` · Test:
`__tests__/lib/spotify/{playlist-anlegen,playlists}.test.ts`

**Nutzt:** `geduldigAbrufen`, `Umgebung` (Aufgabe 2)

**Liefert:**

```ts
// lib/spotify/playlists.ts
export const THEMENLISTE_BESCHREIBUNG = "Themenliste aus Musik-Bingo";
// lib/spotify/playlist-anlegen.ts
export function playlistErstellen(name: string, accessToken: string, u?: Umgebung): Promise<string>; // Playlist-ID
export function songsSetzen(playlistId: string, trackIds: string[], accessToken: string, u?: Umgebung): Promise<void>;
```

- [x] **Schritt 1: Fehlschlagende Tests**
  - `POST /v1/me/playlists` mit `name`, `public: false` und `description: "Themenliste aus Musik-Bingo"`
  - ein Name mit 120 Zeichen wird auf 100 gekürzt
  - `PUT /v1/playlists/p1/items` (ersetzt den Inhalt, eine Wiederholung verdoppelt nichts) mit `uris: ["spotify:track:t1", …]`, 100 Songs in einer Anfrage
  - 403 ergibt `SpotifyFehler` mit `status` 403
  - `eigenePlaylists`: eine Playlist mit dieser Beschreibung bekommt `cover: null`, jede andere behält ihr Cover
- [x] **Schritt 2:** Tests schlagen fehl
- [x] **Schritt 3:** umsetzen
- [x] **Schritt 4:** Tests → PASS, `bash checks.sh`, Commit `Create Spotify playlists for theme lists`

### Aufgabe 5: Songkatalog ausliefern, Verfügbarkeit prüfen

**Dateien:** Neu: `app/api/songkatalog/route.ts`, `lib/themenliste/verfuegbar.ts` · Test:
`__tests__/api/songkatalog.test.ts`, `__tests__/lib/themenliste/verfuegbar.test.ts`

**Liefert:** `GET /api/songkatalog`,
`themenlisteVerfuegbar(hostname: string, abruf?: Abruf): Promise<boolean>`,
`katalogLaden(abruf?: Abruf): Promise<KatalogSong[]>`

- [x] **Schritt 1: Fehlschlagende Tests**
  - Route: Datei vorhanden → 200 mit ihrem Inhalt als `application/json`; Datei fehlt → 404
  - `themenlisteVerfuegbar("musik-bingo.vercel.app")` ist `false` und stellt **keine** Anfrage
  - `127.0.0.1`: `true`, wenn `HEAD /api/songkatalog` und `GET http://127.0.0.1:11434/api/tags` gelingen, `false` bei
    404 oder Netzfehler einer der beiden. Zeitlimit je Anfrage 2 s
  - `katalogLaden` wirft bei 404 „Der Songkatalog fehlt. Lade ihn mit: npm run songkatalog“
- [x] **Schritt 2:** Tests schlagen fehl
- [x] **Schritt 3:** umsetzen. Die Route liest `daten/songkatalog.json` ab `process.cwd()` und ruft vorher
  `await connection()` aus `next/server` auf, sonst könnte der Build die Antwort einfrieren
  (`node_modules/next/dist/docs/app/getting-started/route-handlers.md`)
- [x] **Schritt 4:** Tests → PASS, `bash checks.sh`, Commit `Serve song catalog to the local app`

### Aufgabe 6: Suche als Text

**Dateien:** Ändern: `lib/themenliste/agent.ts` · Test: `__tests__/lib/themenliste/agent.test.ts`

**Liefert:** `suchText(filter: Suchfilter): string`, leer ohne Filter. Länder stehen ohne „aus“ davor, z. B. „Rock,
Vereinigtes Königreich, 1980 bis 1989“ (Entscheidung des Entwicklers vom 2026-12-26). `vorschlagText` nutzt sie.

- [x] **Schritt 1: Fehlschlagender Test:** `suchText({ genres: ["pop"], sprachen: ["de"], von: 1990, bis: 1999 })` ergibt
  `"Pop, deutsch, 1990 bis 1999"`. Der bestehende Test zu `vorschlagText` erwartet statt „Sprache Deutsch“ jetzt „deutsch“
- [x] **Schritt 2:** Test schlägt fehl
- [x] **Schritt 3:** umsetzen
- [x] **Schritt 4:** Tests → PASS, `bash checks.sh`, Commit `Expose search description for the app`

### Aufgabe 7: Eintrag und Eingabefeld

**Dateien:** Ändern: `app/ui/aktionsspalte.tsx`, `app/ui/playlist-auswahl.tsx` · Test:
`__tests__/ui/{aktionsspalte,playlist-auswahl}.test.tsx`

**Liefert:**

```ts
export function Eingabe(p: { label: string; wert: string; platzhalter?: string;
  onAendern: (wert: string) => void; onEnter: () => void }): React.ReactNode; // aktionsspalte.tsx, höchstens 80 Zeichen
// PlaylistAuswahl bekommt: onThemenliste?: () => void  (fehlt sie, sieht die Auswahl aus wie heute)
```

- [x] **Schritt 1: Fehlschlagende Tests**
  - `Eingabe`: über das Label erreichbar, Enter ruft `onEnter`
  - ohne `onThemenliste` gibt es keinen Knopf „Themenliste erstellen“
  - mit `onThemenliste` steht er als erste Zeile, auch bei leerer Playlist-Liste. Wählen und „Weiter“ ruft
    `onThemenliste`, nicht `onWaehlen`. Eine danach gewählte Playlist hebt ihn auf
- [x] **Schritt 2:** Tests schlagen fehl
- [x] **Schritt 3:** umsetzen, Zeile wie im Mock (Pluszeichen, „Nenne ein Thema, z. B. „Rock der 80er““)
- [x] **Schritt 4:** Tests → PASS, `bash checks.sh`, Commit `Add theme list entry to playlist selection`

### Aufgabe 8: Der Ablauf

**Dateien:** Neu: `app/ui/themenliste-ansicht.tsx` · Test: `__tests__/ui/themenliste-ansicht.test.tsx`

**Nutzt:** `themengespraech`, `suchText`, `songsSuchen`, `auffuellen`, `songSuchen`, `playlistErstellen`,
`songsSetzen`, `katalogLaden`, `Eingabe`

**Liefert:**

```ts
export default function ThemenlisteAnsicht(p: {
  tokenHolen: () => Promise<string>;     // frisches Access-Token
  onFertig: (playlist: Playlist) => void;
  onZurueck: () => void;
  chat?: Chat; umgebung?: Umgebung; // für Tests
}): React.ReactNode;
```

| Zustand | Links | Rechts |
|---|---|---|
| Eingabe | Feld „Dein Thema“, **Songs suchen**, Zurück | „Welches Thema?“, Beispiele: Rock der 80er, Songs über Regen, Hip-Hop, All Time Klassiker |
| Sucht | **Passt** (aus), Abbrechen | Thema, laufender Balken ohne Prozent, Sekunden, ab dem 2. Versuch „Noch zu wenige Songs“ |
| Vorschlag | **Passt**, Feld „Was soll sich ändern?“, Neu suchen, Anderes Thema | Suchtext groß, „1.623 Songs“, „Die 100 bekanntesten kommen in die Liste.“ |
| Zu wenige | Feld „Was soll sich ändern?“, **Neu suchen**, Anderes Thema | Suchtext, „Nur 28 Songs, mindestens 30 sind nötig“ |
| Anlegen | **Songs vorbereiten** (aus), Abbrechen (nur bis zum Erstellen der Playlist) | „64 von 100 Songs bei Spotify gefunden“ mit Balken |
| Fertig | **Songs vorbereiten** | Zahl der Songs, „Schau dir die Playlist in Spotify nicht an, sonst kennst du die Lösungen.“ |
| Fehler | **Nochmal versuchen**, Anderes Thema | Meldung |

Die Playlist heißt wie das Thema, nach einer Rückmeldung wie der Suchtext („Rock, 1980 bis 1989“).

- [x] **Schritt 1: Fehlschlagende Tests** (nachgebautes Modell und Spotify, Songs mit Titel `Geheimtitel` und Interpret
  `Geheimband`)
  - ganzer Weg: Thema → Vorschlag → „Passt“ → Fertig → `onFertig` mit ID, Name und Zahl der Songs
  - Rückmeldung „Nur die 80er“ geht an dasselbe Gespräch, die Playlist heißt danach wie der Suchtext
  - Spotify findet nur 29: „Nur 29 Songs bei Spotify, mindestens 30 sind nötig“, keine Anfrage an `/me/playlists`
  - „Abbrechen“ während der Suche und während des Auffüllens: zurück zur Eingabe, späte Antworten ändern nichts, keine
    Anfrage an `/me/playlists`
  - `songsSetzen` scheitert einmal: „Nochmal versuchen“ füllt dieselbe Playlist-ID, `/me/playlists` wird nur einmal
    aufgerufen
  - `OllamaFehler` und `SpotifyBremst` zeigen ihre Meldung, `TypeError` und `TimeoutError` „Keine Verbindung. Prüfe das
    Internet und versuch es nochmal.“ Das Thema bleibt erhalten
  - in jedem Zustand enthält `document.body.textContent` weder `Geheimtitel` noch `Geheimband`
  - alle Anfragen ans Modell enthalten weder Track-ID, Playlist-ID, `Geheimtitel` noch `Geheimband`
- [x] **Schritt 2:** Tests schlagen fehl
- [x] **Schritt 3:** umsetzen. Modell und Spotify starten nur aus Klicks, nie aus einem Effekt, sonst liefe im Dev-Modus
  alles doppelt
- [x] **Schritt 4:** Tests → PASS, `bash checks.sh`, Commit `Add theme list flow`

### Aufgabe 9: Einbau in den Start

**Dateien:** Ändern: `app/ui/start.tsx` · Test: `__tests__/ui/start.test.tsx`

**Nutzt:** `themenlisteVerfuegbar`, `darfPlaylistAnlegen`, `ThemenlisteAnsicht`, `anmeldungStarten`

- [x] **Schritt 1: Fehlschlagende Tests**
  - nicht verfügbar: kein Eintrag; verfügbar: Eintrag da
  - Token mit Recht: „Weiter“ öffnet die Themeneingabe, der Raum bleibt verbunden (derselbe Kanal)
  - altes Token ohne `rechte`: Playlists und Vorbereiten gehen wie bisher. „Weiter“ beim Eintrag zeigt „Die App braucht
    einmalig dein Okay, Playlists anzulegen.“ (ohne „private“, Spotify legt sie öffentlich an) mit dem Hauptknopf „Neu anmelden“
  - `onFertig` öffnet das Vorbereiten dieser Playlist, „← Zurück“ zeigt sie danach als erste in der Auswahl
- [x] **Schritt 2:** Tests schlagen fehl
- [x] **Schritt 3:** umsetzen. Das Token je Lauf frisch mit `gueltigesToken` holen. Nach der neuen Anmeldung landet der DJ
  in der Lobby seines Raums, wie heute nach jeder Anmeldung
- [x] **Schritt 4:** Tests → PASS, `bash checks.sh`, Commit `Open theme list flow from start`

### Aufgabe 10: Abnahme und Doku

**Dateien:** Ändern: `docs/tools/Spotify Web API.md`, `docs/tools/Ollama.md`, `CLAUDE.md` (Repo-Struktur),
`docs/adr/0017-themenliste-mit-lokalem-agenten.md` · Committen: `mock.html` aus dem Mock-Ordner, die Screenshots nicht

- [x] **Schritt 1:** `npm run dev`, dann mit dem Entwickler unter `http://127.0.0.1:3000`: neu anmelden, „Rock der 80er“ mit
  der Änderung „nur aus Großbritannien“ bis zum laufenden ersten Song. Erwartet: Playlist mit 30 bis 100 Songs, in der Auswahl mit Buchstabe statt Cover
- [x] **Schritt 2:** „Deutschpop der 90er“. Erwartet: Playlist mit mindestens 30 Songs oder eine klare Meldung
- [x] **Schritt 3:** Ollama beenden und neu laden → kein Eintrag. Ollama während der Suche beenden → Meldung
- [x] **Schritt 4:** gemessene Dauer und Zahl der gefundenen Songs in ADR 0017, neues Recht, Kontingent und
  `QUOTA_EXCEEDED` in die Tool-Notiz
- [x] **Schritt 5:** `bash checks.sh` und `npm run e2e` grün, Agent `plan-pruefer`, PR mit `/code-review medium` (neues Recht
  bei der Anmeldung)

**Abnahme (2026-12-26):** Der Entwickler hat den Ablauf mit seinem Spotify-Konto durchgespielt und meldet „hat alles
wunderbar geklappt“. Songzahl und Dauer hat er nicht genannt, die Zeiten in ADR 0017 stammen aus einem Probelauf mit
nachgebautem Spotify.

**Review (2026-12-26):** `/code-review medium` fand sechs Fehler, alle in `a6934bb` mit Tests behoben: abgelehnte Anmeldung
(401), doppelte Rückmeldung nach einem Ollama-Fehler, Abbrechen ohne Wirkung auf das Modell, zu kurzes Zeitlimit für den
Songkatalog, Verwechslung bei Klammerzusätzen, fehlende Playlist nach dem Schließen des Raums.
