---
titel: "Plan: Themenliste A, Songkatalog und Agent"
status: abgeschlossen
erstellt: 2026-12-25
tags: [plan, phase-4, themenliste, ki, agent]
---

# Plan: Themenliste A, Songkatalog und Agent

**Ziel:** Im Terminal ein Thema eingeben und eine Themenliste mit 30 bis 100 passenden, bekannten Songs bekommen.

**Vorgehen:** Ein Skript lädt den Songkatalog einmalig aus Wikidata in eine Datei. Ein selbst geschriebener Agent
übersetzt das Thema mit einem lokalen Modell in Ollama in eine Suche und bessert sie nach, wenn sie zu wenig findet. Der
DJ sieht nur Filter und Trefferzahl und sagt „passt“ oder was sich ändern soll. Such- und Listenlogik sind reine
Funktionen, Netz und Modell kommen als Parameter herein.

**Technik:** TypeScript, Node 24 (startet `.ts` direkt), Ollama mit `qwen3.5:9b`, Wikidata (SPARQL, die Abfragesprache
von Wikidata), Vitest. Keine neue Abhängigkeit.

**Anforderung:** [[0017-themenliste-mit-lokalem-agenten|ADR 0017]]

**Versuch (2026-12-26): trägt, wenn der DJ über die Suche mitentscheidet.** Der Katalog lud in 16 Minuten (34.082 Songs,
5,4 MB). Einzelne Songs zu streichen oder Suchen selbst zu verwerfen überforderte `qwen3.5:9b`: Keine von drei
Varianten schaffte alle drei Themen, einmal strich das Modell 78 passende Regen-Songs. Schlägt es nur die Suche vor und
bessert unter 30 Songs selbst nach, kamen alle acht Themen in je drei Läufen auf mindestens 30 Songs, in 2 bis 8
Sekunden. Bei „Deutschpop der 90er“ fehlte dabei Deutschland als Filter, das muss der DJ sagen.

**Nicht in diesem Plan (kommt in Plan B):** Songs bei Spotify finden und prüfen, Übersicht zur Freigabe, Playlist
anlegen, neues Spotify-Recht, „Themenliste erstellen“ in der Playlist-Auswahl (vorher ein Mock).

## Feste Vorgaben

- Themenliste: Ziel mindestens 50, höchstens 100 Songs, unter 30 keine Liste. Höchstens 5 Songs je Interpret, die
  bekanntesten zuerst.
- Das Modell sieht nur das Thema, Rückmeldungen des DJs und Trefferzahlen, nie Spotify-Daten.
  `lib/themenliste/` importiert aus `lib/spotify/` höchstens den Typ `Abruf`.
- Die KI läuft nur lokal: Der Agent ruft ausschließlich `http://127.0.0.1:11434` auf.
- Kein eigener Songvorschlag des Modells kommt auf die Liste, nur Songs aus dem Katalog.
- Vor der Freigabe sieht der DJ keine Titel und keine Interpreten ([[0007-keine-songliste-vor-dem-spiel|ADR 0007]]).
- Dateien in `lib/themenliste/`, die ein Skript startet, importieren einander relativ mit Endung (`./katalog.ts`), weil
  Node den Pfad `@/` nicht kennt. `import type` mit `@/` ist erlaubt. Keine `enum` und keine Parameter-Eigenschaften
  (`constructor(public x)`), beides kann Node nicht direkt starten.
- Wikidata bekommt den User-Agent `musik-bingo/0.1`, ohne persönliche Daten.
- Vor jedem Commit mit Code: `bash checks.sh` endet mit Exit-Code 0.

## Prüf-Schwerpunkte

- Das Modell nennt Filter, die es nicht gibt (Genre „Deutschpop“): Der Agent bricht nicht ab, sondern meldet dem Modell
  den Fehler zurück (Aufgabe 4).
- Das Modell findet auch nach 4 Versuchen keine 30 Songs oder antwortet ohne Werkzeug: Der DJ bekommt „zu wenige“ mit
  Filter und Anzahl und kann eine Rückmeldung geben (Aufgabe 4).
- Coverversionen verfälschen das Land („My Heart Will Go On“ galt im Versuch als schwedisch): Ein Land zählt nur, wenn
  mindestens die Hälfte der Interpreten von dort kommt (Aufgabe 5).
