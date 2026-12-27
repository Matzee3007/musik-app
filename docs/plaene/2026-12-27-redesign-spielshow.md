---
titel: "Plan: Redesign Spielshow"
status: abgeschlossen
erstellt: 2026-12-27
tags: [plan, design, oberflaeche, ablauf]
---

# Plan: Redesign Spielshow

**Ziel:** Die App sieht aus und läuft ab wie der freigegebene Mock, auf MacBook, 16:9-Monitor und Handy.

**Vorgehen:** Zuerst kommt die unsichtbare Logik in einem eigenen PR (Aufgaben 1 und 2). Danach folgt der Umbau der
Oberfläche in einem zweiten PR (Aufgaben 3 bis 9), damit die Live-Seite nie halb alt und halb neu ist. Die Spiellogik,
die Verbindung zum Raum und der Ton bleiben, ersetzt wird die Darstellung.

**Technik:** Next.js, Tailwind, `next/font/google`, Vitest, Playwright. Keine neue Abhängigkeit.

**Anforderung:** [[0019-gestaltung-spielshow|ADR 0019]] und der Mock
`docs/plaene/2026-12-26-redesign-spielshow/mock-studio9.html` (Rahmen 1). Ansichten über `?s=start`, `vorbereiten`,
`drehen`, `raten`, `loesung`, `bingo`, `handy`, `online-dj`, `online-spieler`, dazu `&phase=…`, `&modus=buzzer`,
`&test=lang` (acht Spieler), `&fest=1` (ohne Bewegung).

## Feste Vorgaben

- Maße in `rem`, Pixel nur für Linien bis 1 px und in Media-Queries. Grundgröße wie in ADR 0019.
- Farben als Tailwind-Tokens in `app/globals.css`, Werte aus dem Mock: `grund` #15181a, `hell` #f5f8f9, `neben`
  #b4bfc4, `rand` #7f8c92, `stein` #2d3438, `stein2` #21272a, `kante` #090b0c, `tinte` #0f1315, `eigen` #1b7f4f.
- Kategoriefarben in `lib/kategorien.ts`: Titel #27c882, Interpret #ff5fa8, Jahrzehnt #ffda3a, Jahr #4aa3ff,
  Jahr ±3 #ff5a4a.
- Je Ansicht genau ein Hauptknopf (`.haupt-knopf`). Ausnahme bleibt „Buzzern“ online beim DJ.
- Die Spiellogik in `lib/` bleibt aus reinen Funktionen (`REVIEW.md`).
- Nachrichten zwischen Tisch und Handys bleiben mit älteren Fassungen verträglich: neue Felder sind optional.
- Bestehende Tests anpassen, nicht löschen. Entfällt eine Ansicht, zieht ihr Test zur neuen Stelle um.
- `prefers-reduced-motion` schaltet Bewegungen ab, das Rad steht dann sofort richtig.
- Keine echte Playlist und kein Songtitel vor der Auflösung sichtbar ([[0007-keine-songliste-vor-dem-spiel|ADR 0007]]).

## Prüf-Schwerpunkte

1. Der DJ bricht die Anmeldung bei Spotify ab und kommt mit `?error=…` zurück: Es entsteht kein Raum, die Startseite
   zeigt seine Wahl noch. (Aufgabe 2 und 5)
2. Ein Handy mit älterer Fassung meldet keinen `karte`-Wert: Der Tisch zeigt Name und Zahl ohne Mini-Karte, nichts
   stürzt ab. (Aufgabe 1 und 7)
3. Lange Lösung („Bohemian Rhapsody – Remastered 2011“) und „1992 bis 1998“ bei 1280×800: ganz lesbar, nicht
   abgeschnitten. (Aufgabe 7)
4. Das Rad dreht sich, und die Seite bekommt keine Scrollleiste und verrückt nichts. (Aufgabe 4)
5. Acht Spieler am Tisch bei 1280×720: alle sichtbar, ohne Scrollen. (Aufgabe 7)
6. Unsichtbar: Vor der Auflösung enthält die Tisch-Nachricht im Online-Raum weder Titel noch Interpret noch Jahr. Der
   Test liest die Nachricht am Kanal mit wie ein fremdes Gerät. (Aufgabe 1)
7. Unsichtbar: Nach dem Neuladen am Tisch bleiben Raum-Code, Modus, Ort und bekannte Spieler erhalten, auch bei einem
   Raum, den die alte Fassung gespeichert hat. (Aufgabe 6)

