---
titel: "ADR 0017: Themenliste mit lokalem Agenten"
status: akzeptiert
erstellt: 2026-12-25
tags: [adr, architektur, ki, agent, themenliste]
---

# ADR (Architecture Decision Record) 0017: Themenliste mit lokalem Agenten

## Kontext

Der DJ soll statt einer eigenen Playlist ein Thema nennen können („Deutschpop der 90er“) und dazu eine Themenliste
([[projects/musik-app/docs/Glossar|Glossar]]) für ein ganzes Spiel bekommen. Der Entwickler will daran lernen, wie ein
KI-Agent funktioniert. Die Spotify Developer Policy verbietet, Spotify-Inhalte in ein KI-Modell zu geben (gelesen am
2026-12-25). Der DJ spielt mit und soll keine Lösungen sehen ([[0007-keine-songliste-vor-dem-spiel|ADR 0007]]).

## Entscheidung

- Ein **Agent** stellt die Themenliste zusammen: Die KI plant selbst, ruft Werkzeuge auf und sucht bei Lücken weiter.
- Die KI läuft **lokal mit Ollama** auf dem Rechner des DJs, ohne KI-Dienst im Internet.
- Die **Agentenschleife schreiben wir selbst**, ohne Baukasten und ohne Dienst, der den Agenten betreibt.
- Der Agent **sucht** Songs in einem **Songkatalog**, statt sie aus eigenem Wissen vorzuschlagen. Findet eine Suche zu
  wenig, bessert er sie selbst nach. Code prüft danach, ob Spotify den Song abspielen kann.
- **Beim Nachbessern bleibt das Thema erhalten** (Entscheidung des Entwicklers vom 2026-12-26): „Deutschpop der 90er“
  heißt Pop, deutsch und 1990 bis 1999, alles zugleich. Genre und Zeitraum der ersten Suche bleiben, die Herkunft darf
  der Agent anders suchen (Land statt Sprache, weitere Länder), aber nicht weglassen, ebenso Titelwörter. Das erzwingt
  der Code, die Anweisung allein befolgte das Modell nicht. Reicht es nicht für 30 Songs, meldet der Agent „zu wenige“,
  und der DJ entscheidet.
- Der **DJ entscheidet über die Suche mit:** Er sieht nur Filter und Trefferzahl („Rock, 1980 bis 1989: 1.623 Songs“) und
  sagt „passt“ oder was sich ändern soll. Titel sieht er nicht.
- Ein Skript lädt den Songkatalog einmalig aus Wikidata in eine Datei: Songs, die dort in mindestens drei Sprachen
  erfasst sind, und alle deutschsprachigen. Je Song: Titel, Interpret, Jahr, Genre, Land, Sprache, Bekanntheit.
- Am wichtigsten sind passende Songs und eine schnelle Suche.
- Die KI sieht nur das Thema, Rückmeldungen des DJs und Trefferzahlen, **keine Spotify-Daten**. Bei Spotify sucht nur Code.
- Eine Themenliste hat **50 bis 100 Songs**, weniger sind möglich, aber **nicht unter 30**. Darunter entsteht keine
  Playlist, der DJ sieht Filter und Zahl und kann das Thema weiter fassen.
- Gibt es mehr Treffer, kommen die bekanntesten zuerst, mit höchstens fünf Songs je Interpret. Sucht der Agent nach
  Genres, stehen Songs vorn, deren Interpret für das Genre steht (mindestens die Hälfte seiner Genres in Wikidata), und
  darin die ohne weitere Genres. Sonst kämen viele Popsongs in eine Hip-Hop-Liste. Der Preis: Einzelne bekannte Songs
  wie „U Can't Touch This“ rutschen nach hinten.
- **Nennt der DJ einen Künstler, kommen nur dessen Songs** (Entscheidung des Entwicklers vom 2026-12-27). Bei der
  Abnahme ergab „Drake Klassiker“ Hip-Hop von 1950 bis 2000, weil es keinen Filter für Interpreten gab. Gastauftritte
  zählen mit, es bleiben bis zu 100 Songs, und die Grenze von fünf Songs je Interpret gilt dann nicht. Der Code nimmt
  nur Interpreten an, die der DJ selbst nennt, sonst verriete die angezeigte Suche Lösungen (ADR 0007). Einen Zeitraum
  gibt es dabei nur, wenn der DJ einen nennt.