- Der Kataloglauf bricht mittendrin ab: Eine vorhandene Katalogdatei bleibt unverändert (Aufgabe 5).
- **Ollama aus oder Modell fehlt:** verständliche Meldung mit dem Befehl, der hilft (Aufgabe 3).
- **Wikidata überlastet:** neuer Versuch mit Pause, nach 4 Versuchen Abbruch mit Meldung (Aufgabe 5).
- **Unsichtbar, keine Spotify-Daten an die KI:** Der Test liest den vollständigen Text jeder Anfrage an Ollama und findet
  darin weder Titel noch Interpreten noch `spotify` (Aufgabe 4).
- **Unsichtbar, keine Lösungen für den DJ:** Der Test liest die Ausgabe des Vorschlags und findet darin weder Titel noch
  Interpreten (Aufgabe 4).

## Fremde Dienste

| Dienst | Timeout | Bei Ausfall | Grenze des Tarifs | Wiederholung | Bedingungen |
|---|---|---|---|---|---|
| Wikidata Query Service | 45 s je Abfrage | Skript bricht ab, alter Katalog bleibt | Abfragen über 60 s bricht der Dienst ab, zu viele gleichzeitig lehnt er ab | sicher (nur Lesen), 4 Versuche mit 10, 20, 30 s Pause | Daten unter CC0 (frei nutzbar) |
| Ollama (lokal) | 120 s je Antwort | Meldung mit Hilfe-Befehl | keine, nur Arbeitsspeicher | keine | Programm läuft auf dem eigenen Mac |

## Dateien

| Datei | Aufgabe |
|---|---|
| `lib/themenliste/katalog.ts` | Typ `KatalogSong`, Filter, Suche |
| `lib/themenliste/liste.ts` | Liste mit Obergrenzen aus Treffern bauen |
| `lib/themenliste/ollama.ts` | ein Aufruf an Ollama, Fehler verständlich machen |
| `lib/themenliste/agent.ts` | Werkzeug beschreiben, Agentenschleife, Vorschlag als Text |
| `lib/themenliste/wikidata.ts` | Abfragen und Umwandeln in `KatalogSong` |
| `scripts/songkatalog.ts` | Katalog laden und speichern |
| `scripts/themenliste.ts` | Thema und Rückmeldungen im Terminal |
| `daten/songkatalog.json` | der Katalog, per `.gitignore` ausgeschlossen |

### Aufgabe 1: Suche im Songkatalog

**Dateien:** Neu: `lib/themenliste/katalog.ts` · Test: `__tests__/lib/themenliste/katalog.test.ts` · Ändern:
`tsconfig.json` (`"allowImportingTsExtensions": true`)

**Schnittstellen, liefert:**

```ts
export const GENRES = ["rock", "pop", "hiphop", "elektro", "metal", "schlager",
  "soul", "punk", "reggae", "country", "disco", "rnb"] as const;
export type Genre = (typeof GENRES)[number];
export type KatalogSong = { id: string; titel: string; interpreten: string[]; jahr: number;
  genres: Genre[]; laender: string[]; sprachen: string[]; bekanntheit: number };
export type Suchfilter = { genres?: Genre[]; laender?: string[]; sprachen?: string[];
  von?: number; bis?: number; titelwoerter_deutsch?: string[]; titelwoerter_englisch?: string[] };
export function songsSuchen(katalog: readonly KatalogSong[], filter: Suchfilter): KatalogSong[];
```

- [x] **Schritt 1: Fehlschlagende Tests schreiben** (Hilfe `song(teil: Partial<KatalogSong>)` in der Testdatei)

```ts
test("verschiedene Filter gelten gemeinsam, Werte in einem Filter als ODER", () => {
  const a = song({ id: "a", laender: ["DE"], jahr: 1994 });
  const b = song({ id: "b", laender: ["AT"], jahr: 1995 });
  const c = song({ id: "c", laender: ["DE"], jahr: 2001 });
  expect(songsSuchen([a, b, c], { laender: ["DE", "AT"], von: 1990, bis: 1999 })).toEqual([a, b]);
});
test("Titelwörter treffen nur ganze Wörter, ohne Groß- und Kleinschreibung und Akzente", () => {
  const rain = song({ id: "1", titel: "Purple Rain" });
  const rainbow = song({ id: "2", titel: "Over the Rainbow" });
  const deja = song({ id: "3", titel: "Déjà Vu" });
  expect(songsSuchen([rain, rainbow, deja], { titelwoerter_deutsch: ["deja"], titelwoerter_englisch: ["rain"] })).toEqual([rain, deja]);
});
test("die bekanntesten Songs kommen zuerst", () => {
  const leise = song({ id: "1", bekanntheit: 3 });
  const laut = song({ id: "2", bekanntheit: 40 });
  expect(songsSuchen([leise, laut], {})).toEqual([laut, leise]);
});
```

