---
titel: "ADR 0015: Gestaltung „Aktionsspalte“"
status: abgelöst durch ADR 0019
erstellt: 2026-12-22
tags: [adr, design, oberflaeche]
---

# ADR (Architecture Decision Record) 0015: Gestaltung „Aktionsspalte“

Ersetzt [[0014-gestaltung-plattenseite|ADR 0014]].

## Kontext

Die „Plattenseite“ (ADR 0014) gefiel dem Entwickler nach dem Merge am 2026-12-21 überhaupt nicht. Als Vorbilder
dienten Gestaltungsdateien aus [awesome-design-md](https://github.com/voltagent/awesome-design-md). Der Agent
`quellen-leser` prüfte acht davon, der `mock-bauer` baute in drei Runden Mocks. Wünsche des Entwicklers: dunkel wie
Variante A (Vorbild The Verge), weniger Mint, die Zeitleisten behalten, und vor allem: „Es soll für jeden direkt
ersichtlich werden, wo man klicken muss.“

## Entscheidung

Variante **B3 Aktionsspalte** aus
[[projects/musik-app/docs/plaene/2026-12-22-redesign-aktionsspalte|Plan Redesign Aktionsspalte]], Mock
`docs/plaene/2026-12-22-redesign-aktionsspalte/mock.html?v=b3`.

- Jeder Screen hat genau einen gefüllten Hauptknopf (weiß, mindestens 64 px). Alle anderen Knöpfe haben einen Rahmen. Ausnahme ist die Startseite mit einem
  Knopf je Weg (DJ und Mitspieler). Ergänzt am 2026-12-25: Auch „BUZZERN“ bleibt gefüllt (golden, `#caa253`). Er ist das
  Spielgerät und soll sofort auffallen (Entscheidung des Entwicklers).
- Am Laptop steht links die feste Spalte „Was jetzt?“ mit einem Satz Anleitung, Hauptknopf und Nebenaktionen, rechts
  nur Inhalt. Am Handy steht die Spalte oben (Start, Modus, Ort, Lobby, Beitritt). Im Spiel zeigt das Handy statt der
  Spalte einen kompakten Kasten „Was jetzt?“ über der Karte, damit Karte und Notizen bei 360 × 780 px ohne Scrollen
  passen (Entscheidung des Entwicklers am 2026-12-23).
- Am Tisch steht der Song (Cover, Titel, Interpret, Jahr, Jahrzehnt) in der Spalte, groß im Inhalt nur die Lösung der
  Kategorie (Entscheidung des Entwicklers am 2026-12-22, Plan Aufgabe 6).
- Auswahlen (Modus, Ort, Playlist) sind Karten mit „Auswählen“. Weiter geht es mit dem Hauptknopf „Weiter“.
- Farben als Tailwind-Tokens: `grund` #131313, `flaeche` #1b1b1b, `ebene` #262626, `linie` #2e2e2e, `rand` #8a8a8a,
  `akzent` und `licht` #ffffff, `gedaempft` #a8a8a8, `signal` #ff6b5a, `rost` #3a1a16, `fokus` #4cc3ff, `verbunden`
  #3cffd0.
- Schriften über `next/font/google`: Anton (Anzeigen), DM Sans (Text), Space Mono (Zeitstempel, Codes).
- Kategoriefarben ohne Mint: Titel #ffe14d, Interpret #ff7ac0, Jahrzehnt #ff8a3d, Jahr #4cc3ff, Jahr ±3 #b49cff.
- Am Tisch zeigt eine Zeitleiste die gespielten Songs mit Uhrzeit, erst nach ihrer Auflösung.
- Von Vorbildern kommen nur Gestaltungswerte, kein Logo, kein Markenname, keine lizenzierte Schrift.

## Alternativen

- Runde 1: A Club-Redaktion (Vorbild The Verge), B Hörraum (Suno), C Konsolenblech (Nintendo 2001). A gefiel am
  besten, aber zu viel Mint und das Layout nicht.
- Runde 2: A1 Rückgrat, A2 Bühne und Protokoll, A3 Ticker, jeweils mit der Zeitleiste als Aufbau. Das Layout gefiel
  nicht, es war nicht klar, wo man klickt.
- Runde 3: B1 Ein Knopf unten, B2 Geführte Schritte. B3 wurde gewählt.
- Spotify als Vorbild: verworfen, weil fast das abgelehnte Schwarz-Grün, und eine App, die Spotify einbindet, sähe
  wie ein offizielles Spotify-Produkt aus.

## Konsequenzen

- Alle Screens ziehen in die Aktionsspalte, auch Tisch und Beitritt. Die Handy-Karte bekommt nur den Kasten „Was jetzt?“.
- Die Fortschrittslinie und das Plattenlabel aus ADR 0014 entfallen.
- Modus, Ort und Playlist brauchen zwei Klicks (Auswählen, Weiter).
- Der Spielzustand bekommt einen Verlauf der Runden (nur am Tisch, nicht gespeichert, nicht an die Handys geschickt).