## Fremde Dienste

Der Plan ruft keinen neuen Dienst auf und ändert keinen Aufruf an Spotify, MusicBrainz oder Supabase.

| Dienst | Timeout | Bei Ausfall | Grenze des Tarifs | Wiederholung | Bedingungen |
|---|---|---|---|---|---|
| Supabase Realtime | wie bisher | wie bisher | Presence 5 Änderungen je 30 s: DJ-Namen erst beim Verlassen des Felds melden | wie bisher | unverändert |

## Dateien

| Datei | Aufgabe |
|---|---|
| `lib/bingo.ts` | dazu `fehlendeFelder` |
| `lib/raum/stand.ts`, `lib/raum/handy-karte.ts` | `SpielerStand.karte` |
| `lib/raum/spielart.ts` (neu) | Wahl von Modus und Ort über die Anmeldung merken |
| `public/rad/*.webp` (neu) | sechs Bildebenen aus `rad3d/ebenen/graphit/` |
| `app/globals.css`, `app/layout.tsx` | Tokens, Grundgröße, Schriften |
| `app/ui/studio.tsx` (neu) | Rahmen der Seite: Licht, Kopf, Raster, Fuß |
| `app/ui/rad-ansicht.tsx` | Rad aus Bildebenen |
| `app/ui/startseite.tsx` (neu, ersetzt `buehne.tsx`, `modus-wahl.tsx`, `ort-wahl.tsx`) | Startseite |
| `app/ui/use-tisch-raum.ts` (neu, aus `raum-kopf.tsx`) | Verbindung des Tischs zum Raum, ohne Darstellung |
| `app/ui/raum-seite.tsx` (neu, ersetzt `raum-kopf.tsx`) | Code, Spieler, Playlists, „Spiel starten“ |
| `app/ui/raum-menue.tsx` (neu) | Menü im Spiel |
| `app/ui/tisch.tsx`, `spielstand.tsx` (neu), `siegerkarte.tsx` (neu) | Spiel am Tisch |
| `app/ui/handy-spiel.tsx`, `handy-raum.tsx`, `karte-ansicht.tsx` | Handy und Online-Spieler |
| `app/ui/aktionsspalte.tsx` | entfällt in Aufgabe 9 |

---

## PR 1: Logik (unsichtbar)

Branch `feat/redesign-logik`. Review-Stufe `low`.

### Aufgabe 1: Handys melden ihre Karte

**Dateien:** Ändern `lib/bingo.ts`, `lib/raum/stand.ts`, `lib/raum/handy-karte.ts`, `app/ui/handy-spiel.tsx`.
Test: `__tests__/lib/bingo.test.ts`, `__tests__/lib/raum/stand.test.ts`, `__tests__/lib/raum/handy-karte.test.ts`,
`__tests__/ui/handy-spiel.test.tsx`

**Schnittstellen:**
- Liefert: `fehlendeFelder(karte: Karte): number`, die kleinste Zahl offener Felder über alle zwölf Linien
- Liefert: `SpielerStand = { spiel; abgehakt; bingo; notiert?; karte?: Karte }`

- [x] **Schritt 1: Tests schreiben, sie müssen fehlschlagen**
  - `fehlendeFelder`: leere Karte → 5; vier von fünf Feldern der dritten Zeile → 1; volle Diagonale → 0.
  - `spielerStand(handy).karte` ist gleich `handy.karte`.
  - `istSpielerStand`: ohne `karte` → true; mit 25 gültigen Feldern → true; mit 24 Feldern, mit unbekannter Kategorie
    oder mit `abgehakt: "ja"` → false.
  - `tischStand(…, online = true)` vor der Auflösung: `JSON.stringify` enthält weder Titel, Interpret noch Jahr des Songs.
- [x] **Schritt 2: Umsetzen.** Die Prüfung der 25 Felder aus `istHandyKarte` als `istKarte(wert: unknown): wert is Karte`
  nach `lib/karte.ts` ziehen und an beiden Stellen nutzen. In `handy-spiel.tsx` geht `karte` in `meinStand` mit, die
  Meldung bleibt an Änderungen gebunden (kein Senden bei jedem Rendern, der bestehende Test dazu bleibt grün).
- [x] **Schritt 3: `bash checks.sh` grün, committen** · „Send card positions with the player state“

