---
titel: Lernjournal Phase 4 - Redesign Spielshow
status: aktiv
phase: 4
erstellt: 2026-12-27
tags: [lernjournal, phase-4, design, mock, blender, dependabot, git]
---

# Lernjournal Phase 4: Redesign Spielshow

Fortsetzung von [[Lernjournal Phase 4 - Themenliste mit lokalem Agenten]]. Gehört zu [[projects/musik-app/docs/Projektvision|Projektvision]].
Die Session begann am 2026-12-26 abends und endete nach Mitternacht.

## Erledigt

- [x] Online-Spieler sehen nach der Auflösung, wenn das Jahr unsicher ist (PR #143)
- [x] `.github/dependabot.yml`: `next` und `react` nicht mehr in `npm-klein`, sieben Tage Wartezeit für neue Pakete (PR #144)
- [x] Alte Review-Funde aus PR #65, #66, #74, #85 und #88 geprüft und geschlossen
- [x] 14 alte Branches lokal und 14 auf GitHub gelöscht
- [ ] Redesign: Mock in elf Fassungen, die Wahl des Rads und die Freigabe des ganzen Mocks fehlen noch. Letzter Stand:
  `docs/plaene/2026-12-26-redesign-spielshow/mock-studio8.html`

## Entscheidungen

| Art | Entscheidung | Warum | Wer |
|---|---|---|---|
| Design | Die heutige Oberfläche wird ersetzt | Gefällt nicht, Runde ist zerstreut, zu viele Schritte vorher, zu klein und zu grau | Entwickler |
| Design | Stil: Studiobühne „Pult“ (Variante b aus `mock-studio.html`), dunkel, modern, wie eine Spielshow, aber nicht verspielt | Radkranz, Drehwand und Rille waren zu verspielt, „Klar“ zu einfach, „Pult“ ohne Licht zu nüchtern | Entwickler |
| Design | Persönliche Note: die eigene Farbe, Dunkelgrün | Im Mock mit elf Farben verglichen | Entwickler |
| Design | Schrift: Barlow Semi Condensed für große Zeilen | Saira gefiel nicht ganz | Entwickler |
| Design | Startseite: Anordnung 2, zuerst Lokaler Modus oder Online-Modus, dann Klassisches Bingo oder Buzzer-Modus | Es soll sofort klar sein, was man spielen kann | Entwickler |
| Design | Rad: fünf Felder, matt, klar erkennbare Kategoriefarben, als 3D-Gegenstand gerendert | Gezeichnete Räder wirkten KI-generiert | Entwickler |
| Produkt | „Nächste Runde“ dreht das Rad sofort | Ein Klick weniger | Entwickler |
| Produkt | Modus und Ort stehen auf der Startseite, die eigene Seite danach entfällt | Eine Seite weniger | Entwickler |
| Produkt | Online ist die eigene Karte in jeder Phase zu sehen | Fehlte im Mock | Entwickler |
| Produkt | Buzzer: ohne eindeutige Jahreszahl entscheidet die Gruppe; „Das ist Queen“ ist richtig, „Queen oder Abba“ strittig; wer während einer Antwort beitritt, hört sie nicht | Bestätigt aus [[Lernjournal Phase 4 - Buzzer-Modus live]] | Entwickler |
| Technik | 25 ISRCs je MusicBrainz-Anfrage, Vergleich mit 89 ISRCs aus der MusicBrainz-Suche | Bestätigt aus [[Lernjournal Phase 4 - Schnelleres Vorbereiten]] | Entwickler |
| Prüfen | `checks.sh` baut auch die App; Codex fragt vor Browser-Aktionen; Dependabot-PRs einzeln und vorher mit `main` zusammengeführt; PR #111 ohne Review | Bestätigt aus [[Lernjournal Phase 4 - Sicherheitswarnungen und Stack-Paket]] | Entwickler |
| Bauen | Das Rad kommt als sechs fertige Bildebenen in die App, nicht als 3D-Szene im Browser | Kein neues Paket, nur Bilder | ungefragt |
| Produkt | Im Buzzer-Modus zeigt die Auflösung online statt der Notizen, wer richtig lag | Nur der Gewinner hakt ab ([[0011-buzzer-modus-mit-lokaler-ki\|ADR 0011]]) | ungefragt |

## Befehle: Rad rendern

```bash
cd docs/plaene/2026-12-26-redesign-spielshow/rad3d
blender -b -P rad_modern.py -- <schrift.ttf> render 1300 40 kacheln ring
python3 ebenen.py render/kacheln ebenen/kacheln
```

- `blender -b -P …`: startet Blender ohne Fenster und führt das Skript aus. 1300 ist die Bildgröße in Pixeln, 40 die
  Zahl der Lichtproben je Bildpunkt, danach folgen die gewünschten Räder.
- `<schrift.ttf>`: „Barlow Semi Condensed Bold“ von Google Fonts, liegt nicht im Repo.
- `ebenen.py`: setzt Licht und Glanz zu einer durchsichtigen Ebene zusammen und speichert alles als WebP.

## Neu gelernt

### Rendern in Ebenen

Rendern heißt, aus einem 3D-Modell ein Bild mit echtem Licht zu berechnen. Dreht man so ein Bild, dreht sich das Licht
mit und es wirkt falsch. Deshalb sind Felder, Fassung, Licht, Nabe und Zeiger eigene Bilder: Nur die Felder drehen sich,
das Licht bleibt stehen.

### Rückmeldungen klein umsetzen

„Etwas weniger KI-Look“ wurde zu einem radikalen Umbau, und der vorige Mock war „deutlich besser“. Danach half der
Vergleich Alt gegen Neu nebeneinander und die Regel, nur das Genannte zu ändern.

## Fehler und Lösungen

### Mock öffnet sich nicht, obwohl der Befehl erfolgreich war

- **Wo:** `open <datei>` für den ersten Mock.
- **Ursache:** sehr wahrscheinlich ging die Adresse an einen von drei unsichtbaren Chrome-Prozessen aus dem Projekt
  `portfolio`.
- **Lösung:** Prozesse nach Rückfrage beendet, Mocks per AppleScript im vorderen Chrome-Fenster öffnen.
- **Prüfen:** Adresse und Titel des aktiven Tabs auslesen, nicht nur, ob Chrome vorn ist.

### `ReferenceError: StructRNA of type Material has been removed`

- **Wo:** `rad.py` beim Rendern der Lichtebene.
- **Ursache:** Das Material entstand, bevor `neu()` die Szene leerte.
- **Lösung:** Material erst nach `neu()` anlegen.
- **Prüfen:** Das Skript rendert alle Ebenen ohne Abbruch.

### Lösung „1992 bis 1998“ am Tisch abgeschnitten

- **Wo:** heutige App bei 1280×800, Kategorie „Jahr ±3“.
- **Ursache:** nicht untersucht.
- **Lösung:** noch offen, soll das Redesign mit erledigen.
- **Prüfen:** nach dem Umbau bei 1280×800 ansehen.

## Aus dem Chat

-

## Offene Fragen

- Welches Rad: Kacheln oder Ring? Empfehlung von Claude: Kacheln.
- Wirken die Mocks auf echten Handys, in Safari und vom Sofa aus? Geprüft wurde nur in Chromium.
- Greifen die neuen Dependabot-Gruppen? Zeigt sich erst beim nächsten wöchentlichen Lauf.

## Nächste Schritte

1. Rad wählen und den ganzen Mock freigeben.
2. Entscheidung als ADR festhalten, Plan schreiben, danach bauen.
