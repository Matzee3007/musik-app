---
titel: "Plan: KI-Playlists auf der Live-Seite"
status: abgeschlossen
erstellt: 2026-12-27
tags: [plan, themenliste, ki, ollama]
---

# Plan: KI-Playlists auf der Live-Seite

**Ziel:** Der DJ erstellt eine Themenliste auch auf `https://musik-bingo.vercel.app`, mit Ollama auf seinem Rechner und
einem Modell seiner Wahl, und eine Anleitung hinter einem Info-Knopf zeigt ihm, wie er das einrichtet.

**Vorgehen:** Der Songkatalog liegt als statische Datei im Repo. Die App fragt Ollama nach geladenen Modellen und merkt
sich die Wahl. Der Eintrag in der Playlist-Auswahl steht immer da und führt zum Thema oder zur Anleitung.

**Technik:** Next.js, Ollama-API (`/api/tags`, `/api/chat`), `OLLAMA_ORIGINS`, Vitest, Playwright.

**Anforderung:** [[0017-themenliste-mit-lokalem-agenten|ADR 0017]], Mock
`docs/plaene/2026-12-27-themenliste-online/mock.html`: `?v=b` in allen Zuständen (Variante A und C sind verworfen).

**Versuch:** trägt in Chrome. Am 2026-12-27 rief die Live-Seite in Chrome 159 mit erteiltem Recht
`http://127.0.0.1:<port>/api/tags` eines Ollama ab, das mit `OLLAMA_ORIGINS=https://musik-bingo.vercel.app` lief
(Status 200). Ohne Recht oder ohne Freigabe kam `TypeError: Failed to fetch`, die beiden Fälle sehen gleich aus. WebKit
27.2 (Playwright) lud ohne Nachfrage nicht. `/api/chat` mit
Werkzeugaufruf klappte von dort ebenfalls (Status 200, 23 s). Nicht probiert: Windows.

## Feste Vorgaben

- Programm bleibt Ollama, Modell ist frei wählbar. Angeboten wird jedes Modell, dessen `capabilities` in `/api/tags`
  `tools` enthält.
- Freigegeben wird nur die eigene Adresse, nie `*`.
- Beim Laden der Seite geht keine Anfrage an Ollama, sonst fragt Chrome ohne Zusammenhang nach dem lokalen Netz.
- An Ollama gehen weiter nur Thema, Rückmeldungen und Trefferzahlen, keine Spotify-Daten (ADR 0017).
- Der DJ sieht keine Titel und Interpreten (ADR 0007).
- Sichtbarer Name: „KI-generierte Playlist erstellen“, darunter „lokales KI-Modell benötigt“. In Code und Doku bleibt es
  „Themenliste“ (Glossar).
- Aussehen und Texte der Anleitung wie im Mock, Stile in `app/studio.css` (ADR 0019).

## Prüf-Schwerpunkte

- Gemerktes Modell wurde inzwischen gelöscht: Die App nimmt das erste passende, ohne Fehler.
- Ollama läuft, aber nur mit Modellen ohne `tools`: Anleitung mit Hinweis auf Schritt 2, nicht „Keine Verbindung“.
- Ollama antwortet nicht: Nach 2 Sekunden steht die Meldung da. Offen ist die Chrome-Nachfrage: Solange der DJ sie
  liest, darf die Prüfung nicht abbrechen (eigene, längere Frist von 60 Sekunden in der Anleitung).
- Eine fremde Webseite darf Ollama nach der Freigabe nicht nutzen können (unsichtbar): mit fremdem `Origin` 403.
- Kein Seitenaufruf fragt Ollama (unsichtbar): Test zählt Anfragen an Port 11434 vor dem ersten Klick.

## Fremde Dienste