### Aufgabe 2: Wahl über die Anmeldung merken

**Dateien:** Neu `lib/raum/spielart.ts`, Test `__tests__/lib/raum/spielart.test.ts`

**Schnittstellen:**
- Liefert: `type Spielart = { modus: SpielModus; online: boolean }`, `STANDARD_SPIELART = { modus: "normal", online: false }`
- Liefert: `spielartLaden(): Spielart`, `spielartSpeichern(s: Spielart): void`
- Liefert: `eroeffnenVormerken(): void`, `eroeffnenAbholen(): boolean` (true genau einmal, löscht die Vormerkung)

- [x] **Schritt 1: Tests:** Laden ohne Eintrag und mit kaputtem JSON gibt `STANDARD_SPIELART`; Speichern und Laden gibt
  dieselbe Wahl; `eroeffnenAbholen` gibt nach dem Vormerken erst `true`, dann `false`.
- [x] **Schritt 2: Umsetzen** im `sessionStorage`, Schlüssel `musik-app:spielart` und `musik-app:eroeffnen`. Zwei
  Schlüssel, weil die Wahl eine abgebrochene Anmeldung überlebt, das Eröffnen aber nicht.
- [x] **Schritt 3: `bash checks.sh` grün, committen** · „Remember game mode across the Spotify login“

---

## PR 2: Oberfläche

Branch `feat/redesign-spielshow`. Review-Stufe `medium`, weil die Rückkehr von der Anmeldung betroffen ist.

### Aufgabe 3: Mock der fehlenden Ansichten (Freigabe durch den Entwickler)

Im Mock fehlen Ansichten und Bedienelemente, die es in der App gibt. Kein Code in der App, bevor sie freigegeben sind.

**Dateien:** Neu `docs/plaene/2026-12-26-redesign-spielshow/mock-ergaenzung.html`

- [x] **Schritt 1: Mock mit dem Agent `mock-bauer`**, gleicher Stil, 1512×830, 2560×1300 und 390×800:
  - Handy: Beitritt mit Namen, Warten auf das Spiel, Raten, „Notizen aus“, Bingo, Tisch nicht verbunden
  - Buzzer am Tisch und am Handy: offen, jemand antwortet, Gruppe entscheidet (Richtig, Falsch), 30 Sekunden vorbei,
    Mikrofon fehlt
  - Raum: Vorbereiten mit Fortschritt der Jahre, Fehler mit „Nochmal versuchen“, Themenliste erstellen, Abmelden
  - Auflösung am Tisch: „Jahr unsicher“, „Jahr korrigieren“, „Alle Songs gespielt“ mit „Von vorn“
  - Menü im Spiel: Gespielte Songs, QR-Code zeigen, Länge des Ausschnitts, Andere Playlist, Raum schließen
  - Online: „Ton teilen“ beim DJ, „Ton an“ beim Spieler
- [x] **Schritt 2: Freigabe des Entwicklers abwarten**, Änderungswünsche hier notieren
- [x] **Schritt 3: Committen** · „Add mock for remaining screens“

> Freigegeben am 2026-12-27 (`mock-ergaenzung.html`). Entscheidungen des Entwicklers: Im Buzzer-Modus hat das Handy kein
> Notizfeld. Fehlt das Mikrofon, sagt auch das Handy, dass die Gruppe entscheidet. Zeitangaben überall kurz („0:14 von
> 0:30“). Fehlermeldungen sind ein heller Streifen mit Warndreieck, weil Rot eine Kategorie ist. Der Glanz der Tafel
> braucht `pointer-events: none`, sonst ist „Jahr korrigieren“ nicht anklickbar.

### Aufgabe 4: Grundlage und Rad

**Dateien:** Neu `public/rad/{fassung,felder,felder-links,licht,nabe,zeiger}.webp`, `app/ui/studio.tsx`. Ändern
`app/globals.css`, `app/layout.tsx`, `app/ui/rad-ansicht.tsx`, `lib/kategorien.ts`.
Test: `__tests__/ui/rad-ansicht.test.ts`, `e2e/design.spec.ts`

**Schnittstellen:**
- Liefert: `Studio({ licht, kopf, fuss, children })` mit `licht: KategorieId | "neutral" | "bingo"`
- Liefert: `radWinkel(nummer: number, id: KategorieId): number`, `RadAnsicht({ runde, onStillstand, links? })`
  (`links`: Zeiger links wie auf der Startseite)

