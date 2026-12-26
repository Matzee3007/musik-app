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
- [ ] Plan B: Themenliste als private Spotify-Playlist und Eintrag „Themenliste erstellen“ in der App.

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

## Aus dem Chat

-

## Offene Fragen

- Woher weiß die App, welche Songs viel gespielt werden oder oft in Playlists stehen? Der Songkatalog kennt nur die Zahl
  der Wikipedia-Sprachen.
- Wie findet Plan B den richtigen Song bei Spotify, wenn als erster Interpret eine Coverversion steht („Land of
  Confusion“: Disturbed vor Genesis)?
- Wie viele der Songs einer Themenliste findet Spotify überhaupt? Noch nicht gemessen.

## Nächste Schritte

1. Die zwei noch nicht gebauten Entscheidungen oben umsetzen (Klassiker, Genre beim Nachbessern).
2. Plan B: zuerst ein Mock für „Themenliste erstellen“, dann der Plan.
