---
titel: "ADR 0018: Klassiker nach Wikipedia-Sprachen"
status: akzeptiert
erstellt: 2026-12-26
tags: [adr, themenliste, daten, klassiker]
---

# ADR (Architecture Decision Record) 0018: Klassiker nach Wikipedia-Sprachen

## Kontext

Die Themenliste ([[0017-themenliste-mit-lokalem-agenten|ADR 0017]]) nimmt für Klassiker Songs von 1950 bis 2000, die mit
den meisten Wikipedia-Sprachen zuerst. Der Entwickler wollte stattdessen viel gespielte Songs, die oft in Playlists
vorkommen (Absprache vom 2026-12-26). Der Songkatalog kennt keine Abspielzahlen, also brauchte es eine weitere Quelle.
ListenBrainz (offener Dienst für Hördaten, Datenauszüge unter CC0) liefert je Song die Zahl der Hörer.

Gemessen am 2026-12-26 mit 2.741 Songs, je die ersten 100 der Liste, höchstens fünf je Interpret:

| | Wikipedia | Wikipedia + Hörer | Hörer nur als Filter (ab 5.000) |
|---|---|---|---|
| Rocksongs | 49 | 76 | 49 |
| Interpreten | 66 | 50 | 64 |
| Andere Songs als heute | – | 49 | 11 |

## Entscheidung

**Klassiker bleiben nach der Zahl der Wikipedia-Sprachen sortiert** (Entscheidung des Entwicklers vom 2026-12-26). Die
Liste ist damit am gemischtesten, und der Songkatalog braucht keinen zweiten Dienst. Am Code ändert sich nichts.

## Alternativen

- **Wikipedia und Hörerzahl zu gleichen Teilen:** bringt „Wonderwall“ und „Creep“, verdrängt aber „Waterloo“, „Y.M.C.A.“
  und „I Will Survive“. Vermutlich hören die Nutzer von ListenBrainz überdurchschnittlich viel Rock. Falsch zugeordnete
  Fassungen waren nicht der Hauptgrund: Nach der Korrektur bei den 400 bekanntesten Songs waren es 76 statt 74 Rocksongs.
  Verworfen.
- **Hörerzahl nur als Filter:** entfernt unbekannte Songs wie „Refrain“, aber auch „We Are the World“ und „The Sounds of
  Silence“, deren Hörerzahl trotz Korrektur sehr niedrig blieb. Verworfen.
- **Playlists von ListenBrainz:** machten die Liste in einer Probe nicht gemischter (38 statt 37 Rocksongs unter den
  ersten 50, vor der Korrektur der Fassungen). Eine ausdrückliche Erlaubnis für diese Daten fanden wir nicht. Verworfen.
- **Last.fm, Deezer, Spotify-Playlists:** nach ihren Bedingungen nicht nutzbar (Massenabruf, eigene Datenbank) oder durch
  ADR 0017 ausgeschlossen (keine Spotify-Daten für die KI). Verworfen.

## Konsequenzen

- Einzelne wenig bekannte Songs bleiben unter den Klassikern, zum Beispiel „Refrain“ und „Subways of Your Mind“.
- „Klassiker“ heißt in der App: in vielen Ländern bekannt, nicht: oft gespielt.
- Manche Songs stehen im Katalog unter einer Coverversion („Dancing Queen“ unter Meryl Streep). Das ist unabhängig von
  dieser Entscheidung und wird in Plan B bei der Suche in Spotify wichtig.
