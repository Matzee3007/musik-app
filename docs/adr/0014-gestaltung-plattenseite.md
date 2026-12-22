---
titel: "ADR 0014: Gestaltung „Plattenseite“"
status: abgelöst durch ADR 0015
erstellt: 2026-12-21
tags: [adr, design, oberflaeche]
---

# ADR (Architecture Decision Record) 0014: Gestaltung „Plattenseite“

Ersetzt den Stil „Anthrazit und Messing“ aus
[[projects/musik-app/docs/plaene/2026-10-22-design-ueberarbeitung|Plan Design-Überarbeitung]].

## Kontext

Der Look „Anthrazit und Messing“ mit Barlow wirkte auf den Entwickler zu KI-generiert: gleich große Kacheln, runde
Knöpfe, goldener Akzent ohne Bezug zum Spiel. Er wollte am 2026-12-21 ein authentisches, weiter dunkles und elegantes
Aussehen. Grundlage waren Gestaltungsregeln aus den Repos Hallmark und Impeccable, zusammengefasst im
[[projects/musik-app/docs/plaene/2026-12-21-redesign-plattenseite/design-brief|Design-Brief]].

## Entscheidung

Variante V1 „Plattenseite“ mit der Fortschrittslinie aus V3, freigegeben als `mock-final.html` im Plan-Ordner
[[projects/musik-app/docs/plaene/2026-12-21-redesign-plattenseite|Plan Redesign Plattenseite]].

- Bild: Die App ist eine Schallplattenhülle. Der Raum-Code steht auf dem Plattenlabel, die Spieler stehen als
  Trackliste da, Klassisch ist „Seite A“, Buzzer „Seite B“.
- Farben als Tailwind-Tokens in `app/globals.css`:

  | Token | Wert | Wofür |
  |---|---|---|
  | `grund` | `#0C110F` | Seitengrund, Schwarz mit Grünstich |
  | `flaeche` | `#131B17` | Flächen |
  | `ebene` | `#1A251F` | erhöhte Flächen |
  | `linie` | `#20352B` | Haarlinien |
  | `rand` | `#3A7A65` | Ränder bei Fokus und Auswahl |
  | `akzent` | `#A8D8C2` | Seladon: Hauptaktion, Auswahl, Code |
  | `licht` | `#E3ECE6` | Text |
  | `gedaempft` | `#9DB3A8` | Nebentext |
  | `signal` | `#D08A76` | Buzzer und Fehler |
  | `rost` | `#5C2A24` | Fläche hinter Buzzer und Fehlern |

- Schriften über `next/font/google`: Jost für Schilder (`font-schild`), Onest für Text (`font-sans`), Newsreader für
  Seitenbuchstaben und Tracknummern (`font-ziffer`). Barlow entfällt.
- Knöpfe eckig mit 4 px Radius, Trennung über Haarlinien statt Schatten und Kacheln.

## Alternativen

- Runde 1, A/B/C: hellere und farbigere Richtungen, abgelehnt („soll dunkel und elegant bleiben“).
- Runde 2, D1 bis D3: D3 gefiel, aber zu viel Grün. Daraus wurde „hauptsächlich Schwarz mit grünen Details“.
- Runde 3, S1 und S2: S2 gefiel, wirkte aber noch zu schlicht.
- Runde 4, V2 und V3: Statt V2 oder V3 wurde V1 gewählt. Von V3 kam nur die Fortschrittslinie dazu.
- Alten Stil behalten und nur die Kachel verschieben: löst das Problem „wirkt KI-generiert“ nicht.

## Konsequenzen

- Tisch, Rad und Handy-Karte erben die neuen Farben und Schriften sofort, weil sie dieselben Token-Namen nutzen. Ihr
  Aufbau im neuen Stil folgt in einem späteren Plan.
- Die QR-Farben kommen aus `licht` und `grund`.
- Neue Oberflächen folgen dem Design-Brief.
