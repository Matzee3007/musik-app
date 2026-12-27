---
titel: Wikidata
status: aktiv
erstellt: 2026-12-26
tags: [tools, wikidata, sparql, songkatalog, themenliste]
---

# Wikidata

Teil der [[projects/musik-app/docs/tools/Tools Übersicht|Tools Übersicht]]. Plan:
[[2026-12-25-themenliste-katalog-und-agent]], Begriff im [[projects/musik-app/docs/Glossar|Glossar]]: Songkatalog.

## Was ist das?

Die freie Datenbank hinter Wikipedia, gepflegt von Freiwilligen. Jeder Eintrag hat eine Kennung (`Q…`) und
Eigenschaften (`P…`). Die Daten stehen unter CC0 (Creative Commons Zero: frei nutzbar, ohne Bedingungen).

## Wofür nutzen wir es?

Für den **Songkatalog**: Titel, Interpreten, Jahr, Genres, Land, Sprache und Bekanntheit. Der Agent der Themenliste
sucht darin, statt Songs aus dem Gedächtnis zu nennen. Im Versuch waren solche Vorschläge oft falsch.

## Wichtige Begriffe

- **SPARQL** (SPARQL Protocol and RDF Query Language): die Abfragesprache von Wikidata, ähnlich wie SQL.
  `?song wdt:P175 ?interpret` heißt: „finde Songs und ihren Interpreten“.
- **Eigenschaften, die wir nutzen:** `P31` Art des Eintrags, `P577` Datum, `P175` Interpret, `P136` Genre (bei Song
  und Interpret), `P279` Untergruppe von, `P407` Sprache, `P27` Staatsangehörigkeit, `P495` Herkunftsland.
- **Sitelinks:** Zahl der Wikipedia-Sprachen mit einem Artikel. Unser Maß für Bekanntheit.

## Wie haben wir es eingerichtet?

Kein Konto, kein Schlüssel. Der Code:

- `lib/themenliste/wikidata.ts`: viele kleine Abfragen nacheinander, je Paket 500 Songs. Bei einem Fehler bis zu vier
  Versuche mit 10, 20 und 30 Sekunden Pause. Der User-Agent enthält keine persönlichen Daten.
- `scripts/songkatalog.ts`: schreibt `public/songkatalog.json` erst nach dem vollständigen Lauf. Die Datei liegt seit dem
  2026-12-27 im Repo (6 MB, gepackt 1 MB), damit auch die Live-Seite sie ausliefert.

## Alle bisher benutzten Befehle

```bash
npm run songkatalog    # Songkatalog laden oder erneuern, 10 bis 16 Minuten
```

## Grenzen und Fehler

| Was | Ursache | Lösung |
|---|---|---|
| Zeitlimit oder Status 500 | Eine Abfrage darf höchstens 60 Sekunden rechnen | kleine Abfragen, `hint:Query hint:optimizer "None"` |
| Status 429 | zu viele Anfragen gleichzeitig | nacheinander fragen, bei Fehlern warten |
| `Wikidata antwortet nicht (…)` | vier Versuche ohne Erfolg | später erneut starten, der alte Katalog bleibt erhalten |
| `Wikidata antwortet nicht (fetch failed)` nach langer Laufzeit | Der Mac war zugeklappt und schlief (2026-12-26, Abbruch nach 81 Minuten) | Mac aufgeklappt lassen, neu starten. `caffeinate -i` im Befehl verhindert nur den Ruhezustand bei Untätigkeit |
| Falsches Land, z. B. SE bei „My Heart Will Go On“ | Am Eintrag stehen auch Interpreten von Coverversionen, hier neben Céline Dion drei weitere | Ein Land zählt nur, wenn mindestens die Hälfte der Interpreten von dort kommt. Hilft bei einzelnen Covern, bei diesem Song nicht |
| Popsongs in Hip-Hop-Listen, z. B. „Bye Bye Baby“ von Madonna | Wikidata nennt beim Song nur Hip-Hop als Genre | Songs, deren Interpret für das Genre steht, kommen zuerst |
| Unerwarteter Interpret an erster Stelle | gleiche Ursache | offen, wichtig für die Suche bei Spotify (Plan B) |
