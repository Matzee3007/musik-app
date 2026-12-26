---
titel: Lernjournal Phase 4 - Themenliste mit lokalem Agenten
status: aktiv
phase: 4
erstellt: 2026-12-26
tags: [lernjournal, phase-4, agent, ollama, wikidata, sparql, themenliste, tdd, code-review, vercel]
---

# Lernjournal Phase 4: Themenliste mit lokalem Agenten

Fortsetzung von [[Lernjournal Phase 4 - Notizen in der Auflösung]]. Gehört zu [[projects/musik-app/docs/Projektvision|Projektvision]].

## Erledigt

- [x] Zweites Vercel-Projekt `musik-app-buzzer-mode` gelöscht, es bleibt nur `musik-bingo`.
- [x] Idee „KI-Themenrunde“ mit `/grill-with-docs` geklärt, heißt jetzt Themenliste:
  [[0017-themenliste-mit-lokalem-agenten|ADR 0017]], Begriffe Themenliste und Songkatalog im Glossar.
- [x] Wege vorab mit Wegwerf-Code gemessen: Songs aus dem Wissen des Modells und Live-Suche in Wikidata verworfen,
  Songkatalog mit Filtersuche gewählt.
- [x] Plan A [[2026-12-25-themenliste-katalog-und-agent]] geschrieben und testgetrieben umgesetzt: Suche, Liste, Ollama,
  Agentenschleife, Katalog aus Wikidata, Befehl im Terminal.