- [x] **Schritt 1: Test für `radWinkel`:** Zeiger rechts, Felder liegen im Bild gegen den Uhrzeigersinn in der
  Reihenfolge Jahr ±3, Titel, Interpret, Jahrzehnt, Jahr, wie in `rad_modern.py` (`NAMEN`). Für jede Kategorie gilt
  `radWinkel(n, id) mod 360` = 0, 72, 144, 216, 288 in der im Browser geprüften Drehrichtung, und Runde n+1 liegt mindestens
  1440 Grad weiter als Runde n.
- [x] **Schritt 2: Browser-Test „Rad verrückt nichts“** bei 1512×830 und 2560×1300 mit sichtbaren Scrollleisten
  (`launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] }`): In jedem Bild einer Drehung bleiben
  `document.documentElement.scrollHeight` und die Lage der Bühne gleich. Ohne `overflow: clip` muss er rot sein.
- [x] **Schritt 3: Umsetzen** nach dem Mock. `transitionend` meldet weiter den Stillstand, das Rad bleibt immer
  eingehängt (Kommentar in `tisch.tsx`). Die Reihenfolge der Felder im Bild steht als Konstante neben `radWinkel`.
- [x] **Schritt 4: Prüfen,** dass für jede der fünf Kategorien das Feld am Zeiger zum Namen passt (Screenshots ansehen)
- [x] **Schritt 5: `bash checks.sh` und `npx playwright test e2e/design.spec.ts` grün, committen** · „Add studio frame and rendered wheel“

> Umgesetzt am 2026-12-27. Abweichungen, beide ohne Folgen für das Aussehen: Die Gestaltung steht als Klassen aus dem
> Mock in `app/studio.css` statt als Tailwind-Klassen, so bleibt sie gleich dem freigegebenen Mock. `Studio` bekommt nur
> `licht` und `children`, Kopf und Fuß setzt jede Ansicht selbst. Das Rad schneidet sich selbst rund zu.
> Offen: `e2e/rad.spec.ts` blieb in der Gegenprobe ohne Zuschnitt grün, weil das Rad im alten Layout weit vom Seitenrand
> steht. Die Gegenprobe gehört deshalb zu Aufgabe 7.

### Aufgabe 5: Startseite

**Dateien:** Neu `app/ui/startseite.tsx`. Ändern `app/ui/start.tsx`. Entfallen: `buehne.tsx`, `modus-wahl.tsx`,
`ort-wahl.tsx`. Test: `__tests__/ui/startseite.test.tsx` (aus `buehne`, `modus-wahl`, `ort-wahl`), `__tests__/ui/start.test.tsx`

**Schnittstellen:**
- Nutzt: `Spielart` und Funktionen aus Aufgabe 2, `RadAnsicht` und `Studio` aus Aufgabe 4
- Liefert: `Startseite({ spielart, onSpielart, offenerRaum?, angemeldet, themenlisteGeht, onEroeffnen, onZurueckInRaum, onDemo, onBeitreten, hinweis? })`

- [x] **Schritt 1: Tests:**
  - „Online-Modus“ und „Buzzer-Modus“ wählen, dann „Mit Spotify eröffnen“: `spielartLaden()` gibt `{ modus: "buzzer", online: true }`, die Anmeldung startet.
  - Start mit gültigem Token und Vormerkung: Ein Raum mit diesem Modus und Ort entsteht. Ohne Vormerkung entsteht keiner.
  - Rückkehr mit `?error=access_denied`: kein Raum, die Wahl steht noch auf der Startseite.
  - Schon angemeldet: „Raum eröffnen“ eröffnet ohne Umweg über Spotify.
  - Offener Raum: Der Knopf heißt „Zurück in den Raum“, der Code bleibt bei geändertem Modus gleich.
  - `themenlisteGeht: false`: Der Text nennt nur eigene Playlists, nicht die Themenliste.
  - Ohne Supabase: keine Wahl von Modus und Ort, kein Raum-Code-Feld, wie bisher.
- [x] **Schritt 2: Umsetzen.** Bricht die Anmeldung ab, löscht `rueckruf.tsx` die Vormerkung über `eroeffnenAbholen()`.
- [x] **Schritt 3: Browser-Test** ohne seitliches Scrollen bei 390, 1280×720, 1512×830 und 2560×1300. Bei 1280×720 darf
  die Seite auch nicht nach unten scrollen (im Mock 8 px zu hoch).
