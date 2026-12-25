---
titel: "Plan: Buzzer-Modus"
status: abgeschlossen
erstellt: 2026-12-17
tags: [plan, phase-4, buzzer, ki, webrtc]
---

# Plan: Buzzer-Modus

**Ziel:** Spieler können im lokalen und Online-Modus Antworten über einen Buzzer sprechen; eine lokale KI auf dem
DJ-Gerät prüft sie, ohne die Lösung vorzeitig aufzudecken.

**Vorgehen:** Der lokale Whisper-Spike und die Implementierung von Spielzustand, Audiotransport, Antwortprüfung und
Oberflächen sind abgeschlossen. Es bleibt der Geräteversuch mit echten Mikrofonen und zwei Handys beziehungsweise
zwei PCs.

**Technik:** TypeScript, Next.js, Supabase Realtime, WebRTC und Transformers.js mit Whisper Base im Browser.
Die Paketwahl wurde nach dem isolierten Spike bestätigt; kein KI-Dienst wird zur Inferenz aufgerufen.

**Anforderung:** Gespräch vom 2026-12-17, festgehalten in [[0011-buzzer-modus-mit-lokaler-ki|ADR 0011]] und
[[projects/musik-app/docs/Projektvision|Projektvision]].

**Mock-Entscheidung:** Variante „Studio“ am 2026-12-17 ausgewählt.

**Versuch:** Ein synthetischer deutscher Audiotest in Orcas Playwright-Browser zeigte lokale Whisper-Base-Inferenz.
Die Modellgewichte umfassen rund 150 MB. Weitere Gerätekombinationen sind noch nicht manuell geprüft.

**Gerätetest am 2026-12-18:** Der Entwickler bestätigt den Ablauf vom Handy-Buzzer über Mikrofon und Audioübertragung
zum DJ bis zur lokalen KI-Bewertung mit zwei Handys im selben Raum. Eine falsche Antwort lässt den Song weiterlaufen.
Der Online-Ablauf mit zwei PCs wurde in der Vorschau ebenfalls bestätigt: Buzzer, Antwortübertragung und lokale
KI-Bewertung funktionieren, nach falscher Antwort ist erneutes Buzzern möglich. Die Vorschau spielt keine Spotify-Musik;
der echte DJ-Musikton wurde bei diesem Online-Test deshalb nicht geprüft.

Beim erneuten Test trat `MediaRecorder.start()` mit einer bereits beendeten Mikrofonspur fehl. Ursache war, dass der
Strict-Mode-Effekt-Cleanup im Kind den Stream des Elternteils stoppte. Die Aufnahme verwendet nun eine geklonte Spur,
deren Cleanup unabhängig vom Mikrofon-Stream des Elternteils läuft. Ein Strict-Mode-Regressionstest und die vollständigen
Codeprüfungen samt Produktions-Build waren anschließend erfolgreich. Der aktuelle Online-Retest erreichte die
Tonfreigabe nicht; deshalb bleibt die Prüfung mit echter Spotify-Wiedergabe offen.

**Versuch am 2026-12-17:** Chrome 159, 10 CPU-Kerne, 16 GB Arbeitsspeicher und 110 GB frei. Ein headless Chrome-Aufruf
auf localhost zeigte `LanguageModel API fehlt`; das ist nicht aussagekräftig für ein sichtbares Browserfenster. Die
CUA-Verbindung zum normalen Chrome-Profil war in dieser Sitzung nicht verfügbar. Deshalb sind
Modellverfügbarkeit, Audioeingabe und Latenz noch nicht geprüft; vor Aufgabe 2 im normalen Chrome wiederholen.

**Nachtrag:** Orcas Playwright-Browser erreicht die lokale Probe und stellt `LanguageModel` bereit, meldet für Text
und Audio jedoch `unavailable`. `chrome://on-device-internals` ist in diesem Browserkontext deaktiviert. Das prüft
nicht das installierte Chrome-Profil des DJs; Modellverfügbarkeit, Audioeingabe und Latenz bleiben offen.

