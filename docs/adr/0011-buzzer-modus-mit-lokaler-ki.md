---
titel: "ADR 0011: Buzzer-Modus mit lokaler KI"
status: akzeptiert
erstellt: 2026-12-17
tags: [adr, spielregeln, buzzer, ki, online-modus]
---

# ADR (Architecture Decision Record) 0011: Buzzer-Modus mit lokaler KI

## Kontext

Der bisherige Modus lässt alle Spieler ihre Antwort selbst prüfen ([[0002-spieler-pruefen-selbst|ADR 0002]]). Gewünscht
ist ein zusätzlicher Modus für lokale und Online-Spiele: Der erste Buzzer erhält einen Antwortversuch. Eine falsche
Antwort soll die Lösung nicht verraten, damit weitergespielt werden kann. Die Antwort wird gesprochen und soll ohne
laufende Tokenkosten bewertet werden.

## Entscheidung

- Der Buzzer-Modus kommt zusätzlich zum bisherigen Modus. ADR 0002 gilt weiterhin für den bisherigen Modus.
- Der DJ wählt den normalen oder den Buzzer-Modus beim Start jedes Spiels; ein Raum kann beide Modi enthalten.
  Geändert am 2026-12-20: Gewählt wird auf einer eigenen Seite vor der Playlist ([[0012-spielmodus-vor-der-playlist|ADR 0012]]).
- Der Spieler spricht nach dem Buzzer ins Mikrofon seines Geräts. Im Online-Modus wird die Antwort über die Website
  an die anderen Spieler übertragen.
- Die KI läuft lokal auf dem Gerät des DJs und vergleicht die gesprochene Antwort mit der verborgenen Lösung des
  aktuellen Songs. Für die Bewertung gibt es keinen KI-Dienst im Internet und keine Tokenkosten; externe Recherche
  per RAG ist nicht vorgesehen.
- Bei falscher Bewertung bleibt die Lösung verborgen; alle Spieler, auch derselbe Spieler, dürfen erneut buzzern.
  Musik und 30-Sekunden-Zähler pausieren während Antwort und Bewertung und laufen nach einer falschen Antwort weiter.
- Bei richtiger Antwort wird die Lösung aufgedeckt; nur dieser Spieler darf ein Feld abhaken. Nach insgesamt 30
  Sekunden Spielzeit stoppt der Song. Findet niemand die richtige Antwort, deckt der DJ die Lösung manuell auf.
- Bei der Kategorie „Jahr ±3“ zählt eine genannte Jahreszahl innerhalb der angezeigten Spanne als richtig.
- Bei einer strittigen KI-Bewertung entscheidet die Gruppe.
- Ergänzt am 2026-12-19 nach dem Code-Review von PR #113:
  - Der Buzzer öffnet erst, wenn das Rad steht. „Nochmal“ und „Weiterhören“ gibt es vor der Auflösung nur bei offenem
    Buzzer und nur für den Rest der 30 Sekunden, nach der Auflösung läuft der Song ohne Grenze weiter.
  - Jahr und Jahrzehnt werden im ganzen Satz gesucht und genau verglichen. Erkennt die KI keine oder mehrere Zahlen, ist
    die Antwort strittig. Bei Titel und Interpret zählen Einleitungen wie „Das ist“ nicht mit; steht die Lösung mit
    anderen Wörtern zusammen, ist die Antwort strittig.
- Ergänzt am 2026-12-25 nach der Planprüfung: Die Gruppe entscheidet auch, wenn 10 Sekunden nach dem Buzzern kein Ton
  beim DJ ankommt oder die KI nach 60 Sekunden kein Urteil hat. Die 60 Sekunden schließen den ersten Download des
  Modells ein (rund 150 MB), bei langsamem Netz entscheidet beim ersten Mal also die Gruppe.

## Alternativen

- **KI-Dienst im Internet:** kann ein externes Modell bereitstellen, hätte aber laufende Tokenkosten und würde die
  gesprochene Antwort an einen Anbieter übertragen. Verworfen, weil die Bewertung ohne Tokenkosten laufen soll.
- **Spieler prüfen wie bisher selbst:** würde den Ablauf ohne Modell vereinfachen, aber das gewünschte automatische
  Prüfen nach jedem Buzzer entfiele.

## Konsequenzen

- Der normale Spielmodus ändert sich nicht; die Antwortprüfung ist auf den Buzzer-Modus begrenzt.
- Die lokale KI nutzt Whisper Base über Transformers.js im Browser. Die Gewichte umfassen rund 150 MB und werden beim
  ersten Einsatz geladen; spätere Aufrufe können den Browsercache nutzen. Inferenz und Antwortvergleich laufen lokal.
- Der erste Versuch wurde in Orcas Playwright-Browser mit einer synthetischen deutschen Antwort geprüft. Am
  2026-12-18 bestätigte der Entwickler zusätzlich den vollständigen Ablauf vom Handy-Mikrofon über den Audiotransport
  zum DJ bis zur lokalen KI-Bewertung mit zwei Handys im selben Raum; nach einer falschen Antwort lief der Song weiter.
  Der Online-Buzzer-, Antwort- und KI-Ablauf wurde ebenfalls mit zwei PCs in der Vercel-Vorschau bestätigt. Den
  DJ-Musikton mit echter Spotify-Wiedergabe und Antworten vom zweiten PC bestätigte er am 2026-12-19.
- Beim erneuten Online-Test startete `MediaRecorder` nach dem Strict-Mode-Effekt-Replay mit einer bereits beendeten
  Mikrofonspur. Der Effekt-Cleanup hatte den vom Elternteil verwalteten Stream beendet. `BuzzerTonSenden` zeichnet nun
  eine geklonte Spur auf und räumt nur diese im Effekt-Cleanup auf; der Elternteil beendet den Mikrofon-Stream beim
  Ende der Antwortphase. Ein Strict-Mode-Regressionstest prüft, dass beide Recorder-Starts eine aktive Spur erhalten.
- Der lokale Modus braucht weiterhin Internetzugriff für den bestehenden Supabase-Raum. „Lokal“ bedeutet hier, dass
  die Spieler im selben Raum und WLAN sind, nicht dass das Spiel ohne Internet läuft.
- Online braucht zusätzlich zum DJ-Ton eine Audioverbindung für die gesprochene Antwort und die lokale KI auf dem
  DJ-Gerät.
