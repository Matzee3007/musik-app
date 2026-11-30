---
titel: Lernjournal Phase 4 - Schnelleres Vorbereiten
status: aktiv
phase: 4
erstellt: 2026-11-30
tags: [lernjournal, phase-4, musicbrainz, vitest, code-review, vercel, node]
---

# Lernjournal Phase 4: Schnelleres Vorbereiten

Fortsetzung von [[Lernjournal Phase 4 - Zurück aus dem Spiel]]. Gehört zu
[[projects/musik-app/docs/Projektvision|Projektvision]].

## Erledigt

- [x] Ursache gemessen: Das Vorbereiten einer Playlist dauerte bei mehreren hundert Songs bis zu 15 Minuten. Die App
  fragte MusicBrainz einmal je Song, in Production gut 2 s je Song (1,1 s Pause, 0,3–2 s Antwortzeit, 6 von 20
  Anfragen `503`).
- [x] Vor dem Umbau geprüft: Die MusicBrainz-Suche `isrc:A OR isrc:B …` lieferte bei 89 von 89 ISRCs dasselbe Jahr
  wie die Einzelabfrage `/ws/2/isrc/<isrc>` (79 mit Jahr, 10 bei beiden nicht gefunden). 4 statt 89 Anfragen.
- [x] PR #100: bis zu 25 ISRCs je Anfrage (`erscheinungsjahreLaden` in `lib/musicbrainz.ts`, Route
  `?isrcs=A,B,…` → `{ jahre }`, Gruppen in `lib/vorbereiten.ts`), 10 statt 5 Versuche bei `503`. Tests zuerst rot,
  dann grün. Lokal gemessen: 89 Songs in 15 s statt 177 s.
- [x] `/code-review medium 100`: sechs Funde, alle behoben (Gruppe halbieren statt blättern, Antwort ohne `count`
  als Fehler, ungültige ISRCs nicht fragen, Abbruch auch während der Wiederholungen, `pause` nur einmal).
  `npm run check` grün (397 Tests), CI grün, gemergt. Danach 89 Songs in 10 s.
- [x] Production antwortet mit der neuen Route. Der Entwickler hat eine Playlist auf musik-bingo.vercel.app
  vorbereitet: „das hat geklappt“.
- [x] Tool-Notiz `docs/tools/MusicBrainz.md` und eine Zeile in `docs/Projektvision.md` nachgezogen.

## Entscheidungen

| Art | Entscheidung | Warum | Wer |
|---|---|---|---|
| Technik | Erscheinungsjahre über die Suche mit bis zu 25 ISRCs je Anfrage statt einer Anfrage je Song | 1 Anfrage pro Sekunde ist die Grenze von MusicBrainz, nur weniger Anfragen machen es schneller; gleiche Jahre gemessen | Entwickler |
| Technik | Songs, die die Suche nicht findet, nicht einzeln nachfragen | Im Vergleich fanden beide Wege dieselben 10 Songs nicht, Nachfragen kostete wieder gut 2 s je Song | Entwickler |
| Betrieb | 10 statt 5 Versuche bei `503`, bevor „Nochmal versuchen“ erscheint | 19 von 30 Suchen bekamen am 2026-11-30 `503`; 5 Versuche scheitern dann in jeder 10. Gruppe, 10 in jeder 100. | Entwickler |
| Technik | Eine Gruppe mit über 100 Aufnahmen halbieren statt blättern | Die Suche sortiert nach Relevanz, zwischen zwei Seiten können Aufnahmen verrutschen und ein Jahr verfälschen (Fund aus dem Review) | Entwickler |
| Technik | Songs mit ISRC, der nicht dem Muster entspricht, gelten als „nicht gefunden“ und werden nicht gefragt | Ein ungültiger ISRC ließ sonst die ganze Gruppe mit 400 scheitern (Fund aus dem Review) | Entwickler |
| Bauen | Gruppengröße 25 ISRCs | Hält eine Gruppe fast immer unter 100 Aufnahmen, also bei einer Anfrage | ungefragt |
| Prüfen | ISRCs für den Vergleich aus der MusicBrainz-Suche (18 Interpreten) statt aus einer Playlist des Entwicklers | Ohne Spotify-Token kam Claude nicht an eine echte Playlist; die Stichprobe kennt MusicBrainz eher als eine Playlist | ungefragt |

## Befehle: Messen

```bash
# Dauer und Status je Anfrage an die Route in Production, wie die App: nacheinander, 1,1 s Pause
/usr/bin/curl -s -o antwort.json -w "%{http_code} %{time_total}s\n" \
  "https://musik-bingo.vercel.app/api/erscheinungsjahr?isrcs=GBUM71029604,USIR20400274"

# Rate-Limit-Kopfzeilen von MusicBrainz ansehen
/usr/bin/curl -s -o /dev/null -D - -A "musik-app/0.1 ( https://github.com/Matzee3007/musik-app )" \
  "https://musicbrainz.org/ws/2/isrc/GBUM71029604?fmt=json" | grep -iE '^HTTP|ratelimit'

# Messskripte mit Node statt Python (fetch ist eingebaut)
node vergleich.mjs
```