**Lokaler Whisper-Spike am 2026-12-17:** Im temporären Ordner `/private/tmp/musik-buzzer-probe` lief
`@huggingface/transformers` 4.3.2 mit ONNX Whisper im Orca-Browser. Das Modell `whisper-tiny` war nach 5,4 s
geladen und brauchte 0,7 s für den kurzen synthetischen Test; es transkribierte „Bohemian Rhapsody“ schlecht als
„Bohime in Rezide“. Das größere multilingual unterstützte `whisper-base` war beim ersten Lauf nach 6,3 s geladen
und brauchte 0,4 s; das Ergebnis „Bohime in Rhapsody“ war näher an der Testantwort. Nach einem vollständigen
Neuladen der Seite wurde das Modell in 0,8 s initialisiert und transkribierte in 0,3 s; der Browsercache übersteht
also den Seitenneustart. Die Probe nutzte WebGPU und fp16. Die ausgewählten Whisper-Base-Gewichte umfassen rund
150 MB. `@huggingface/transformers` ist Apache-2.0-lizenziert und entpackt 14 MB; `onnxruntime-web` entpackt
140 MB. Ein Vite-Produktionsbuild der Probe erzeugte 545 kB JavaScript und 26,9 MB WebAssembly-Laufzeit (gzip:
157 kB beziehungsweise 6,8 MB). Die Modellgewichte wurden vom Modell-Host heruntergeladen; die Inferenz lief im
Browser. Das Modell-Repository bietet keine Inferenz-API. Mit einem synthetischen Satz lässt sich noch nicht
belegen, dass echte Mikrofonantworten zuverlässig erkannt werden oder der Audiotransport vom Handy funktioniert.
Der Spike belegt die technische Möglichkeit lokaler Transkription in Orca, aber nicht die Zuverlässigkeit der
Spielbewertung.

## Feste Vorgaben

- Der bestehende Antwortmodus bleibt unverändert; die Bewertung gilt nur für den neuen Buzzer-Modus.
- Der DJ wählt den Modus beim Start jedes Spiels; ein Raum kann mehrere Spiele in unterschiedlichen Modi enthalten.
  Geändert am 2026-12-20: eigene Seite vor der Playlist ([[0012-spielmodus-vor-der-playlist|ADR 0012]]).
- Das Geheimnis der richtigen Antwort darf vor einem Treffer oder der manuellen Auflösung nicht an die Spieler
  gesendet oder angezeigt werden.
- Falsche Antworten decken die Lösung nicht auf; alle Spieler, auch der aktuelle Antworter, dürfen erneut buzzern.
- Musik und Spielzeit pausieren während Antwort und Bewertung; höchstens 30 Sekunden tatsächliche Wiedergabe je Song.
- Nur der Spieler mit der richtig bewerteten Antwort darf ein Feld abhaken.
- KI-Inferenz bleibt auf dem DJ-Gerät; kein externer KI-Dienst und keine Tokenkosten pro Spiel.
- Bei strittiger KI-Bewertung entscheidet die Gruppe.
- Der Buzzer ist auf Handy (lokaler Modus), Website-Buzzer und Escape-Taste (Online-Modus) verfügbar.

## Prüf-Schwerpunkte

- Falsche Antwort: Lösung bleibt verborgen, Antwort wird nicht als Treffer gewertet, andere und derselbe Spieler können
  erneut buzzern.
- Kumulative Spielzeit: Antwort und Bewertung halten den Zähler an; nach insgesamt 30 Sekunden Musik endet der Song.
- Richtige Antwort: Lösung wird sichtbar und ausschließlich der erfolgreiche Spieler darf ein Feld abhaken.
- Jahr ±3: Eine Jahreszahl an beiden Grenzen und innerhalb der Spanne zählt; eine Jahreszahl außerhalb zählt nicht.
- Strittige KI-Bewertung: Die Gruppe kann die Entscheidung treffen; kein automatischer Treffer.
- Modell fehlt oder Audio kommt nicht an: Der DJ erhält eine klare Rückmeldung und kann die Lösung manuell aufdecken.
- Verborgene Lösung: Spielergerät und Supabase-Nachrichten enthalten die Lösung nicht vor Treffer oder manueller
  Auflösung.

## Fremde Dienste

| Dienst | Timeout | Bei Ausfall | Grenze des Tarifs | Wiederholung | Bedingungen |
|---|---|---|---|---|---|
| Supabase Realtime | Bestehendes SDK meldet `ok` oder Fehler; keine zusätzliche Frist festgelegt | Buzzer-/Audiostand nicht synchron; DJ kann auflösen | Projektgrenze: 100 Broadcast-Nachrichten/s | Nicht blind wiederholen, da Nachrichten nach unklarer Antwort doppelt ankommen könnten | Bereits im Projekt; keine neue Nutzungsklasse |
| WebRTC/STUN | Verbindungsaufbau kann scheitern; vorhandener Code meldet Fehler | Kein Remote-Mikrofon; Runde kann nur manuell beendet werden | Kein eigener Tarif; STUN-Server des bestehenden ADR 0008 | Neue Verbindung nur nach erneutem Verbindungsversuch | Audio geht direkt zwischen Browsern; STUN sieht Verbindungsdaten |
| Lokales Browsermodell | Inferenz wird pro Antwort abgewartet; konkrete Grenze nach Versuch | KI-Bewertung fehlt; DJ kann manuell auflösen | Kein Token-Tarif; Modell benötigt lokalen Speicher und Rechenleistung | Antwort erneut bewerten nur nach erneutem Buzzern | Kein Audio an KI-Anbieter; Modell kann beim ersten Einsatz geladen werden |