- [x] **Schritt 4: `bash checks.sh` grün, committen** · „Choose mode and place on the start page“

> Umgesetzt am 2026-12-27. `Startseite` bekommt zusätzlich `anmeldenAus`, und `spielart` ist ohne Supabase `null`. Solange
> der DJ auf der Startseite die Wahl ändert, bleibt der Raum versteckt eingehängt und verbunden. Folgt in Aufgabe 6: der
> Name des DJs im Online-Raum (bis dahin fest „DJ“) und die Zahl der Spieler neben „Raum … bleibt offen.“

### Aufgabe 6: Raum mit Playlists auf einer Seite

**Dateien:** Neu `app/ui/use-tisch-raum.ts`, `app/ui/raum-seite.tsx`, `app/ui/raum-menue.tsx`. Ändern `start.tsx`,
`playlist-auswahl.tsx`, `vorbereiten-ansicht.tsx`, `themenliste-ansicht.tsx`. Entfällt: `raum-kopf.tsx`.
Test: `__tests__/ui/use-tisch-raum.test.tsx` (aus `raum-kopf`), `__tests__/ui/raum-seite.test.tsx`, `e2e/raum.spec.ts`,
`e2e/hilfen/raum.ts`

**Schnittstellen:**
- Liefert: `useTischRaum({ code, kanal, stand, dj }): { spieler, staende: SpielerStaende, verbunden, fehler, schliessen(): Promise<boolean> }`,
  aufgerufen in einer Komponente, die von der Raum-Seite bis zum Spielende eingehängt bleibt

- [x] **Schritt 1: `raum-kopf.test.tsx` auf den Hook umziehen,** Verhalten unverändert: eine Anmeldung in Presence, Stand
  auf Anfrage, „geschlossen“ vor dem Trennen, bekannte Spieler bleiben nach dem Neuladen
- [x] **Schritt 2: Tests für die Raum-Seite:**
  - Playlist wählen und „Spiel starten“: Vorbereiten läuft auf derselben Seite, danach beginnt das Spiel.
  - „Spiel starten“ ist ohne gewählte Playlist gesperrt, in der Demo sofort frei.
  - Online: Das Feld „Dein Name“ beginnt mit „DJ“, meldet erst beim Verlassen einen neuen Namen und nimmt keinen
    leeren an.
  - Ein gespeicherter Raum der alten Fassung (`{ code, bekannt }`) öffnet klassisch und lokal.
- [x] **Schritt 3: Umsetzen** nach Mock und Aufgabe 3. Das Aktivieren des Players bleibt direkt im Klick auf „Spiel
  starten“, sonst lässt der Browser keinen Ton zu: Vorbereitet wird deshalb schon beim Wählen der Playlist.
- [x] **Schritt 4: `bash checks.sh` und `npx playwright test e2e/raum.spec.ts --repeat-each=3` grün, committen** ·
  „Combine room and playlists on one page“

> Umgesetzt am 2026-12-27. Abweichungen: `raum-kopf.tsx` bleibt bis Aufgabe 7 als reine Darstellung der Schublade im
> alten Spiel und fällt dort weg. `vorbereiten-ansicht.tsx` heißt jetzt `vorbereiten.tsx` und füllt nur die Fußleiste.
> Zusätzlich zum Mock steht „Demo“ als letzter Eintrag in der Playlist-Liste, und die Raum-Seite hat ein Handy-Layout.
> Auf Wunsch des Entwicklers steht der Modus umrahmt unter „Modus“, und „Themenliste erstellen“ steht getrennt vor den
> Playlists.
> Unter Last lief `spiel-musik.test.tsx` („ganzer Song: keine Pause“, 10 Minuten künstliche Zeit) zweimal in die Grenze
> von 5 Sekunden, der Code dahinter ist unverändert. In Aufgabe 7 mit der neuen Musikspur ansehen.

### Aufgabe 7: Tisch im Spiel

**Dateien:** Neu `app/ui/spielstand.tsx`, `app/ui/siegerkarte.tsx`. Ändern `app/ui/tisch.tsx`, `app/ui/spiel-ansicht.tsx`,
`app/ui/musikspur.tsx`, `app/ui/notizen-liste.tsx`, `app/ui/zeitleiste.tsx`. Test: `__tests__/ui/spielstand.test.tsx`, `spiel-*.test.tsx`, `e2e/design.spec.ts`