- [x] **Schritt 2: Test laufen lassen, er muss fehlschlagen:** `npx vitest run __tests__/lib/themenliste/katalog.test.ts`,
  erwartet: FAIL, Modul nicht gefunden
- [x] **Schritt 3: `songsSuchen` schreiben.** Ein leerer Filterwert (`[]`) zählt wie kein Filter. Beide
  Titelwort-Felder bilden zusammen ein ODER.
- [x] **Schritt 4: Test laufen lassen, er muss bestehen:** gleicher Befehl, erwartet: 3 passed
- [x] **Schritt 5: Prüfen und committen:** `bash checks.sh`, dann `git commit -m "Add search in the song catalog"`

**Abweichung:** ein vierter Test. Mehrere Wörter in einem Eintrag („the rain“) gelten als Folge, sonst träfe „the“ fast alles.

### Aufgabe 2: Liste mit Grenzen

**Dateien:** Neu: `lib/themenliste/liste.ts` · Test: `__tests__/lib/themenliste/liste.test.ts`

**Schnittstellen:**
- Nutzt: `KatalogSong` aus Aufgabe 1
- Liefert:

```ts
export const MINDESTENS = 30, HOECHSTENS = 100, JE_INTERPRET = 5;
export function listeAus(treffer: readonly KatalogSong[]): KatalogSong[];
```

- [x] **Schritt 1: Fehlschlagende Tests schreiben**

```ts
test("höchstens fünf Songs je Interpret, auch bei gemeinsamen Songs", () => {
  const solo = Array.from({ length: 5 }, (_, i) => song({ id: `q${i}`, interpreten: ["Queen"] }));
  const duett = song({ id: "d", interpreten: ["Queen", "David Bowie"] });
  expect(listeAus([...solo, duett])).toEqual(solo);
});
test("höchstens 100 Songs, die ersten Treffer zuerst", () => {
  const viele = Array.from({ length: 120 }, (_, i) => song({ id: `${i}`, interpreten: [`I${i}`] }));
  expect(listeAus(viele)).toEqual(viele.slice(0, 100));
});
```

- [x] **Schritt 2: Test laufen lassen, er muss fehlschlagen:** `npx vitest run __tests__/lib/themenliste/liste.test.ts`
- [x] **Schritt 3: `listeAus` schreiben**
- [x] **Schritt 4: Test laufen lassen, er muss bestehen,** erwartet: 2 passed
- [x] **Schritt 5: Prüfen und committen:** `bash checks.sh`, dann `git commit -m "Add theme list with limits"`

### Aufgabe 3: Ollama ansprechen

**Dateien:** Neu: `lib/themenliste/ollama.ts` · Test: `__tests__/lib/themenliste/ollama.test.ts`

**Schnittstellen, liefert:**

```ts
export const MODELL = "qwen3.5:9b";
export type Werkzeugruf = { function: { name: string; arguments: unknown } };
export type Nachricht = { role: "system" | "user" | "assistant" | "tool"; content: string;
  tool_calls?: Werkzeugruf[]; tool_name?: string };
export class OllamaFehler extends Error {}
export type Chat = (nachrichten: readonly Nachricht[], werkzeuge: readonly object[]) => Promise<Nachricht>;
export function ollamaChat(abruf?: Abruf): Chat;
```

Anfrage: `POST http://127.0.0.1:11434/api/chat` mit `model`, `messages`, `tools`, `stream: false`, `think: false`,
`options: { num_ctx: 8192, temperature: 0.2 }` und 120 s Timeout.

- [x] **Schritt 1: Fehlschlagende Tests schreiben** (nachgebaute Antworten mit `antwort` aus `__tests__/hilfen/antwort.ts`)