- **Hat der Songkatalog zu einem Künstler unter 30 Songs, kommen die Songs aus der Spotify-Suche** (Entscheidung des
  Entwicklers vom 2026-12-27). Nur 243 Interpreten haben im Katalog mindestens 30 Songs. Das gilt für Künstler allein
  oder mit Zeitraum, bei mehreren genügt es, wenn einer zu wenige hat, sie wechseln sich dann ab. Dann stammen alle Songs der Playlist von Spotify, in dessen Reihenfolge, mit höchstens 40 Anfragen.
  Der Zeitraum richtet sich nach dem Album, alte Songs auf einem neuen Best-of können also dabei sein. Im Spiel gilt
  weiter das Jahr aus MusicBrainz. Die KI erfährt von den Treffern nichts.
- **Fehlt ein Song bei Spotify, rückt der nächste Treffer nach** (Entscheidung des Entwicklers vom 2026-12-26). Bleiben
  danach unter 30 Songs, entsteht keine Playlist, und der DJ ändert das Thema. In einer Stichprobe fand Spotify 184 von
  192 Songs aus fünf Themen.
- Code legt die Themenliste als **Playlist im Spotify-Konto des DJs** an. So erscheint sie auch auf Vercel in
  der normalen Playlist-Auswahl, und das Spiel ändert sich nicht.
- Der DJ startet in der Playlist-Auswahl. Der Eintrag steht dort, sobald er angemeldet ist, und führt zum Thema, wenn
  Ollama erreichbar ist, sonst zur Anleitung (geändert am 2026-12-27, vorher nur auf dem Mac mit laufendem Ollama). Auf der
  Live-Seite kommt beim ersten Mal immer zuerst die Anleitung: Sie erklärt, was Chrome gleich fragt.
- **Online führt „Themenliste erstellen“ zu einer Anleitung** (Entscheidung des Entwicklers vom 2026-12-27): Dort steht, dass die Themenliste ein lokales KI-Modell braucht und wie man Ollama
  einrichtet. Erstellt wird sie weiter nur mit Ollama auf dem eigenen Rechner.
- **Die Live-Seite spricht dafür direkt mit dem Ollama des DJs** (Entscheidung des Entwicklers vom 2026-12-27): Der DJ gibt sie einmal mit `OLLAMA_ORIGINS=https://musik-bingo.vercel.app` frei, nur diese Adresse und
  nie `*`. Der Songkatalog geht mit online (Wikidata, frei nutzbar). Die Anleitung empfiehlt Chrome, weil Safari
  Zugriffe auf `http://127.0.0.1` von einer https-Seite je nach Version sperrt.
- **Info-Knopf und freies Modell** (Entscheidung des Entwicklers vom 2026-12-27): Die Anleitung
  (Variante B im Mock `docs/plaene/2026-12-27-themenliste-online/mock.html`) öffnet sich über ein „i“ neben dem Eintrag.
  Sie schreibt kein Modell vor, jedes lokale Modell mit dem Kennzeichen „tools“ geht,
  Cloud-Modelle von Ollama nicht. Der Eintrag heißt „KI-generierte
  Playlist erstellen“, darunter „lokales KI-Modell benötigt“.
- Der DJ gibt die Liste anhand einer Übersicht ohne Titel und Interpreten frei. ADR 0007 gilt weiter.
- **Ablauf in der App** (Entscheidung des Entwicklers vom 2026-12-26): „Themenliste erstellen“ ist ein Eintrag in der
  Playlist-Auswahl und führt auf eigene Seiten. Das Eingabefeld steht links in der Aktionsspalte (seit ADR 0019 in der rechten Spalte), rechts stehen Filter
  und Trefferzahl. Grundlage ist Variante A im Mock
  `docs/plaene/2026-12-26-themenliste-erstellen/mock.html?v=a`, das Feld links kommt aus Variante C.
- Die Playlist ist **öffentlich, aber unverlinkt** (Entscheidung des Entwicklers vom 2026-12-26). Die App verlangt
  „privat“ (`public: false`), Spotify legte die Testplaylist am 2026-12-26 trotzdem öffentlich an und stellte sie auch
  nachträglich nicht um.
- Die Playlist-Auswahl zeigt bei Themenlisten **nur den Anfangsbuchstaben** statt des Covers (Entscheidung des
  Entwicklers vom 2026-12-26). Das Cover der Testplaylist war das Album-Cover eines ihrer Songs. Erkannt wird eine
  Themenliste an ihrer Beschreibung „Themenliste aus Musik-Bingo“.

## Alternativen

- **Fester Ablauf** (die KI übersetzt das Thema einmal in Filter): besser testbar und berechenbarer, aber freie Themen
  gehen kaum und der Lerneffekt über Agenten entfällt. Verworfen.
- **Claude API:** stärkere Modelle und von jedem Rechner nutzbar, aber Kosten je Liste und ein geheimer Schlüssel auf
  dem Server. Verworfen.