| Dienst | Timeout | Bei Ausfall | Grenze des Tarifs | Wiederholung | Bedingungen |
|---|---|---|---|---|---|
| Ollama (lokal) | 2 s (Eintrag), 60 s (Anleitung), 120 s je Chat | Anleitung mit Meldung | keine | sicher, nur lesend | frei nutzbar |
| Vercel | – | Seite ist weg | rund 1 MB je Laden des Songkatalogs, erst bei der ersten Suche | sicher | erlaubt |

## Aufgaben

### Aufgabe 1: Songkatalog online

**Dateien:** Neu `public/songkatalog.json`. Ändern `scripts/songkatalog.ts`, `scripts/themenliste.ts`,
`lib/themenliste/verfuegbar.ts`, `.prettierignore`, `.gitignore`. Löschen `app/api/songkatalog/route.ts`,
`__tests__/api/songkatalog.test.ts` (der Test verschwindet mit der Route). Test `__tests__/lib/themenliste/verfuegbar.test.ts`.

**Schnittstellen:** Liefert `katalogLaden(abruf?): Promise<KatalogSong[]>` von `/songkatalog.json`, bei Status ≠ 200 der
Fehler „Der Songkatalog ließ sich nicht laden. Versuch es nochmal.“

- [x] Test: `katalogLaden` fragt `/songkatalog.json`, bei 404 kommt die neue Meldung → rot
- [x] Umsetzen, Datei aus `daten/` nach `public/` kopieren, beide Skripte auf `public/songkatalog.json` → grün
- [x] `npm run themenliste -- 'Rock der 80er'` → ein Vorschlag mit mindestens 30 Songs
- [x] `bash checks.sh`, Commit „Serve song catalog as static file“

### Aufgabe 2: Passende Modelle finden und merken

**Dateien:** Neu `lib/themenliste/ki.ts`, Test `__tests__/lib/themenliste/ki.test.ts`. Ändern `lib/themenliste/ollama.ts`
und sein Test, `scripts/themenliste.ts`.

**Schnittstellen:** Liefert
- `type KiStand = { art: "bereit"; modelle: string[] } | { art: "modell-fehlt" } | { art: "keine-verbindung" }`
- `kiPruefen(fristMs: number, abruf?: Abruf): Promise<KiStand>`
- `modellGemerkt(): string | null`, `modellMerken(name: string): void` (localStorage `musik-app:ki-modell`)
- `modellWaehlen(modelle: string[]): string` (gemerktes, wenn vorhanden, sonst das erste)
- `ollamaChat(modell: string, abruf?: Abruf): Chat`, die Konstante `MODELL` entfällt

- [x] Tests: `["completion","tools"]` zählt, `["completion"]` nicht, nur unpassende ergeben `modell-fehlt`; `TypeError`,
  Zeitlimit und Status 403 ergeben `keine-verbindung`; gelöschtes gemerktes Modell ergibt das erste → rot
- [x] Tests: `ollamaChat("abc")` schickt `model: "abc"`, bei 404 „Das Modell fehlt. Lade es mit: ollama pull abc“ → rot
- [x] Umsetzen; das Terminal-Skript nimmt das erste passende Modell → grün
- [x] `bash checks.sh`, Commit „Let DJ use any Ollama model with tools“

### Aufgabe 3: Anleitung

**Dateien:** Neu `app/ui/ki-anleitung.tsx`, Test `__tests__/ui/ki-anleitung.test.tsx`. Ändern `app/studio.css`,
`app/ui/raum-seite.tsx` (Bühne über die ganze Breite, Raum-Code im Kopf).

**Schnittstellen:** Nutzt `kiPruefen`, `modellWaehlen`, `modellMerken`. Liefert
`KiAnleitung({ start?: KiStand, onWeiter: () => void, onZurueck: () => void, zeigen, pruefen? })`. `start` zeigt gleich
die passende Meldung.