| Test | Prüfung |
|---|---|
| „ollamaChat schickt Modell, Nachrichten und Werkzeuge“ | URL und die oben genannten Felder im Body stimmen, Rückgabe ist `message` der Antwort |
| „Ollama läuft nicht“ (`abruf` wirft `TypeError`) | `OllamaFehler` mit `Ollama läuft nicht. Starte die Ollama-App.` |
| „Modell fehlt“ (Status 404) | `OllamaFehler` mit `Das Modell fehlt. Lade es mit: ollama pull qwen3.5:9b` |
| „Ollama antwortet nicht“ (`abruf` wirft `DOMException` mit Name `TimeoutError`) | `OllamaFehler` mit `Ollama hat nach 120 Sekunden nicht geantwortet.` |

- [x] **Schritt 2: Test laufen lassen, er muss fehlschlagen:** `npx vitest run __tests__/lib/themenliste/ollama.test.ts`
- [x] **Schritt 3: `ollamaChat` schreiben**
- [x] **Schritt 4: Test laufen lassen, er muss bestehen,** erwartet: 4 passed
- [x] **Schritt 5: Prüfen und committen:** `bash checks.sh`, dann `git commit -m "Add Ollama chat client"`

### Aufgabe 4: Agentenschleife mit dem DJ

**Dateien:** Neu: `lib/themenliste/agent.ts` · Test: `__tests__/lib/themenliste/agent.test.ts`

**Schnittstellen:**
- Nutzt: `songsSuchen`, `GENRES`, `Suchfilter`, `listeAus`, `MINDESTENS`, `Chat`, `Nachricht`
- Liefert:

```ts
export const VERSUCHE_HOECHSTENS = 4;
export type Vorschlag = { art: "liste" | "zu-wenige"; filter: Suchfilter; treffer: number; songs: KatalogSong[] };
export type Themengespraech = { vorschlagen(rueckmeldung?: string): Promise<Vorschlag> };
export function themengespraech(p: { thema: string; katalog: readonly KatalogSong[]; chat: Chat;
  onVersuch?: (filter: unknown, songs: number) => void }): Themengespraech;
export function vorschlagText(vorschlag: Vorschlag): string;
```

Ein Werkzeug für das Modell: `suche_vorschlagen` mit den Feldern von `Suchfilter`. Ablauf je `vorschlagen`: Modell fragen,
Suche ausführen, bei mindestens 30 Songs fertig. Sonst bekommt das Modell die Zahl und je Filter die Trefferzahl ohne
ihn und versucht es erneut, höchstens 4-mal. Kam nie ein gültiger Filter, ist `filter` im Ergebnis `{}`.
Eine Rückmeldung des DJs geht als weitere Nachricht in dasselbe Gespräch.
`vorschlagText` liefert z. B. `Rock, 1980 bis 1989: 1.623 Treffer, 100 Songs auf der Liste`.

- [x] **Schritt 1: Fehlschlagende Tests schreiben.** `chat` ist ein Nachbau, der vorbereitete Nachrichten nacheinander
  liefert und die Anfragen aufzeichnet.

| Test | Prüfung |
|---|---|
| „ein guter Vorschlag braucht einen Versuch“ | 60 Treffer: `art: "liste"`, 60 Songs, 1 Chat-Aufruf |
| „bessert bei zu wenigen Songs selbst nach“ | erst 5, dann 40 Treffer: 40 Songs, 2 Aufrufe, die zweite Anfrage enthält `ohne laender: 40` |
| „gibt nach vier Versuchen auf“ | immer 5 Treffer: `art: "zu-wenige"`, 4 Aufrufe |
| „die Rückmeldung des DJs geht ins selbe Gespräch“ | nach `vorschlagen("nur aus Deutschland")` enthält die Anfrage Thema, ersten Vorschlag und Rückmeldung |
| „falsche Eingaben des Modells brechen nicht ab“ | Genre `deutschpop`, `von: "neunzig"`, unbekanntes Werkzeug, Antwort ohne Werkzeug: je ein Versuch, das Modell bekommt den Fehler genannt |
| „die KI sieht keine Songs und kein Spotify“ | alle aufgezeichneten Anfragen als Text enthalten weder Titel noch Interpret des Testkatalogs noch `spotify` |
| „der Vorschlag verrät dem DJ keine Lösung“ | `vorschlagText` enthält weder Titel noch Interpret der gefundenen Songs |

