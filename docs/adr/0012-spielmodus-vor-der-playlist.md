---
titel: "ADR 0012: Spielmodus vor der Playlist wählen"
status: akzeptiert
erstellt: 2026-12-20
tags: [adr, spielregeln, buzzer, oberflaeche]
---

# ADR (Architecture Decision Record) 0012: Spielmodus vor der Playlist wählen

Ändert eine Regel aus [[0011-buzzer-modus-mit-lokaler-ki|ADR 0011]].

## Kontext

Laut ADR 0011 wählt der DJ den Modus beim Start jedes Spiels. Gebaut war das als kleiner Schalter „Klassisch | Buzzer“
am Tisch, sichtbar nur vor dem ersten Drehen des Rads, in der Demo als zwei Start-Knöpfe. Nach dem Release am
2026-12-19 fand der Entwickler den Buzzer-Modus auf der Live-Seite nicht. Er soll ein eigener Spielmodus sein, den man
vor der Playlist wählt.

## Entscheidung

> Geändert am 2026-12-27 durch [[0019-gestaltung-spielshow|ADR 0019]]: Modus und Ort stehen auf der Startseite, die
> eigenen Seiten dafür entfallen.

> Geändert am 2026-12-21 durch [[0013-raum-erst-nach-modus-und-ort|ADR 0013]]: Modus und Ort kommen vor dem Raum,
> der Raum entsteht erst danach. Raum schließen führt zurück zur Modus-Wahl.

- Im Raum kommt nach der Spotify-Anmeldung eine eigene Seite „Wie wollt ihr spielen?“ mit zwei großen Karten,
  Klassisch und Buzzer (Mock-Variante A, 2026-12-20). Ein Klick wählt den Modus und führt zur Playlist-Auswahl.
- Die Demo im Raum fragt genauso zuerst nach dem Modus und startet danach gleich das Spiel.
- Die Playlist-Seite zeigt den gewählten Modus mit „ändern“, das zurück zur Modus-Wahl führt.
- „Neues Spiel“ behält den Modus. Der Schalter am Tisch und die zwei Start-Knöpfe der Demo entfallen.
- Ohne Raum (ohne Supabase) gibt es keine Modus-Wahl, denn der Buzzer braucht die Handys im Raum.
- Abmelden und Raum schließen setzen den Modus zurück, ebenso „Demo beenden“ ohne Spotify-Anmeldung.

## Alternativen

- **Modus vor der Spotify-Anmeldung:** steht ganz am Anfang, aber die App müsste sich die Wahl über die Weiterleitung
  zu Spotify merken.
- **Schalter am Tisch zusätzlich behalten:** zwei Stellen für dieselbe Wahl, und der Schalter wird weiter übersehen.
- **Varianten B (Auswählen, dann Weiter) und C (kompakte Liste):** B kostet einen Klick mehr, C erklärt die
  Buzzer-Regeln nur in einer Zeile.

## Konsequenzen

- Ein Raum kann weiter beide Modi enthalten, der Wechsel läuft über „Andere Playlist“ und „ändern“ statt über den Tisch.
- `SpielAnsicht` und `VorbereitenAnsicht` bekommen den Modus von außen, `Tisch` kennt keinen Schalter mehr.
- Die Browser-Tests klicken im Raum statt „Spiel starten“ die Karte „Klassisch“.
