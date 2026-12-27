---
titel: "Plan: Künstler bei Spotify suchen"
status: aktiv
erstellt: 2026-12-27
tags: [plan, themenliste, spotify, ki]
---

# Plan: Künstler bei Spotify suchen

**Ziel:** Hat der Songkatalog zu einem Künstler unter 30 Songs, holt die App dessen Songs aus der Spotify-Suche, damit
„Travis Scott ab 2019“ oder „Grönemeyer Hits“ eine Playlist ergeben.

**Vorgehen:** Der Agent bleibt, wie er ist. Meldet er für einen Künstler „zu wenige“, fragt Code die Spotify-Suche nach
diesem Künstler, zehn Songs je Anfrage. Gefilterte Treffer ersetzen die Treffer aus dem Songkatalog. Der DJ sieht wie
bisher nur Suche und Zahl und sagt „Passt“.

**Technik:** Spotify Web API `GET /search` (Filter `artist` und `year`), vorhandenes `geduldigAbrufen`.

**Anforderung:** [[0017-themenliste-mit-lokalem-agenten|ADR 0017]], Entscheidung des Entwicklers vom 2026-12-27: „Songs bei
Spotify suchen“.

**Versuch:** `versuch.js` im Ordner dieses Plans, in der Konsole von Chrome auf der Live-Seite. Zählt für vier Künstler, wie
viele verschiedene Songs die Suche liefert. Trägt, wenn mindestens drei von vier auf 30 kommen. Ergebnis: offen.

## Feste Vorgaben

- Gilt nur, wenn der DJ einen Künstler nennt und dazu höchstens einen Zeitraum. Mit Genre, Land, Sprache oder
  Titelwörtern bleibt es bei „zu wenige“, danach kann die Spotify-Suche nicht verlässlich filtern.
- Die KI sieht keine Spotify-Daten (ADR 0017): Titel und Trefferzahl von Spotify gehen nie an Ollama.
- Der DJ sieht weder Titel noch andere Künstler (ADR 0007).
- Weiter mindestens 30 und höchstens 100 Songs, Gastauftritte zählen mit.
- Höchstens 20 Suchanfragen je Künstler und 40 je Playlist, 100 ms Pause dazwischen.
- `lib/themenliste/` importiert aus `lib/spotify/` nur Typen, die Ansicht verbindet beide.

## Prüf-Schwerpunkte

- Derselbe Song als Album-, Single-, Remaster- und Live-Fassung: steht einmal auf der Liste, normale Fassung zuerst.
- „Grönemeyer“ ohne Vornamen: findet Herbert Grönemeyer. „Drake“ findet nicht Nick Drake.
- Zwei Künstler, einer hat viele Songs: beide kommen vor, abwechselnd.
- Der DJ bricht während der Suche ab oder wechselt das Thema: Die späte Antwort ändert nichts mehr.
- Auch bei Spotify unter 30: „zu wenige“ mit der Zahl von Spotify.
- Unsichtbar: Keine Anfrage an Ollama enthält einen Titel aus Spotify, die Oberfläche zeigt keinen.
- Kontingent erschöpft (429): Meldung „Spotify nimmt gerade keine Anfragen mehr an“, keine halbe Playlist.

## Fremde Dienste

| Dienst | Timeout | Bei Ausfall | Grenze des Tarifs | Wiederholung | Bedingungen |
|---|---|---|---|---|---|
| Spotify-Suche | 15 s je Anfrage | Meldung mit „Nochmal versuchen“ | Kontingent je Entwicklerkonto, Höhe nicht veröffentlicht, danach 429 | sicher, liest nur | erlaubt; Spotify-Inhalte dürfen kein KI-Modell trainieren, die KI bekommt sie hier nicht |

## Aufgaben

### Aufgabe 1: Songs eines Künstlers bei Spotify finden

**Dateien:** neu `lib/spotify/kuenstler-suche.ts`, ändern `lib/spotify/song-suche.ts` (Vergleich der Titel nutzbar machen),
`lib/themenliste/katalog.ts` (`interpretenMitNamen` herauslösen), Test `__tests__/lib/spotify/kuenstler-suche.test.ts`

**Liefert:** `kuenstlerSongs(p: { namen: string[]; von?: number; bis?: number }, tokenHolen: () => Promise<string>,
umgebung?: Umgebung, abgebrochen?: () => boolean): Promise<string[] | null>`, Track-IDs, `null` nach Abbruch

- [x] Tests: Anfrage `artist:"Travis Scott" year:2019-2026` mit `limit=10`, nächste Seite mit `offset=10`; nur `von` ergibt
  das laufende Jahr als Ende, nur `bis` beginnt bei 1900; fremde Künstler und gesperrte Songs fehlen; vier Fassungen eines
  Songs ergeben eine ID, die ohne Zusatz; „Grönemeyer“ findet Herbert Grönemeyer, „Drake“ nicht Nick Drake; zwei Künstler
  wechseln sich ab; Schluss bei 100 Songs, leerer Seite oder 20 Anfragen; Abbruch ergibt `null` → rot
- [x] Umsetzen → grün
- [x] `bash checks.sh`, Commit „Find songs of an artist on Spotify“

### Aufgabe 2: In der App nutzen

**Dateien:** `app/ui/themenliste-ansicht.tsx`, `lib/themenliste/agent.ts`, Tests dazu

**Nutzt:** `kuenstlerSongs` aus Aufgabe 1. **Liefert:** `nurKuenstler(filter: Suchfilter): boolean` in `agent.ts`

- [x] Tests für `nurKuenstler`: Künstler allein und mit Zeitraum `true`, mit Genre, Land, Sprache oder Titelwort `false` → rot
- [x] Tests für die Ansicht mit nachgebautem Modell und Spotify: 5 Songs im Katalog, 40 bei Spotify → Vorschlag „Songs von
  Grönemeyer“ mit „40 Songs“, „Passt“ legt die Playlist mit genau diesen IDs an, ohne weitere Suchanfrage; 12 bei Spotify →
  „Nur 12 Songs bei Spotify, mindestens 30 sind nötig“; Abbrechen während der Suche; 429; Rückmeldung „nur ab 2000“ sucht
  neu; kein Titel in der Oberfläche und in den Anfragen an das Modell → rot
- [x] Umsetzen. Während der Suche steht „Spotify wird gefragt“ in der Fußleiste → grün
- [x] `bash checks.sh`, Commit „Search Spotify when the catalog has too few songs“

### Aufgabe 3: Doku und Abnahme

- [x] ADR 0017 (Entscheidung steht, „noch nicht gebaut“ ersetzen), `docs/tools/Spotify Web API.md`, Beispiele in der Eingabe
  um „Best of Queen“ ergänzen, Hinweissatz „Es klappt mit Künstler, Genre, …“
- [ ] `plan-pruefer`, `/code-review low`, CI grün, mergen
- [ ] **Abnahme durch den Entwickler** auf der Live-Seite: „Travis Scott Lieder ab 2019“ und „Grönemeyer Hits“

> [!note] Abweichungen
> Aufgabe 1 und 2 kamen in einem Commit. `plan-pruefer` und `/code-review low 154` (2026-12-27): alle Funde behoben. Bei
> mehreren Künstlern zählt die Grenze von 30 Songs je Künstler, sonst bestünde „Queen und Grönemeyer“ fast nur aus Queen.