- [x] **Schritt 2: Test laufen lassen, er muss fehlschlagen:** `npx vitest run __tests__/lib/themenliste/agent.test.ts`
- [x] **Schritt 3: `themengespraech` und `vorschlagText` schreiben.** Eingaben des Modells vor dem Ausführen prüfen: Listen
  und Zahlen haben den richtigen Typ, Genres stehen in `GENRES`. Anweisung an das Modell, wie im Versuch gemessen:

  > Du übersetzt das Thema eines DJs in eine Suche im Songkatalog. Rufe genau einmal suche_vorschlagen auf. Nutze so
  > wenige Filter wie möglich, nur solche, die das Thema verlangt. Geht es um einen Gegenstand oder ein Gefühl, suche nur
  > über Titelwörter und fülle dabei beide Sprachen. Titelwörter sind Wörter, die wirklich in Songtiteln stehen, nie die
  > Beschreibung des Themas: Herkunft gehört in laender, Musikrichtung in genres, Zeit in von und bis. Gibt der DJ eine
  > Rückmeldung, ändere die letzte Suche entsprechend und lass den Rest gleich.

- [x] **Schritt 4: Test laufen lassen, er muss bestehen,** erwartet: 7 passed
- [x] **Schritt 5: Prüfen und committen:** `bash checks.sh`, dann `git commit -m "Add theme list agent loop"`

**Abweichung:** neun Tests statt sieben. Dazu kamen der Vorschlagstext bei zu wenigen Songs und die Grenze selbst (30 reichen, 29 nicht), weil eine Gegenprobe zeigte, dass sie kein Test prüfte.

**Probe mit dem echten Modell (2026-12-26):** „Rock der 80er“ und „Songs über Regen“ sitzen beim ersten Versuch (100 Songs, 8 und 3 s). „Deutschpop der 90er“ ergibt nach „nur aus Deutschland“ und „nur deutsche Texte, dafür auch 80er und 2000er“ 79 deutschsprachige Songs. Eine Rückmeldung brauchte vier Versuche und 18 s.

**Nachbesserung (2026-12-26)** nach einer Probe mit den Themen des Entwicklers, „Hip Hop/Rap von 1990 bis 2026“ und
„All Time Klassiker“:
- Songs nur mit den gesuchten Genres kommen vor gemischten (Entscheidung des Entwicklers, ADR 0017 ergänzt).
- Die Anweisung kennt Themen, die nur Bekanntheit verlangen: 1950 bis 2000. Vorher suchte das Modell das Wort
  „Klassiker“ in Titeln.
- Zählt das Modell alle Genres auf, lässt der Code den Filter weg.

### Aufgabe 5: Songkatalog aus Wikidata laden

**Dateien:** Neu: `lib/themenliste/wikidata.ts`, `scripts/songkatalog.ts` · Ändern: `.gitignore` (`/daten/`),
`package.json` (`"songkatalog": "node scripts/songkatalog.ts"`) · Test: `__tests__/lib/themenliste/wikidata.test.ts`

**Schnittstellen:**
- Nutzt: `KatalogSong`, `Genre`
- Liefert:

```ts
export function katalogLaden(p?: { abruf?: Abruf; warten?: (ms: number) => Promise<void>;
  onFortschritt?: (fertig: number, gesamt: number) => void }): Promise<KatalogSong[]>;
```

Umfang: Einträge mit `P31` = `Q7366`, `Q134556`, `Q105543609` oder `Q55850593` ab 3 Sprachversionen, dazu alle mit
Sprache Deutsch (`P407` = `Q188`). Je Paket mit 500 Songs fünf kleine Abfragen nacheinander (Datum, Titel, Interpret,
Land, Genre und Sprache), jede mit `hint:Query hint:optimizer "None"`, 0,5 s Pause zwischen den Paketen. Größere,
zusammengefasste Abfragen liefen im Versuch ins Zeitlimit. Ein Land zählt nur, wenn mindestens die Hälfte der
Interpreten von dort kommt (Coverversionen). Genres über ihre Untergenres (`P279*`) auf `GENRES`
abbilden. Titel: englisch, sonst `mul`, sonst deutsch. Jahr: das früheste. Ohne Titel, Interpret oder Jahr fällt der
Song weg.

- [x] **Schritt 1: Fehlschlagende Tests schreiben** (`abruf` antwortet je nach Abfragetext, `warten` tut nichts)