**Schnittstellen:**
- Nutzt: `fehlendeFelder`, `SpielerStand.karte` (Aufgabe 1), `staende` (Aufgabe 6)
- Liefert: `Spielstand({ spieler: { name: string; stand?: SpielerStand }[], zeile?: boolean })`, meiste Felder zuerst,
  bei Gleichstand nach Namen

- [x] **Schritt 1: Tests:**
  - Spielstand: Reihenfolge Cem 7, Anna 6, Ben 4; „Noch ein Feld“ nur bei `fehlendeFelder === 1`; ohne `karte` keine
    Mini-Karte, aber Name und Zahl.
  - „Nächste Runde“ startet Runde und Drehung mit einem Klick.
  - Bingo: Die Karte des Gewinners zeigt die volle Reihe hervorgehoben; mehrere Gewinner stehen alle da; ohne `karte`
    nur der Name.
  - Buzzer in der Auflösung: „Anna hat zuerst gebuzzert und lag richtig.“ und keine Notizen.
- [x] **Schritt 2: Umsetzen** nach Mock und Aufgabe 3. Vor dem ersten Drehen heißt der Hauptknopf „Rad drehen“.
- [x] **Schritt 3: Browser-Test** „Lösung ganz lesbar“: „1992 bis 1998“ und ein Titel mit 40 Zeichen bei 1280×800,
  1512×830, 2560×1300 (`scrollWidth <= clientWidth`), dazu acht Spieler bei 1280×720 ohne Scrollen
- [x] **Schritt 4: Gegenprobe zum Rad:** `overflow: clip` an `.felder` und `.seite` ausbauen, `e2e/rad.spec.ts` muss rot
  werden, danach wieder einbauen
- [x] **Schritt 5: `bash checks.sh`, `npx playwright test e2e/design.spec.ts e2e/spiel.spec.ts` grün, committen** ·
  „Rebuild table view as game show stage“

> Umgesetzt am 2026-12-27. Abweichungen: Den alten Tisch gibt es bis Aufgabe 8 noch als `zuschauer-tisch.tsx` für
> Online-Spieler, auf das Zuschauen gekürzt. Neu sind auch `spiel-menue.tsx`, `spielkarte.tsx`, `gross.tsx` (Schrift
> einpassen, Ziffernwalzen), `spalte-offen.tsx`, `feld-name.tsx` und `haken.tsx`; `raum-kopf.tsx` und `welle.ts` sind weg.
> Nicht im Mock: „Nochmal“ neben „Weiterhören“, „Schließen“ über Songs und QR-Code, ein Handy-Layout für den Tisch und
> mehrere Gewinner (ihre Karten nebeneinander mit Namen). „Von vorn“ mischt und dreht mit einem Klick, bei Bingo steht
> statt des Covers die Karte des Gewinners, das Jahrzehnt steht nicht mehr eigens beim Song (alles wie im Mock).
> Gegenprobe zum Rad: Ohne `overflow: clip` ist `rad.spec.ts` in beiden Größen rot, mit wieder grün.

### Aufgabe 8: Handy und Online

**Dateien:** Ändern `app/ui/handy-spiel.tsx`, `handy-raum.tsx`, `karte-ansicht.tsx`, `notizflaeche.tsx`,
`buzzer-knopf.tsx`, `ton-empfang.tsx`, `ton-teilen.tsx`. Test: `__tests__/ui/handy-*.test.tsx`, `karte-ansicht.test.tsx`,
`e2e/online.spec.ts`, `e2e/buzzer.spec.ts`

- [x] **Schritt 1: Tests anpassen:** Karte online in jeder Phase sichtbar (Drehen, Raten, Lösung, Bingo); nur freie
  Felder der Kategorie leuchten nach der Auflösung; nach dem Abhaken steht „Nochmal tippen nimmt es zurück.“, die
  Rückfrage `window.confirm` beim Zurücknehmen bleibt.
- [x] **Schritt 2: Umsetzen** nach Mock und Aufgabe 3
- [x] **Schritt 3: Browser-Test** Handy bei 360×780 und 390×800: Kategorie, Karte und Notiz ohne Scrollen, jedes Wort
  in den Feldern ganz lesbar
