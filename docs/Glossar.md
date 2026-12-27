---
titel: Glossar
status: aktiv
erstellt: 2026-10-18
tags: [glossar, fachbegriffe]
---

# Glossar

Fachbegriffe der Musik-App, eines Musik-Bingos als Web-App für Spieleabende mit Freunden.
Gehört zu [[projects/musik-app/docs/Projektvision|Projektvision]]. Technische Abkürzungen stehen in `~/claude-ecosystem/docs/Abkürzungen.md`.

## Begriffe

**Raum**:
Der virtuelle Ort eines Spieleabends, dem die Spieler mit einem Raum-Code von ihrem Handy aus beitreten; er besteht,
bis der DJ ihn am Tisch schließt.
_Nicht verwenden_: Lobby, Session

**Raum-Code**:
Vier Buchstaben, die einen Raum benennen; der Tisch zeigt sie zusammen mit einem QR-Code, der auf den Raum verlinkt.
_Nicht verwenden_: PIN, Passwort

**Ausschnitt**:
Der Teil eines Songs, der in einer Runde abgespielt wird, wahlweise eine einstellbare Länge oder der ganze Song.
_Nicht verwenden_: Preview, Vorschau

## Ablauf

**Spieleabend**:
Mehrere Spiele mit denselben Leuten im selben Raum; über ihn zählt das Scoreboard die Siege.

**Spiel**:
Alle Runden vom Austeilen der Karten bis zum Bingo.
_Nicht verwenden_: Partie, Runde

**Runde**:
Ein Durchgang aus Rad drehen, einem Song, Aufschreiben und Auflösung.
_Nicht verwenden_: Zug, Song (für den Durchgang)

**Auflösung**:
Der Moment, in dem der Tisch nach „Lösung anzeigen“ die Lösung der Runde zeigt: die Lösung der gedrehten Kategorie
hervorgehoben, die übrigen Angaben zum Song als Zusatzinfo.
_Nicht verwenden_: Reveal, Aufdecken

**Stapel**:
Die Songs, die in diesem Spiel noch nicht gelaufen sind; ist er leer, mischt der DJ neu oder wählt eine andere
Playlist.
_Nicht verwenden_: Queue, Warteschlange

**Bingo**:
Fünf abgehakte Felder in einer Reihe auf einer Karte, waagerecht, senkrecht oder diagonal; wer es in der Runde des
ersten Bingos hat, gewinnt das Spiel.

**Stechen**:
Eine einstellbare Verlängerung, wenn mehrere Spieler in derselben Runde Bingo haben: Nur sie spielen weiter, und wer
als Einziger richtig liegt, gewinnt. Standard ist, dass alle mit Bingo gemeinsam gewinnen.

**Vorbereiten**:
Eine Playlist einmalig laden, die Erscheinungsjahre ihrer Songs ermitteln und speichern; danach ist sie spielbereit.
Songs, die sich nicht abspielen lassen (Podcast-Folgen, lokale Dateien), werden dabei übersprungen.

**Themenliste**:
Eine Songliste für ein ganzes Spiel, die ein KI-Agent zu einem Thema des DJs zusammenstellt; der DJ wählt sie anstelle
einer eigenen Playlist.
In der App heißt sie „KI-generierte Playlist“.
_Nicht verwenden_: Themenrunde (eine Runde ist ein einzelner Song)

**Songkatalog**:
Die mit der App ausgelieferte Sammlung bekannter Songs aus Wikidata, aus der der Agent eine Themenliste zusammenstellt.
Hat er zu einem Künstler zu wenige Songs, kommen sie aus der Spotify-Suche.
_Nicht verwenden_: Datenbank, Bibliothek

**Demo**:
Ein Spiel ohne Spotify-Anmeldung mit der festen Songliste aus Phase 1 und ohne Musik, zum Ausprobieren und Testen.
_Nicht verwenden_: Offline-Modus, Testmodus

## Rollen und Geräte

**Lokaler Modus**:
Alle sitzen im selben Raum, der Laptop ist der Tisch und spielt die Musik, die Spieler haben ihre Karte auf dem Handy.
_Nicht verwenden_: Offline-Modus, Party-Modus

**Online-Modus**:
Jeder spielt an seinem eigenen Gerät an einem anderen Ort; es gibt keinen Tisch, jeder sieht Rad und Auflösung selbst,
und der DJ streamt den Ton an alle ([[0008-online-modus-mit-ton-vom-dj|ADR 0008]]).
_Nicht verwenden_: Remote-Modus, Discord-Modus

**Tisch**:
Das gemeinsame Gerät (meist der Laptop), das Rad, Musik und Auflösung zeigt; es hat keine Karte.
_Nicht verwenden_: Host, Spielbrett

**DJ**:
Die Person, die den Raum eröffnet, sich bei Spotify anmeldet und den Tisch bedient; sie kann zusätzlich als Spieler
beitreten. Im Online-Modus spielt sie immer mit und streamt den Ton an alle.
_Nicht verwenden_: Spielleiter, Admin

**Spieler**:
Eine Person, die mit Karte und Notizfläche auf dem eigenen Handy mitspielt.
_Nicht verwenden_: Mitspieler, User

**Buzzer**:
Ein Knopf oder Tastensignal, mit dem ein Spieler einen Antwortversuch beansprucht.

**Tafel**:
Die große Anzeige links am Tisch und bei jedem im Online-Modus: Rad, Kategorie, Lösung oder Sieger.
_Nicht verwenden_: Bühne, Bildschirm

## Karte und Kategorien

**Erscheinungsjahr**:
Das Jahr, in dem die Aufnahme eines Songs zum ersten Mal veröffentlicht wurde, ermittelt über MusicBrainz und vom DJ
korrigierbar; nicht das Jahr des Albums, auf dem der Song bei Spotify liegt.
_Nicht verwenden_: Original-Jahr, Album-Jahr

**Kategorie**:
Die Art der Frage einer Runde, z. B. Titel oder Jahr ±3, mit eigener Farbe; das Rad wählt sie zufällig.

**Karte**:
Das 5×5-Raster eines Spielers, auf dem jede der fünf Kategorien genau fünfmal zufällig verteilt ist; jede Karte ist
anders.
_Nicht verwenden_: Scorecard, Bingo-Karte (im Code)

**Feld**:
Ein Kästchen der Karte mit dem Namen einer Kategorie; wer in einer Runde richtig liegt, hakt ein freies Feld dieser
Kategorie nach eigener Wahl ab. In der Farbe der Kategorie leuchtet es, solange es abgehakt werden darf.

**Spielstand**:
Die Liste aller Spieler mit der Zahl ihrer abgehakten Felder, meiste zuerst.
_Nicht verwenden_: Scoreboard (die Wertung über einen ganzen Spieleabend)

**Notizfläche**:
Ein Textfeld auf dem Handy des Spielers, in das er seine Antwort tippt; es leert sich bei jeder neuen Runde und lässt
sich abschalten, wenn auf Papier geschrieben wird. Online hat auch der DJ eine; dort ist sie in der Auflösung gesperrt,
und alle sehen die Notizen aller (ADR 0016).
_Nicht verwenden_: Antwortfeld, Eingabe