| Test | Prüfung |
|---|---|
| „baut einen Song aus den Abfragen zusammen“ | Song mit zwei Daten (1984, 1991), zwei Interpreten, Untergenre von Rock, Land DE, Sprache de: `jahr: 1984`, `genres: ["rock"]`, `laender: ["DE"]`, `sprachen: ["de"]` |
| „ein einzelner Cover-Interpret bestimmt nicht das Land“ | drei Interpreten aus CA, GB, SE: `laender: []`; zwei aus DE und AT: `["DE", "AT"]` |
| „lässt Songs ohne Jahr weg“ | ein Song ohne Datum fehlt im Ergebnis |
| „versucht es bei 429 und 500 erneut“ | zwei Fehler, dann Erfolg: Ergebnis stimmt, `warten` bekam 10000 und 20000 |
| „gibt nach vier Versuchen auf“ | Fehler `Wikidata antwortet nicht (500). Versuche es später erneut.` |

- [x] **Schritt 2: Test laufen lassen, er muss fehlschlagen:** `npx vitest run __tests__/lib/themenliste/wikidata.test.ts`
- [x] **Schritt 3: `katalogLaden` schreiben**
- [x] **Schritt 4: Test laufen lassen, er muss bestehen,** erwartet: 5 passed
- [x] **Schritt 5: `scripts/songkatalog.ts` schreiben:** zeigt den Fortschritt, schreibt erst nach dem vollständigen Lauf
  nach `daten/songkatalog.json.neu` und benennt dann um. So bleibt der alte Katalog bei einem Abbruch erhalten.
- [x] **Schritt 6: Echter Lauf:** `npm run songkatalog`, erwartet: rund 34.000 Songs und 5 MB in etwa 16 Minuten.
  Danach einen zweiten Lauf nach einigen Sekunden mit Strg+C abbrechen: `daten/songkatalog.json` ist unverändert (`shasum` vorher und nachher gleich).
- [x] **Schritt 7: Prüfen und committen:** `bash checks.sh`, dann `git commit -m "Add song catalog from Wikidata"`

**Ergebnis (2026-12-26):** 34.083 Songs, 5,3 MB, 9:28 Minuten. Ein erster Lauf brach nach 81 Minuten ab, weil der Mac
zugeklappt war und schlief. Abbruch mit SIGINT (wie Strg+C): Katalog unverändert.
**Abweichung:** ein sechster Test (Zeitlimit und abgeschnittene Antwort). Die Länderregel hilft nicht bei jedem Song:
„My Heart Will Go On“ steht weiter unter SE.

### Aufgabe 6: Thema im Terminal und Abnahme

**Dateien:** Neu: `scripts/themenliste.ts`, `docs/tools/Ollama.md`, `docs/tools/Wikidata.md` · Ändern: `package.json`
(`"themenliste": "node scripts/themenliste.ts"`), `CLAUDE.md` (Repo-Struktur, Befehle), `docs/tools/Tools Übersicht.md`,
`~/claude-ecosystem/docs/Abkürzungen.md` (SPARQL, CC0; eigener Branch im Ecosystem)

**Schnittstellen, nutzt:** `themengespraech`, `vorschlagText`, `ollamaChat`, `KatalogSong`

- [x] **Schritt 1: `scripts/themenliste.ts` schreiben.** `npm run themenliste -- 'Rock der 80er'` zeigt jeden Versuch des
  Agenten und den Vorschlag, dann wartet es auf eine Eingabe: leer heißt „passt“ (nur ab 30 Songs), Text geht als
  Rückmeldung an den Agenten. Nach „passt“ zeigt es die Songs. Das ist nur hier im Terminal so, zum Beurteilen; die App
  in Plan B zeigt sie nicht. Fehlt der Katalog: `Der Songkatalog fehlt. Lade ihn mit: npm run songkatalog`. Fehlt das
  Thema: ein Beispielaufruf. Beides endet mit Exit-Code 1.
- [x] **Schritt 2: Abnahme messen** mit „Rock der 80er“, „Songs über Regen“, „Deutschpop der 90er“ (Rückmeldung „nur aus
  Deutschland“) und zwei Themen des Entwicklers. Erwartet: jeder Vorschlag in unter 15 Sekunden, mindestens 30 Songs,
  und bei vier von fünf Themen passen mindestens 45 der ersten 50 Songs.
- [x] **Schritt 3: Fehlerfälle von Hand:** Ollama beenden und den Befehl starten, erwartet: `Ollama läuft nicht. Starte die
  Ollama-App.`