- **Online mit KI-Abo über Kopieren und Einfügen** (die App gibt den Text für ChatGPT oder Claude, die Antwort mit der
  Suche kommt zurück in die App) oder **mit eigenem API-Schlüssel:** am 2026-12-27 vorgelegt, der Entwickler wählte die
  Anleitung für Ollama. Verworfen.
- **Anleitung zur lokalen App** statt zur Live-Seite (Projekt von GitHub holen und selbst starten): kaum Änderungen an
  der App, aber für Freunde ohne Programmierkenntnisse zu schwer. Am 2026-12-27 verworfen.
- **Songs aus dem Wissen des Modells:** am 2026-12-25 mit `qwen3.5:9b` gemessen. „Deutschpop der 90er“ ergab einen
  bestätigten Song und 26 abgelehnte, „Songs über Regen“ 54 echte, von denen nur zwei Regen im Titel tragen. Mit
  Suche in Wikidata waren es 28 und 60 (59 mit „Rain“ oder „Regen“ im Titel). Verworfen.
- **Die KI wählt Songs selbst aus** (einzelne streichen oder ganze Suchen verwerfen): am 2026-12-26 in drei Varianten
  gemessen, keine schaffte alle drei Themen. Das Modell strich zum Beispiel 78 passende Regen-Songs. Verworfen.
- **Live in Wikidata suchen:** immer aktuell, aber einzelne Suchen dauerten in der Probe über 40 Sekunden oder brachen
  am Zeitlimit ab. Verworfen.
- **Liste nur im Browser speichern:** kein zusätzliches Spotify-Recht, aber eine lokal erzeugte Liste wäre auf
  `musik-bingo.vercel.app` nicht zu sehen. Verworfen.
- **Ablauf direkt in der Playlist-Auswahl** (Variante B im Mock) oder **als Gesprächsverlauf** (Variante C): B macht die
  Seite voll, der Verlauf lohnt sich erst bei mehreren Änderungen. Verworfen.
- **Die Playlist von Hand in Spotify privat stellen:** Der DJ sähe dabei leicht die Songs. Verworfen.

## Konsequenzen

- Wer den Link kennt, kann die Playlist öffnen. Mitspieler könnten sie finden, falls sie im Spotify-Profil des DJs steht
  (nicht geprüft).
- Themen, die in keiner Datenbank stehen („Songs für den Roadtrip“), gehen kaum. Deutschsprachige Songs sind in
  Wikidata dünn erfasst: Von den 28 Songs zu „Deutschpop der 90er“ waren fünf auf Deutsch.
- Neue Songs fehlen im Songkatalog, bis das Skript wieder läuft. Ein Lauf dauerte am 2026-12-26 16 Minuten und ergab
  34.082 Songs (5,4 MB).
- Die Sprache fehlte bei mehr als der Hälfte der 1.500 geprüften Songs. Deutsche Musik braucht deshalb auch die Suche
  über das Land des Interpreten.
- Dasselbe Thema ergibt fast immer dieselbe Liste, weil die bekanntesten Songs zuerst kommen.
- Einzelne unpassende Songs bleiben auf der Liste, weil niemand sie vor dem Spiel aussortiert.
- Auf den Mac (16 GB Arbeitsspeicher) passen nur kleinere Modelle. Sie planen schwächer und kennen weniger Songs.
- Ob ein echter Song zum Thema passt, lässt sich nicht sicher prüfen. Ein unpassender fällt erst im Spiel auf.
- Themenlisten entstehen nur auf einem Rechner mit Ollama. Ollama 0.40.19 lehnt in der Grundeinstellung Anfragen von
  `https://musik-bingo.vercel.app` ab (403) und erlaubt sie von `http://127.0.0.1:3000` (geprüft am 2026-12-25).
  Mit `OLLAMA_ORIGINS` erlaubte Ollama 0.40.26 genau diese Adresse, eine fremde bekam weiter 403 (geprüft am 2026-12-27).
- Eine Themenliste entsteht in unter einer Minute. Im Probelauf am 2026-12-26 (Ollama und Songkatalog echt, Spotify
  nachgebaut) dauerten der Vorschlag zu „Rock der 80er“ 13 Sekunden, die Änderung „nur aus Großbritannien“ 3 Sekunden
  und das Füllen mit 100 Songs rund 11 Sekunden. Mit dem echten Konto hat der Entwickler den Ablauf am selben Tag
  abgenommen, ohne gemessene Zeiten.
- Die App braucht ein zusätzliches Spotify-Recht zum Anlegen privater Playlists, der DJ meldet sich einmal neu an. In
  Spotify könnte er die Songs vorab sehen, die App zeigt sie ihm nicht.