## Aufgaben

### Aufgabe 1: Lokale KI und Mikrofon als Durchstich prüfen

**Dateien:** Wegwerfprototyp außerhalb des Repositories; danach Versuchsergebnis im Plan festhalten.

**Schnittstellen:** Prüft eine kurze deutsche Mikrofonantwort samt verborgener Referenz; liefert ein Urteil und eine
Latenzmessung. Noch keine Produktoberfläche.

- [x] Isolierten Whisper-Prototyp in Orcas Browser ausführen; synthetischen Test und Cache-Aufruf messen.
- [x] Prüfen, dass die Inferenz lokal ausgeführt wird; Modellgewichte kommen beim ersten Einsatz vom Modell-Host.
- [x] Ergebnis, Downloadgröße und Laufzeit im Versuch dokumentieren.
- [x] Echte Mikrofonantwort vom Handy über Audioübertragung bis zur lokalen KI-Bewertung manuell prüfen.

### Aufgabe 2: Reinen Rundenablauf abbilden

**Dateien:** Neu `lib/buzzer.ts`, `__tests__/lib/buzzer.test.ts`.

**Schnittstellen:** `BuzzerStand` hält Status, Antworter und bisherige Wiedergabezeit. `buzzerDruecken`,
`antwortBewerten`, `spielzeitFortschreiben` und `loesungManuellAnzeigen` bilden die erlaubten Übergänge ab.

- [x] Tests für Buzzer, falsche/strittige/richtige Bewertung, Wiederholung durch denselben Spieler, manuelle Auflösung,
  30 Sekunden kumulative Wiedergabe und Abhaken nur durch den erfolgreichen Spieler schreiben und rot ausführen.
- [x] Die minimalen reinen Übergangsfunktionen implementieren.
- [x] Tests erneut ausführen und grün erhalten.

### Aufgabe 3: Spielerantwort zum DJ und zurück übertragen

**Dateien:** Neu `lib/raum/antwort-ton.ts`, ändern `lib/raum/kanal.ts`, passende Raumtests.

**Schnittstellen:** Der aktive Antworter sendet seinen Mikrofonton per WebRTC an die Spieler im Raum; Supabase
Realtime trägt nur das Signaling. Ungültige oder fremde Raum-Nachrichten werden wie bisher verworfen.

- [x] Tests für Signalvalidierung, Verbindung, Ende der Mikrofonfreigabe und frühe ICE-Kandidaten schreiben.
- [x] Audio nur während eines gültigen Antwortversuchs übertragen; beim Urteil oder Abbruch Verbindungen schließen.
- [x] Transporttests ausführen; die echte Wiedergabe auf Geräten bleibt Aufgabe 6.

### Aufgabe 4: Lokale KI an die Spielrunde anbinden

**Dateien:** Neu `lib/ki/antwort-pruefen.ts` und passende Tests; konkrete Laufzeit nach Aufgabe 1 festlegen.

**Schnittstellen:** `AntwortPruefer.pruefen(audio, kategorie, verborgeneLoesung)` liefert nur `richtig`, `falsch` oder
`strittig`; die verborgene Lösung bleibt im Gerät des DJs.

- [x] Tests für exakten, ähnlichen, falschen und leeren Transkripttext schreiben.
- [x] Whisper Base für Browserinferenz und lokale Textbewertung einbinden; kein Inferenzserver.
- [x] Bewertungs- und Spieltests ausführen; echte Mikrofonantworten bleiben Aufgabe 6.

### Aufgabe 5: Buzzer-Oberflächen und Spielsteuerung

**Dateien:** Nach Mock-Freigabe ändern `app/ui/start.tsx`, `app/ui/tisch.tsx`, `app/ui/handy-spiel.tsx`,
`app/ui/spiel-ansicht.tsx` und passende UI-Tests; neu `app/ui/buzzer-antwort.tsx`.

**Schnittstellen:** Handy-Buzzer lokal; Escape und Website-Buzzer online. Die DJ-Ansicht zeigt den Bewertungsstatus und
„Lösung anzeigen“, ohne die Referenz vorzeitig zu zeigen.

- [x] Mock für Tisch, Handy und Online-Spieler gezeigt; Variante „Studio“ freigegeben.
- [x] Tests für Moduswahl, Lösungssichtbarkeit und Gewinner-Abhaken schreiben.
- [x] Oberflächen an die getesteten Übergänge anschließen und Tests erneut ausführen.