- [x] **Schritt 4: Doku ergänzen** (Dateien oben), Messwerte aus Schritt 2 in diesen Plan eintragen
- [x] **Schritt 5: Prüfen und committen:** `bash checks.sh`, dann `git commit -m "Add theme list command"`
- [x] **Schritt 6: Der Entwickler probiert es im eigenen Terminal aus, liest die fünf Listen** und
  entscheidet, ob sie gut genug für Plan B sind.

**Messung (2026-12-26), neuer Katalog, erste 50 Songs von Claude grob eingeschätzt:**

| Thema | Zeit je Vorschlag | Songs | Passend |
|---|---|---|---|
| Rock der 80er | 7,0 s mit Kaltstart | 100 | überwiegend, einzelne Pop-Songs, Grenzfall |
| Songs über Regen | 10,1 s | 100 | alle mit Regen im Titel |
| Deutschpop der 90er | 6,8 bis 29,1 s | 29 bis 100 | nein: nur 37 deutschsprachige Songs der 90er im Katalog |
| Hip Hop/Rap von 1990 bis 2026 | 3,0 s | 100 | rund 35 bis 40 von 50, dazu Pop mit Rap-Anteil |
| All Time Klassiker | 4,0 s | 100 | fast alle |

**Das Ziel „vier von fünf Themen mit 45 passenden Songs“ und „unter 15 Sekunden“ ist nicht erreicht.** Ein Aufruf lief
außerdem ins Zeitlimit von 120 s, weil dem Mac Speicher fehlte. Schritt 3 mit beendeter Ollama-App bestanden:
erwartete Meldung, Exit-Code 1.

**Zweite Messung (2026-12-26)** nach der Entscheidung des Entwicklers, das Genre der Interpreten zu berücksichtigen
(ADR 0017). Der Katalog hat dafür das Feld `interpretenGenres`, neu geladen in 14:23 Minuten, 34.083 Songs, 6,3 MB. Je
Thema ein Lauf, erste 50 Songs von Claude grob eingeschätzt:

| Thema | Zeit je Vorschlag | Passend |
|---|---|---|
| Rock der 80er | 2,8 s | rund 45, Grenzfälle sind drei Songs von Depeche Mode |
| Songs über Regen | 2,7 s | alle mit Regen im Titel |
| Deutschpop der 90er, „nur aus Deutschland“ | 8,2 und 3,5 s | nein: viel Eurodance und Metal, meist englisch |
| Hip Hop/Rap von 1990 bis 2026 | 7,5 s | rund 45, Grenzfälle wie „Chillin“ und „Feelin' So Good“ |
| All Time Klassiker | 2,4 s | fast alle |

Damit ist das Ziel nach dieser Einschätzung knapp erreicht. Es entscheidet das Urteil des Entwicklers (Schritt 6). In
der ersten Messung brauchte Deutschpop bis zu 29 s, das kann wieder vorkommen.

**Abnahme (2026-12-26):** Der Entwickler findet die Listen gut genug für Plan B. Deutschpop der 90er bleibt eine bekannte
Lücke.

## Prüfung gegen den Plan (2026-12-26)

Der Agent `plan-pruefer` fand keinen Funktionsfehler. Behoben und nachgetragen:
- Neuer Test: Antwortet das Modell viermal ohne gültige Suche, bleibt der Filter leer, eine Rückmeldung hilft weiter.
  Der DJ sieht dann `keine brauchbare Suche gefunden` ohne Anzahl.
- `songkatalog` startet mit `caffeinate -i` (nur macOS), beide Befehle unterdrücken eine Warnung von Node.
- Je Paket laufen sechs statt fünf Abfragen, dazu kamen die Genres der Interpreten.
- „Die bekanntesten zuerst“ gilt bei einer Genre-Suche erst nach dem Rang aus ADR 0017.
- Dass ein Abbruch den alten Katalog stehen lässt, ist nur von Hand geprüft.
- SPARQL und CC0 standen schon in den Abkürzungen des Ecosystems, dort war nichts zu ändern.
- Die Songs nach „passt“ zeigt nur das Terminal, zum Beurteilen. In die App (Plan B) darf diese Ausgabe nicht.
- `/code-review low`: Ein Titelwort ohne Buchstaben oder Ziffer (z. B. „-“) hätte alle Songs getroffen. Behoben mit Test.
