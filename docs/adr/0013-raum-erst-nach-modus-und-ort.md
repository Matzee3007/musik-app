---
titel: "ADR 0013: Raum erst nach Modus und Ort"
status: akzeptiert
erstellt: 2026-12-21
tags: [adr, raum, oberflaeche, ablauf]
---

# ADR (Architecture Decision Record) 0013: Raum erst nach Modus und Ort

Ändert [[0012-spielmodus-vor-der-playlist|ADR 0012]] und den Ablauf aus
[[projects/musik-app/docs/plaene/2026-11-09-raum-offen-buehne|Plan „Raum offen“]].

## Kontext

Bisher eröffnete der DJ auf der Startseite zuerst den Raum („Am Tisch spielen“ oder „Online spielen“). Danach kamen
Spotify-Anmeldung, Modus-Wahl und Playlist. Die Kachel mit Code und QR-Code stand damit schon da, bevor feststand, wie
gespielt wird. Der Entwickler wollte am 2026-12-21, dass sie erst erscheint, wenn Modus gewählt und Lobby eröffnet
sind.

## Entscheidung

> Geändert am 2026-12-27 durch [[0019-gestaltung-spielshow|ADR 0019]]: Modus und Ort stehen auf der Startseite, die
> eigenen Seiten dafür entfallen.

- Ablauf mit Supabase: Startseite (Mit Spotify anmelden, Demo starten, Raum-Code eingeben) → Modus → Ort (Am Tisch
  oder Online mit Namen) → Lobby mit Code, QR-Code und Spielern → Playlist bzw. Spiel.
- Raum und Realtime-Kanal entstehen erst mit der Wahl des Orts. Vorher gibt es keinen Code.
- Der Raum speichert seinen Modus (`TischRaum.modus`). Nach dem Neuladen öffnet ein gespeicherter Raum die Lobby mit
  diesem Modus. Ein Raum aus älteren Versionen ohne Modus spielt klassisch.
- „Modus ändern“ auf der Playlist-Seite ändert nur den Modus des offenen Raums, Code und Spieler bleiben.
- „Raum schließen“ führt zurück zur Modus-Wahl.
- In der Lobby ohne Anmeldung (z. B. nach dem Neuladen einer Demo) stehen „Mit Spotify anmelden“ und „Demo starten“.
- Ohne Supabase bleibt es wie bisher: keine Modus-Wahl, kein Raum.

## Alternativen

- **Raum wie bisher am Anfang, Kachel nur ausblenden:** weniger Umbau, aber der Code existierte trotzdem vor dem
  Modus. Spieler hätten in einen Raum ohne festen Modus beitreten können.
- **Modus ganz am Anfang, vor der Anmeldung:** spart einen Schritt nach der Anmeldung. Die Rückkehr von Spotify hätte
  den gewählten Modus aber zwischenspeichern müssen.

## Konsequenzen

- Die Ansicht „Raum offen, noch nicht angemeldet“ (`app/ui/raum-offen.tsx`) entfällt.
- Spieler können erst ab der Lobby beitreten.
- Die Browser-Tests klicken einen längeren Weg bis zum Raum (Demo → Modus → Ort).
- Im Online-Raum erscheint „Ton teilen“ erst nach der Lobby. In der Lobby läuft noch kein Song.
- Aus ADR 0012 gelten nicht mehr: „Abmelden und Demo beenden setzen den Modus zurück“ (im offenen Raum bleibt der
  Modus des Raums) und „Die Demo im Raum startet gleich das Spiel“ (sie führt erst in die Lobby, dort „Spiel starten“).