- [x] Tests: vor dem Klick keine Prüfung; „Verbindung prüfen“ führt je Stand zu „Nochmal prüfen“ mit Meldung oder zu
  „Thema eingeben“ mit Modellauswahl; eine andere Wahl wird gemerkt; Mac/Windows wechselt `launchctl setenv` und
  `setx`, der Befehl enthält `window.location.origin`; „Kopieren“ kopiert ihn; in anderen Browsern als Chrome, Edge
  und Co. steht der Hinweis → rot
- [x] Umsetzen nach Mock → grün
- [x] `bash checks.sh`, Commit „Add setup guide for local AI“

### Aufgabe 4: Eintrag mit Info-Knopf

**Dateien:** Ändern `app/ui/playlist-auswahl.tsx`, `app/ui/start.tsx`, `app/ui/startseite.tsx`,
`app/ui/themenliste-ansicht.tsx` (Überschrift, Prop `modell: string`), `app/studio.css`,
`lib/themenliste/verfuegbar.ts` (`themenlisteVerfuegbar` entfällt). Tests `start`, `startseite`, `raum-seite`,
`themenliste-ansicht`.

**Schnittstellen:** `PlaylistAuswahl` bekommt `onThemenliste?` und `onKiInfo?`, beide gesetzt, sobald der DJ angemeldet
ist. Die Startseite nennt Themenlisten immer.

- [x] Tests: Der Eintrag steht auch ohne Ollama da, und vor dem Klick geht keine Anfrage an Port 11434; Klick mit
  erreichbarer KI führt zu „Dein Thema“, ohne zur Anleitung mit Meldung; auf der Live-Seite ohne gemerktes Modell
  zuerst zur Anleitung ohne Anfrage; das „i“ mit Namen „So nutzt du eine lokale KI“ öffnet immer die Anleitung → rot
- [x] Umsetzen, Hinweis beim Überfahren und bei Tastaturfokus wie im Mock → grün
- [x] `bash checks.sh`, Commit „Open AI playlists from every room page“

### Aufgabe 5: Browser-Tests, Doku, Abnahme

**Dateien:** `e2e/design.spec.ts`, ADR 0017, `docs/tools/Ollama.md`, `docs/tools/Wikidata.md`, `docs/Glossar.md`,
`docs/Projektvision.md`, `CLAUDE.md` (Repo-Struktur), README.

- [x] Playwright: Anleitung in jedem Zustand bei 1280×720, 1512×830 und 2560×1300 ohne Scrollen, mit nachgebautem Ollama
- [x] Freigabe am eigenen Port prüfen: eigene Adresse 200, `https://example.com` 403
- [x] Doku anpassen, `plan-pruefer`, `/code-review medium` (Zugriff aufs lokale Netz), Funde durchgehen
- [x] CI grün, mergen, dann **Abnahme durch den Entwickler** auf der Live-Seite in Chrome: Info-Knopf, Einrichtung,
  eine fertige Playlist. Erst nach dem Merge möglich, weil Vorschauen keine Spotify-Anmeldung haben.

> [!note] Abweichungen
> Aufgabe 2 bis 4 kamen in einem Commit, weil die Modellwahl, die Anleitung und der Eintrag einander brauchen.
> `katalogLaden` liegt jetzt in `lib/themenliste/katalog.ts`, `verfuegbar.ts` ist entfallen.
> `onWeiter` der Anleitung übergibt das gewählte Modell. Den Zustand „anderer Browser“ misst kein Browser-Test, weil er
> nur unter https erscheint, sein Hinweis ist kürzer als der bei „Keine Verbindung“.
>
> `plan-pruefer` und `/code-review medium 149` (2026-12-27): alle Funde behoben, die sechs des Reviews je mit Test.
>
> **Abnahme (2026-12-27):** Der Entwickler hat auf der Live-Seite KI-Playlists erstellt und gespielt. Dabei gefunden und
> behoben: Künstler wurden ignoriert (PR 150), der Grund für fehlenden Ton blieb verborgen (PR 151), das zweite Spiel auf
> derselben Seite blieb stumm (PR 152 und 153). Offen bleibt Windows, dort hat es niemand getestet.