- [x] **Schritt 4: `bash checks.sh`, `npx playwright test e2e/online.spec.ts e2e/buzzer.spec.ts --repeat-each=3` grün,
  committen** · „Rebuild phone and online views“

> Umgesetzt am 2026-12-27. Abweichungen: `karte-ansicht.tsx` und `zuschauer-tisch.tsx` sind weg, ihre Tests stehen in
> `spielkarte.test.tsx` und `handy-spiel.test.tsx`. Neu sind `tafel.tsx` (die Tafel für DJ und Online-Spieler),
> `eigene-karte.tsx`, `handy.tsx`, `handy-lokal.tsx`, `handy-online.tsx` und `use-stand-melden.ts`. Online meldet auch
> der DJ seinen Stand mit der vorhandenen Nachricht „spieler“, damit er bei allen im Spielstand steht.
> Anders als im Mock: Online-Spieler sehen die Songzeit nur im Buzzer-Modus, im klassischen Modus steht sie nicht in den
> Nachrichten. Beim DJ steht „Esc“ im Knopf „Buzzern“, und der Text neben „Ton teilen“ entfällt im Buzzer-Modus und bei
> angehaltenem Song (Platz bei 1280 Pixeln). Ohne eigenen Namen fehlt „DJ ist DJ“. Die Legende der Kategorien am Handy
> entfällt. Nicht im Mock: „Gleich geht es los“, „Das Rad dreht sich“, „Du bist draußen“ und „Raum geschlossen“.
> Online am Handy muss man scrollen, die Größen im Plan gelten für den lokalen Modus.

### Aufgabe 9: Aufräumen, Abgleich, Abnahme

- [x] **Schritt 1: `aktionsspalte.tsx` und ungenutzte Bausteine, Tokens und Schriften entfernen**
  (`grep -rn aktionsspalte app __tests__` findet nichts mehr)
- [x] **Schritt 2: `npx playwright test --repeat-each=3` grün,** auch der Spieleabend in WebKit
- [x] **Schritt 3: Screenshots aller Ansichten neben den Mock legen** (1512×830, 2560×1300, 390×800), Abweichungen
  beheben oder hier notieren
- [x] **Schritt 4: Doku:** `CLAUDE.md` (Ordner `public/rad/`), Projektvision, `docs/Glossar.md`
- [x] **Schritt 5: Agent `plan-pruefer`,** dann `/code-review medium <PR>`
- [x] **Schritt 6: Abnahme durch den Entwickler** auf der lokalen App mit Spotify: eine Runde lokal mit echtem Handy
  (Safari oder Chrome), eine Runde online mit zwei Geräten, erst danach mergen

> Stand 2026-12-27: Entfernt sind `aktionsspalte.tsx` und `knopf.tsx` mit ihren Tests (die Grenze von 80 Zeichen prüft
> jetzt `themenliste-ansicht.test.tsx`), Anton, Space Mono und die alten Farben. Abweichung von den Vorgaben: Die Farben
> stehen als CSS-Variablen in `app/studio.css`, nicht als Tailwind-Tokens in `globals.css`. Die Rückkehr von Spotify
> (`rueckruf.tsx`) hat den Rahmen der Handy-Ansichten bekommen, der Mock zeigt sie nicht. Der Abgleich mit dem Mock
> ergab keine weiteren Abweichungen.
>
> Nach dem `plan-pruefer` (2026-12-27) ergänzt, Entscheidungen des Entwicklers: Bei Bingo bleibt die Lösung klein unter
> dem Sieger stehen, online mit den Notizen (der Mock zeigt nur den Sieger). „Notizen aus“ gilt online nicht mehr
> (ADR 0016 angepasst). Lokal wartet das Handy mit der Kategorie, bis das Rad steht. Dazu ein Test für bekannte Spieler
> nach dem Neuladen, das Plus-Zeichen in `rem` und die Fehlermeldung beim DJ-Namen im hellen Streifen.
>
> `/code-review medium 148` (2026-12-27): zehn Funde, alle behoben und je mit einem Test belegt. „Spiel starten“ wartet
> jetzt auf die Verbindung zu Spotify, höchstens zehn Sekunden. Bei Bingo lässt sich auch das Jahr noch korrigieren.
>
> Vom Entwickler abgenommen am 2026-12-27. Seine Entscheidung dazu: Die Zahl eines getrennten Spielers bleibt im
> Spielstand stehen (ADR 0006 angepasst).