### Aufgabe 6: Lokalen und Online-Ablauf prüfen

**Dateien:** Neu `e2e/buzzer.spec.ts`, Testhelfer passend zum bestehenden `e2e/hilfen/raum.ts`.

- [x] UI- und Raumtests prüfen falsche/richtige Zustände, Wiederbuzzer, manuelle Auflösung und Gewinnerrechte.
- [x] Raumstand-Tests prüfen, dass der Song vor der Auflösung nicht an die Spieler geht.
- [x] Handy-zu-DJ-Ablauf mit echter Mikrofonantwort und Fortsetzen nach falscher Antwort manuell bestätigen.
- [x] Lokalen Ablauf auf Tisch plus zwei Handys inklusive falscher Antwort manuell prüfen.
- [x] Online-Buzzer-, Antwort- und KI-Ablauf mit zwei PCs manuell prüfen.
- [x] DJ-Musikton in einem Online-Spiel mit echter Spotify-Wiedergabe prüfen: am 2026-12-19 vom Entwickler bestätigt,
  gebuzzert hat dabei der DJ am Laptop.
- [x] Nach den Korrekturen aus dem Code-Review: Antwort vom zweiten PC mit echter Spotify-Wiedergabe prüfen, am
  2026-12-19 vom Entwickler bestätigt.
- [x] `npm run check` und `npm run build` ausführen; alle automatisierten Prüfläufe sind grün.

## Offen nach der Planprüfung vom 2026-12-25

Der Agent `plan-pruefer` hat `main` (912ccd7) gegen diesen Plan geprüft: Der Buzzer-Modus läuft, für den Abschluss fehlt
noch Folgendes. Alles erledigt am 2026-12-25, der Plan ist abgeschlossen.

**Vor dem Abschluss beheben (je mit Test), behoben am 2026-12-25:**

- [x] **30 Sekunden halten nicht:** `app/ui/spiel-ansicht.tsx` zählt die Spielzeit nur im Sekundentakt, beim Anhalten
  geht die angebrochene Sekunde verloren. Gemessen: 5-mal nach je 2,9 s gebuzzert → 34,5 s Musik, der Stand meldet 30 s.
- [x] **Kein Audio, keine Meldung beim DJ:** Verweigert ein Handy das Mikrofon oder scheitert die WebRTC-Verbindung,
  steht am Tisch weiter „… buzzert und spricht.“ (`app/ui/handy-spiel.tsx`, `lib/raum/antwort-ton.ts`,
  `app/ui/buzzer-ton-empfang.tsx` ohne Frist). Für den Fehler beim Laden des Modells fehlt ein Test.
- [x] **Text widerspricht ADR 0011:** Nach der Auflösung lesen auch Spieler ohne Gewinn „Lagst du richtig? Tippe ein
  farbiges Feld.“, der Tisch sagt „Wer richtig lag, hakt … ab“, auch wenn niemand gewonnen hat.
- [x] **Interne Kennung sichtbar:** Der Buzzer-Kasten am Handy zeigt „jahrPlusMinus3“ statt „Jahr ±3“.

Fehlender Ton: Steht 10 Sekunden nach dem Buzzern keine Verbindung oder scheitert sie, sagt der Tisch es und die Gruppe
entscheidet, wie schon beim fehlenden Mikrofon des DJs.

**Nachholen oder als bewusste Abweichung festhalten, entschieden vom Entwickler am 2026-12-25:**

- [x] Browser-Test: `e2e/buzzer.spec.ts` prüft online den Weg vom Buzzer über den Ton bis zum Abhaken, mit künstlichem
  Mikrofon und ohne Sprachmodell.
- [x] Abweichung: Schnittstelle der KI ist `antwortPruefen(audio, loesung, kategorie, beiFortschritt?)` mit
  `{ urteil, transkript }` statt `AntwortPruefer.pruefen(…)`; `app/ui/buzzer-antwort.tsx` ist auf drei Komponenten
  verteilt. Bleibt so, am Verhalten ändert es nichts.
- [x] Zeitgrenze für das Modell: Nach 60 Sekunden entscheidet die Gruppe
  ([[0011-buzzer-modus-mit-lokaler-ki|ADR 0011]]).
- [x] Abweichung: „BUZZERN“ bleibt golden gefüllt, Ausnahme in [[0015-gestaltung-aktionsspalte|ADR 0015]].
- [x] Testlücke geschlossen: Lösung bleibt nach falscher Antwort verborgen, ein anderer Spieler darf buzzern.