- [x] Songkatalog geladen: 34.083 Songs, 6,3 MB, 14:23 Minuten.
- [x] Abnahme mit fünf Themen, nach zwei Nachbesserungen vom Entwickler als gut genug bestätigt.
- [x] `plan-pruefer`: kein Funktionsfehler, eine Testlücke geschlossen, Abweichungen im Plan nachgetragen.
- [x] `/code-review low 136`: 1 Fund (Titelwort „-“ hätte alle Songs getroffen), behoben mit Test.
- [x] PR #136 gemergt, 570 Tests, `checks.sh` und CI grün.
- [x] Agent behält beim Nachbessern, was die erste Suche verlangt (PR #139).
- [x] Klassiker: Playlists und Hörerzahlen gemessen, Reihenfolge nach Wikipedia-Sprachen behalten,
  [[0018-klassiker-nach-wikipedia-sprachen|ADR 0018]] (PR #140).
- [x] Spotify-Quote gemessen: 184 von 192 Songs aus fünf Themen gefunden, 183 mit der ersten Suche.
- [x] Plan B [[2026-12-26-themenliste-in-der-app]]: Mock, Versuch mit Testplaylist, zehn Aufgaben testgetrieben.
  „Themenliste erstellen“ legt jetzt aus der App eine Spotify-Playlist an (PR #141).
- [x] Abnahme mit dem echten Spotify-Konto: „hat alles wunderbar geklappt“.
- [x] `plan-pruefer`: zwei Testlücken, geschlossen. `/code-review medium 141`: 6 Funde, alle mit Tests behoben.
- [x] Endstand: 653 Tests, 25 Browser-Tests und CI grün.

## Entscheidungen

| Art | Entscheidung | Warum | Wer |
|---|---|---|---|
| Betrieb | Vercel-Projekt `musik-app-buzzer-mode` löschen | baute dasselbe Repo doppelt, ohne eigene Umgebungsvariablen | Entwickler |
| Technik | Lokaler Agent mit Ollama, selbst geschriebene Schleife, sucht im Songkatalog | [[0017-themenliste-mit-lokalem-agenten\|ADR 0017]] | Entwickler |
| Produkt | Der DJ entscheidet über die Suche mit, sieht nur Filter und Trefferzahl | [[0017-themenliste-mit-lokalem-agenten\|ADR 0017]] | Entwickler |
| Produkt | 30 bis 100 Songs, höchstens fünf je Interpret | [[0017-themenliste-mit-lokalem-agenten\|ADR 0017]] | Entwickler |
| Produkt | Bei Genres zuerst Songs, deren Interpret für das Genre steht | „Black or White“ stand in der Hip-Hop-Liste, [[0017-themenliste-mit-lokalem-agenten\|ADR 0017]] | Entwickler |
| Prüfen | Die Listen sind gut genug für Plan B, „Deutschpop der 90er“ bleibt eine Lücke | nur 37 deutschsprachige Songs der 90er im Katalog | Entwickler |
| Bauen | Zwei Pläne: A Katalog und Agent im Terminal, B Spotify und Oberfläche | jeder Teil läuft für sich | Entwickler |
| Produkt | Klassiker sind viel gespielte Songs, die oft in Playlists vorkommen, vor allem in solchen, die „Klassiker“ heißen. Ersetzt „1950 bis 2000“, noch nicht gebaut | das Jahr allein macht keinen Klassiker | Entwickler |
| Produkt | Nach einem Fehlschlag behält der Agent den Zeitraum. Das Genre lässt er nur weg, wenn das Thema kein Genre verlangt, noch nicht gebaut | sonst wurde aus „90er“ die Zeit von 1961 bis 2026 | Entwickler |
| Technik | Zählt das Modell alle Genres auf, gilt das als kein Filter | sonst fehlen Songs ohne Genre-Angabe | Entwickler |
| Technik | Ein Land zählt nur, wenn mindestens die Hälfte der Interpreten von dort kommt | Coverversionen verfälschen das Land, im Plan unter „Aufgetaucht“ genannt | Entwickler |
| Betrieb | `songkatalog` läuft mit `caffeinate -i`, also nur auf macOS | ein Lauf brach im Ruhezustand ab | Entwickler |
| Produkt | Klassiker bleiben nach Wikipedia-Sprachen sortiert. Ersetzt „viel gespielt und oft in Playlists“ oben | [[0018-klassiker-nach-wikipedia-sprachen\|ADR 0018]] | Entwickler |
| Design | Themenliste auf eigenen Seiten, Eingabefeld links in der Aktionsspalte | [[0017-themenliste-mit-lokalem-agenten\|ADR 0017]] | Entwickler |
| Produkt | Fehlt ein Song bei Spotify, rückt der nächste nach, unter 30 entsteht keine Playlist | [[0017-themenliste-mit-lokalem-agenten\|ADR 0017]] | Entwickler |
| Produkt | Die Playlist ist öffentlich, die App sagt es vor „Passt“ | Spotify ignoriert `public: false`, [[0017-themenliste-mit-lokalem-agenten\|ADR 0017]] | Entwickler |
| Produkt | Themenlisten zeigen in der Auswahl einen Buchstaben statt des Covers | Das Cover verrät Songs, [[0017-themenliste-mit-lokalem-agenten\|ADR 0017]] | Entwickler |
| Design | Länder ohne „aus“: „Rock, Vereinigtes Königreich, 1980 bis 1989“ | „aus Vereinigtes Königreich“ ist falsches Deutsch und stand im Namen der Playlist | Entwickler |
| Technik | Songs mit `PUT` in die Playlist setzen statt mit `POST` anhängen | ein neuer Versuch verdoppelt dann nichts | Entwickler |


## Befehle: Themenliste

```bash
npm run songkatalog
npm run themenliste -- 'Rock der 80er'
ollama list
ollama ps
ollama stop qwen3.5:9b
```

- `npm run songkatalog`: lädt den Songkatalog aus Wikidata nach `daten/`, einmalig je Rechner.
- `npm run themenliste -- '…'`: startet den Agenten im Terminal. `--` reicht den Text danach an das Skript weiter.
- `ollama list` zeigt geladene Modelle, `ollama ps` das gerade laufende, `ollama stop` nimmt es aus dem Speicher. Damit
  ließ sich ein Kaltstart nachstellen.

## Befehle: Fehlersuche und Aufräumen

```bash
pmset -g log | grep -E 'Sleep|Wake'
caffeinate -i <befehl>
gh pr merge 136 --merge --delete-branch --match-head-commit <sha>
```

- `pmset -g log`: Protokoll des Macs über Ruhezustand und Aufwachen. Zeigte, warum das Laden abbrach.
- `caffeinate -i`: hält den Mac wach, solange der Befehl läuft. Hilft nicht bei zugeklapptem Deckel.
- `--match-head-commit`: merged nur, wenn der Branch noch genau auf dem geprüften Commit steht.
## Befehle: Testen und Mergen

```bash
npx vitest run __tests__/ui/themenliste-ansicht.test.tsx
gh pr checks 141 --watch
gh pr merge 141 --merge --delete-branch
```

- `npx vitest run <datei>`: nur eine Testdatei ausführen, schneller als alle Tests in der Rot-Grün-Schleife.
- `gh pr checks <nr> --watch`: wartet, bis die CI fertig ist. Erst danach mergen.


## Neu gelernt

### Agent und Agentenschleife

Ein Agent ist ein Sprachmodell, das Werkzeuge aufrufen darf. Das Modell führt nichts selbst aus: Es bittet um einen
Aufruf, unser Code prüft die Eingabe, führt ihn aus und gibt das Ergebnis zurück. Diese Schleife läuft, bis genug Songs da
sind oder nach vier Versuchen Schluss ist.

### Eingaben vom Modell sind wie Eingaben von Fremden

Das Modell schickt auch falsche Genres, Wörter statt Zahlen oder gar keinen Werkzeugaufruf. Der Code prüft deshalb alles,
bevor er sucht, und nennt dem Modell den Fehler. Der Fund aus dem Review war genau so eine Lücke.

### Kleine Änderungen am Prompt wirken stark

Der Prompt ist die Anweisung an das Modell. Auf „Klassiker sind mindestens 20 Jahre alt“ suchte es Songs ab 1994 statt
bis dahin. Nach jeder Änderung neu messen, auch die Themen, die vorher schon gut waren.

### Datenqualität begrenzt den Agenten

Die Suchfilter für Hip-Hop waren richtig, trotzdem standen Popsongs in der Liste, weil Wikidata sie so einordnet. Geholfen
hat nicht ein besserer Prompt, sondern eine weitere Angabe: das Genre der Interpreten.

### Gegenprobe

Eine Codezeile absichtlich kaputt machen, dann muss ein Test rot werden. So fiel auf, dass kein Test die Grenze von
30 Songs prüfte.
### OAuth-Scope nachträglich erweitern

Ein Scope ist ein Recht, das die App bei der Anmeldung erbittet. Kommt eins dazu, haben alte Anmeldungen es nicht. Die App
merkt sich deshalb die erlaubten Rechte beim Token und bittet nur dann um eine neue Anmeldung, wenn sie das Recht braucht.

### Status 429 und `Retry-After`

429 heißt „zu viele Anfragen“. Im Header `Retry-After` sagt Spotify, wie viele Sekunden man warten soll. Meldet es
`QUOTA_EXCEEDED`, hilft kurzes Warten nicht, dann bricht die App mit einer Meldung ab.

### `AbortSignal`

Ein Signal, mit dem man eine laufende Anfrage abbricht. Vorher ignorierte die App nach „Abbrechen“ nur die späte Antwort,
die Anfrage an Ollama lief weiter.

### Abnahme und Review finden Verschiedenes

Bei der Abnahme klappte alles. Das Review fand danach noch sechs Fehler, alle abseits des normalen Wegs: abgelehnte
Anmeldung, Abbruch, neuer Versuch, geschlossener Raum.


## Fehler und Lösungen

### `Wikidata antwortet nicht (fetch failed). Versuche es später erneut.`

- **Wo:** erster Lauf von `npm run songkatalog`, nach 81 Minuten bei 42.000 von 45.185 Einträgen.
- **Ursache:** Der Mac war zugeklappt und schlief immer wieder.
- **Lösung:** Mac aufgeklappt lassen, das Skript weist darauf hin, `caffeinate -i` im Befehl.
- **Prüfen:** `npm run songkatalog` → `Fertig: 34083 Songs in daten/songkatalog.json`.

### `Ollama hat nach 120 Sekunden nicht geantwortet.`

- **Wo:** erster Aufruf bei der Abnahme.
- **Ursache:** vermutlich zu wenig Speicher, das Protokoll von Ollama nannte 1,6 GB frei beim Laden des Modells.
- **Lösung:** erneut starten, große Programme schließen, siehe [[Ollama]].
- **Prüfen:** Kaltstart danach in 7 Sekunden.

### `Code style issues found in the above file` bei `scripts/songkatalog.ts`

- **Wo:** `bash checks.sh` nach einer Änderung per Python-Skript.
- **Ursache:** Der Prettier-Hook greift nur bei Edit und Write.
- **Lösung:** `npx prettier --write scripts/songkatalog.ts`.
- **Prüfen:** `bash checks.sh` → `alles grün`.

### Doppelte Abkürzungen im Ecosystem

- **Wo:** SPARQL und CC0 in `Abkürzungen.md` ergänzt, gefunden vom `plan-pruefer`.
- **Ursache:** Die Suche nach vorhandenen Einträgen war auf 20 Zeilen gekürzt, die beiden standen weiter unten.
- **Lösung:** Branch gelöscht, er war nie gepusht.
- **Prüfen:** `grep -nE 'SPARQL|CC0' ~/claude-ecosystem/docs/Abkürzungen.md`, ungekürzt.
### Spotify legt die Playlist trotz `public: false` öffentlich an

- **Wo:** Versuch mit einer Testplaylist vor Plan B.
- **Ursache:** bekanntes Problem bei Spotify, auch `PUT` mit `public: false` antwortet mit 200 und ändert nichts.
- **Lösung:** öffentlich akzeptiert, die App weist vor dem Anlegen darauf hin.
- **Prüfen:** Hinweistext beim Vorschlag, geprüft in `__tests__/ui/themenliste-ansicht.test.tsx`.

### `Code style issues found in the above file` bei `mock.html`

- **Wo:** `bash checks.sh` vor dem ersten Commit zu Plan B.
- **Ursache:** Prettier prüft auch HTML in `docs/`, nur Markdown ist ausgenommen.
- **Lösung:** `npx prettier --write docs/plaene/2026-12-26-themenliste-erstellen/mock.html`.
- **Prüfen:** `bash checks.sh` → `alles grün`.


## Aus dem Chat

-

## Offene Fragen

- Wie hoch ist das Kontingent von Spotify für die Suche? Spotify veröffentlicht es nicht. Eine Themenliste braucht rund 100
  Suchen, höchstens 150.
- Steht die öffentliche Playlist im Spotify-Profil des DJs, wo Mitspieler sie finden könnten? Nicht geprüft.

Beantwortet: Den richtigen Song findet die App über Titel und einen beliebigen der Interpreten aus dem Katalog, die Quote
steht oben.

## Nächste Schritte

1. Die Themenliste an einem Spieleabend benutzen.
2. Die nächste eigene Idee aus der Roadmap wählen.