- `curl -w "%{http_code} %{time_total}s"`: gibt nach jeder Anfrage Status und Dauer aus, so ließ sich die Zeit je Song
  messen, bevor eine Zeile Code geändert war.
- `curl -D -`: zeigt die Kopfzeilen der Antwort. `x-ratelimit-zone: global` hieß: Der Topf aller MusicBrainz-Nutzer
  war leer, nicht wir waren zu schnell.
- `node vergleich.mjs`: fragte dieselben ISRCs einmal einzeln und einmal gesammelt und verglich die Jahre.

## Befehle: Prüfen und Mergen

```bash
npx vitest run __tests__/lib/musicbrainz.test.ts   # nur eine Testdatei, schnelle Rot-Grün-Schleife
npm run check                                      # lint, format, typecheck, alle Tests
gh pr checks 100 --watch --interval 15             # wartet, bis die CI fertig ist
gh pr merge 100 --merge --delete-branch            # mergen und Branch löschen
```

- `gh pr checks --watch`: Direkt nach einem Push meldet es manchmal „no checks reported“, weil die CI noch nicht
  gestartet ist. Ein paar Sekunden später noch einmal fragen.

## Neu gelernt

### Rate Limit und Sammelabfrage

MusicBrainz erlaubt 1 Anfrage pro Sekunde. Ist die Wartezeit an die Zahl der Anfragen gebunden, hilft kein
schnellerer Code, nur weniger Anfragen. Die Suche nimmt mehrere Bedingungen mit `OR`, so beantwortet eine Anfrage
25 Songs.

### Paging (Blättern)

Eine API liefert lange Ergebnisse in Seiten, mit `offset` holt man die nächste. Ist die Reihenfolge nicht fest (hier
nach Relevanz), können Einträge zwischen zwei Seiten verrutschen. Deshalb halbiert die App eine zu große Gruppe.

### Gegenprobe für einen Test

Die Zeile, die ein Test prüfen soll, testweise entfernen. Bleibt der Test grün, prüft er nichts. So ließ sich zeigen,
dass der umgebaute Test „Zurück während des Vorbereitens“ den Abbruch wirklich prüft.

### Erst messen, dann reparieren

Die Messung (2 s je Song, Anteil `503`) zeigte die Ursache, bevor Code entstand. Der Vergleich der beiden Wege
sicherte ab, dass schneller nicht falscher heißt.

## Fehler und Lösungen

### `[SSL: CERTIFICATE_VERIFY_FAILED] certificate verify failed: unable to get local issuer certificate`

- **Wo:** Python-Skript, das ISRCs von MusicBrainz holen sollte.
- **Ursache:** Python aus Anaconda findet seine Zertifikate nicht, wie das `curl` aus Anaconda.
- **Lösung:** Messskripte mit Node, `fetch` ist dort eingebaut.
- **Prüfen:** `node isrcs_holen.mjs` lieferte 69 ISRCs.

### Vorbereiten dauerte bis zu 15 Minuten

- **Wo:** Vorbereiten einer großen Playlist auf musik-bingo.vercel.app.
- **Ursache:** eine MusicBrainz-Anfrage je Song, gut 2 s je Song.
- **Lösung:** Suche mit bis zu 25 ISRCs je Anfrage (PR #100).
- **Prüfen:** Messskript gegen die lokale Route: 89 Songs in 10–15 s; echter Test des Entwicklers in Production.

### Schleife ohne Ende bei Antwort ohne `count`

- **Wo:** erste Fassung von `erscheinungsjahreLaden`, gefunden von `/code-review medium 100`.
- **Ursache:** Das Blättern endete nur bei `offset + 100 >= count`, ein Vergleich mit `undefined` ist immer falsch.
  Der neue Test lief 5 s bis zum Abbruch durch Vitest.
- **Lösung:** kein Blättern mehr, eine Antwort ohne `count` oder `recordings` gilt als Fehler.
- **Prüfen:** `npx vitest run __tests__/lib/musicbrainz.test.ts`, Test „eine Antwort ohne count oder recordings“.

## Aus dem Chat

-

## Offene Fragen

- Fängt das Vorbereiten auf einem anderen Rechner oder Browser wieder bei null an, und stört das? Die Jahre liegen
  nur im `localStorage`. Der Entwickler hat noch nicht geantwortet.
- Die Suche wurde am 2026-11-30 öfter abgewiesen als die Einzelabfrage (6 von 10 gegen 3 von 10). Ob das an der
  Suche liegt oder an der Tageszeit, ist offen.

## Nächste Schritte

1. Dependabot-PRs #101 und #102 (heute geöffnet) prüfen und mergen.
2. Frage zum Speichern im Browser klären, falls es stört: eigenes Thema (Jahre in Supabase).
