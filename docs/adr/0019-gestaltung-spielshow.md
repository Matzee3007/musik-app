---
titel: "ADR 0019: Gestaltung „Spielshow“ und Wahl auf der Startseite"
status: akzeptiert
erstellt: 2026-12-27
tags: [adr, design, oberflaeche, ablauf]
---

# ADR (Architecture Decision Record) 0019: Gestaltung „Spielshow“ und Wahl auf der Startseite

Ersetzt [[0015-gestaltung-aktionsspalte|ADR 0015]]. Ändert [[0012-spielmodus-vor-der-playlist|ADR 0012]] und
[[0013-raum-erst-nach-modus-und-ort|ADR 0013]].

## Kontext

Die „Aktionsspalte“ gefiel dem Entwickler nicht: zu klein, zu grau, die Runde wirkte zerstreut, vor dem Spiel gab es
zu viele Schritte. Auf seinem 16:9-Monitor (2560×1440) blieb alles klein, weil die Größen feste Pixel waren. Der Mock
entstand in zwölf Fassungen, freigegeben am 2026-12-27:
`docs/plaene/2026-12-26-redesign-spielshow/mock-studio9.html`, Rahmen 1.

## Entscheidung

**Gestaltung**

- Dunkle Studiobühne „Pult“: links die Anzeigetafel, rechts Spielstand oder eigene Karte, unten Song und genau ein
  grüner Hauptknopf. Das Hintergrundlicht nimmt die Farbe der Kategorie an.
- Eigene Farbe Dunkelgrün `#1b7f4f`. Barlow Semi Condensed für große Zeilen, Hanken Grotesk für Text.
- **Mitwachsende Größen:** Alle Maße in `rem`. Ab 901 px Breite gilt
  `html { font-size: max(16px, min(100vw / 94.5, 100dvh / 51.875)) }`: bis 1512×830 wie im Mock, darüber wächst alles
  gemeinsam.
- **Rad:** fünf matte Kacheln in einem Außenrahmen aus Graphit, in Blender gerendert, als sechs Bildebenen (344 KB).
  Nur die Felder drehen sich. Die Skripte liegen in `docs/plaene/2026-12-26-redesign-spielshow/rad3d/`.

**Ablauf**

- Modus (Klassisch, Buzzer) und Ort (Lokal, Online) stehen auf der Startseite. Die eigenen Seiten dafür entfallen.
- Die App merkt sich die Wahl im `sessionStorage`, während der DJ bei Spotify ist. Nach der Rückkehr entsteht der Raum.
- Raum-Code, Spieler und Playlists stehen auf einer Seite, „Spiel starten“ ist dort der Hauptknopf.
- „Nächste Runde“ dreht das Rad sofort.
- Online sieht jeder seine Karte in jeder Phase. Im Buzzer-Modus zeigt die Auflösung statt der Notizen, wer richtig lag.

- Bei Bingo bleibt die Lösung klein unter dem Sieger stehen, online mit den Notizen: Andere dürfen in dieser Runde noch
  abhaken und auch gewinnen, dafür prüfen sie ihre Antwort ([[0002-spieler-pruefen-selbst|ADR 0002]]).
- Lokal zeigt das Handy die Kategorie erst, wenn das Rad am Tisch steht. Der Tisch schickt dafür `dreht` mit, ältere
  Handys ignorieren das Feld.

## Alternativen

- **Radkranz, Drehwand, Rille:** zu verspielt. „Klar“ war zu einfach, „Pult“ ohne Licht zu nüchtern.
- **Rad als Ring; Rahmen aus Stahl oder mit Lichtkante:** im Mock verglichen, Kacheln in Graphit gewählt.
- **3D-Szene im Browser:** Farben und Felder blieben im Code änderbar, braucht aber ein neues Paket und mehr
  Rechenleistung.
- **Feste Größen mit Stufen je Bildschirmbreite:** jede Stufe müsste einzeln abgestimmt werden.

## Konsequenzen

- Eine neue Kategorie oder Farbe braucht zusätzlich zum Eintrag in `lib/kategorien.ts` ein neues Rendern des Rads
  (2 Minuten in Blender). Das schränkt Architekturprinzip 3 ein. Wählbare Kategorien (Roadmap) brauchen dafür eine
  eigene Lösung.
- Feste Pixelwerte sind in der Oberfläche nur noch für Linien bis 1 px und in Media-Queries erlaubt.
- Das quadratische Bild der drehenden Felder ragt mit seinen Ecken über das Rad. Die Seite schneidet es mit
  `overflow: clip` ab, sonst blinkt eine Scrollleiste und alles wackelt.
- Der Raum entsteht erst nach der Anmeldung oder mit der Demo, wie bisher nicht schon beim Wählen (ADR 0013).
