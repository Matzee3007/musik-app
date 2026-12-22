---
titel: "Plan: Redesign Aktionsspalte"
status: abgeschlossen
erstellt: 2026-12-22
tags: [plan, design, oberflaeche, redesign]
---

# Plan: Redesign Aktionsspalte

**Ziel:** Jeder Screen der App hat genau eine unübersehbare Hauptaktion. Am Laptop steht sie links in der festen
Spalte „Was jetzt?“, rechts nur Inhalt, am Handy steht die Spalte oben.

**Vorgehen:** Erst Farben, Schriften und Kategoriefarben tauschen (alle Screens erben sie). Dann entsteht eine
Komponente `Aktionsspalte`, und die Screens ziehen der Reihe nach um: Start, Modus und Ort, Lobby und Playlist, dann
Tisch mit neuer Zeitleiste der gespielten Songs, zuletzt Handy-Karte und Beitritt am Handy. Die Spiellogik bleibt, neu ist
nur ein Verlauf der Runden für die Zeitleiste.

**Technik:** Next.js 16.5, Tailwind v4 (`@theme` in `app/globals.css`), `next/font/google` (Anton, DM Sans,
Space Mono), Vitest mit Testing Library, Playwright.

**Anforderung:** Gespräch vom 2026-12-22. Freigegeben ist Variante **B3 Aktionsspalte** aus
`docs/plaene/2026-12-22-redesign-aktionsspalte/mock.html` (im Browser `mock.html?v=b3`). Grundlage war Variante A der
ersten Runde (Vorbild The Verge aus awesome-design-md, nur Gestaltungswerte) mit den Wünschen „weniger Mint“,
„Zeitleisten behalten“ und „für jeden direkt ersichtlich, wo man klicken muss“. Löst
[[0014-gestaltung-plattenseite|ADR 0014]] ab.

## Feste Vorgaben

- Bei Abweichungen zwischen Plan und Mock gilt der Mock (Variante B3).
- Genau ein gefüllter Hauptknopf je Screen: weiß (`akzent`), schwarze Schrift, mindestens 64 px hoch, Radius 12 px,
  volle Breite der Spalte, Pfeil `→` rechts. Nebenaktionen als Rahmenknopf (2 px Rand `rand`, mindestens 52 px) oder
  unterstrichener Link (mindestens 44 px).
- Spalte „Was jetzt?“: Überschrift „Was jetzt?“, ein Satz Anleitung, Hauptknopf, Nebenaktionen, unten Status. Ab
  760 px Breite links mit 360 px, Hintergrund `flaeche`, rechts Haarlinie `linie`. Schmaler steht sie über dem Inhalt.
- Kopfzeile: Wortmarke „Musik-Bingo“ (Anton, Versalien) links, rechts Kontext in `gedaempft` („Neuer Raum ·
  Klassisch“, „Raum KWQZ · Runde 7“).
- Tokens (Namen bleiben, Werte neu): `grund` #131313, `flaeche` #1b1b1b, `ebene` #262626, `linie` #2e2e2e, `rand`
  #8a8a8a, `akzent` #ffffff, `licht` #ffffff, `gedaempft` #a8a8a8, `signal` #ff6b5a, `rost` #3a1a16, neu `fokus`
  #4cc3ff (Fokusrahmen 3 px) und `verbunden` #3cffd0 (nur Status „verbunden“).
- Schriften: Anton (`font-schild`, Anzeigen in Versalien), DM Sans 400/500/700 (`font-sans`), Space Mono 400/700
  (`font-mono`, Zeitstempel und Codes). Jost, Onest und Newsreader entfallen.
- Kategoriefarben in `lib/kategorien.ts`: Titel #ffe14d, Interpret #ff7ac0, Jahrzehnt #ff8a3d, Jahr #4cc3ff,
  Jahr ±3 #b49cff. Schrift auf Kategorieflächen immer `grund`.
- Auswahl (Modus, Ort, Playlist): Karte als Knopf mit 2 px Rand und Feld „Auswählen“, gewählt 3 px Rand `akzent` und
  „✓ Ausgewählt“ (`aria-pressed="true"`). Weiter geht es erst mit dem Hauptknopf „Weiter“.
- Handy-Karte: Felder zeigen weiter den Kategorienamen (Spiellogik bleibt).
- Bedienelemente mindestens 44 px, Text mindestens 4.5:1, kein seitliches Scrollen bei 390 px.
- Prüfbefehle: `bash checks.sh` vor jedem Commit; nach Änderungen am Raum `npx playwright test --repeat-each=3`.
  Nach Änderungen an `app/globals.css` den Dev-Server neu starten.

## Prüf-Schwerpunkte

1. Der DJ klickt auf eine Modus-Karte und erwartet, dass es weitergeht: Die Karte zeigt „✓ Ausgewählt“, „Weiter“ ist
   der einzige gefüllte Knopf und führt weiter. Ohne Wahl ist „Weiter“ aus (Test in Aufgabe 3).
2. Online gewählt, aber kein Name: „Weiter“ bleibt aus, bis ein gültiger Name drinsteht (Test in Aufgabe 3).
3. Laptop 1280 × 800 im Spiel: Rad, Kategorie und Hauptknopf passen ohne Scrollen, obwohl links 360 px Spalte
   wegfallen (Browser-Test „Tisch passt im Spiel ohne Scrollen auf den Laptop“ bleibt grün, Aufgabe 6).
4. Ein Nachzügler will im laufenden Spiel beitreten: Der Code steht in der Kopfzeile, „Raum zeigen“ in der Spalte
   klappt QR und Spieler auf (Test in Aufgabe 6).
5. Auf jedem Screen gibt es genau einen gefüllten Hauptknopf (Test je Screen über `getAllByRole` und die Klasse des
   Hauptknopfs, Aufgaben 2 bis 7).
- Unsichtbare Anforderung: Die Zeitleiste zeigt nur Songs, deren Runde aufgelöst ist. Der laufende Song erscheint
  dort nicht vor „Lösung anzeigen“, sonst sehen alle am Tisch die Lösung (Test in Aufgabe 5 auf der reinen Funktion
  und in Aufgabe 6 in der Oberfläche).

## Fremde Dienste

| Dienst | Timeout | Bei Ausfall | Grenze des Tarifs | Wiederholung | Bedingungen |
|---|---|---|---|---|---|
| Google Fonts über `next/font` | – (beim Build) | Build lädt die Schrift beim Bauen, zur Laufzeit kein Abruf | keine | Build neu starten | erlaubt (OFL) |

Supabase und Spotify ruft der Plan nicht neu auf.

## Dateien

| Datei | Zuständig für |
|---|---|
| `app/globals.css`, `app/layout.tsx` | Tokens und Schriften |
| `lib/kategorien.ts` | Kategoriefarben |
| `app/ui/aktionsspalte.tsx` (neu) | `Aktionsspalte`, `HauptKnopf`, `NebenKnopf`, `Auswahl`, Hülle mit Kopfzeile |
| `app/ui/buehne.tsx` | Startseite |
| `app/ui/modus-wahl.tsx`, `app/ui/ort-wahl.tsx` | Modus und Ort mit Auswahl und „Weiter“ |
| `app/ui/raum-kopf.tsx` | Lobby (Code, QR, Spieler) und „Raum zeigen“ im Spiel |
| `app/ui/playlist-auswahl.tsx`, `app/ui/vorbereiten-ansicht.tsx` | Playlist wählen und vorbereiten |
| `app/ui/start.tsx` | Ablauf, Hülle; `Fortschritt` entfällt |
| `lib/spiel.ts` | Verlauf der Runden |
| `app/ui/zeitleiste.tsx` (neu) | Zeitleiste der gespielten Songs |
| `app/ui/tisch.tsx`, `app/ui/spiel-ansicht.tsx`, `app/ui/rad-ansicht.tsx` | Tisch in der Aktionsspalte |
| `app/ui/karte-ansicht.tsx`, `app/ui/handy-spiel.tsx`, `app/ui/handy-raum.tsx` | Handy |
| `docs/adr/0015-gestaltung-aktionsspalte.md` (neu) | Entscheidung |

## Aufgaben

### Aufgabe 1: Farben, Schriften, Kategoriefarben

**Dateien:**
- Ändern: `app/globals.css`, `app/layout.tsx`, `lib/kategorien.ts`, `app/ui/raum-kopf.tsx` (QR-Farben auf `#ffffff`
  und `#131313`)
- Neu: `docs/adr/0015-gestaltung-aktionsspalte.md`; in ADR 0014 Status `abgelöst durch ADR 0015`
- Test: `e2e/design.spec.ts`, `__tests__/lib/kategorien.test.ts`

**Schnittstellen:**
- Liefert: Tailwind-Klassen `bg-grund`, `bg-flaeche`, `bg-ebene`, `border-linie`, `border-rand`, `bg-akzent`,
  `text-licht`, `text-gedaempft`, `text-signal`, `bg-rost`, `outline-fokus`, `text-verbunden`, `font-schild`,
  `font-sans`, `font-mono`.

- [x] **Schritt 1: Fehlschlagende Tests:** Browser-Test „Grund, Text und Schriften der Plattenseite“ umbenennen in
  „Grund, Text und Schriften der Aktionsspalte“ mit `background-color` `rgb(19, 19, 19)`, `color`
  `rgb(255, 255, 255)`, Schrift passt auf `/DM Sans/`. Unit-Test „Kategoriefarben ohne Mint“: die fünf Werte aus
  „Feste Vorgaben“ in der Reihenfolge von `KATEGORIEN`.
- [x] **Schritt 2: Tests müssen fehlschlagen**
- [x] **Schritt 3: Tokens und Schriften nach „Feste Vorgaben“, Kategoriefarben, QR-Farben, Dev-Server neu starten**
- [x] **Schritt 4: Tests bestehen; `bash checks.sh`**
- [x] **Schritt 5: ADR 0015** (Kontext: „Plattenseite“ abgelehnt, „wo muss ich klicken?“; Entscheidung: B3 mit Tokens,
  Schriften und Regeln wie oben; Alternativen: Runde 1 A/B/C, Runde 2 A1–A3, Runde 3 B1/B2; Konsequenzen: alle
  Screens ziehen in die Aktionsspalte, `Fortschritt` und das Plattenlabel entfallen)
- [x] **Schritt 6: Committen** · „Switch colors and fonts to the action column style“

### Aufgabe 2: Aktionsspalte und Startseite

**Dateien:**
- Neu: `app/ui/aktionsspalte.tsx`, `__tests__/ui/aktionsspalte.test.tsx`
- Ändern: `app/ui/buehne.tsx`, `app/ui/knopf.tsx` (entfällt, wenn nichts es mehr nutzt; sonst bleibt `Knopf` als
  `NebenKnopf`-Alias bis Aufgabe 8), `__tests__/ui/buehne.test.tsx`

**Schnittstellen:**
- Liefert in `app/ui/aktionsspalte.tsx`:
  - `Seite({ kontext, spalte, children }: { kontext?: React.ReactNode; spalte: React.ReactNode; children:
    React.ReactNode })`: Kopfzeile mit Wortmarke (h1 „Musik-Bingo“) und Kontext, darunter Spalte (`<aside
    aria-label="Was jetzt?">` mit h2 „Was jetzt?“) und Inhalt (`<main>`).
  - `HauptKnopf({ onClick, disabled?, children })`: der gefüllte Knopf, Klasse `haupt-knopf` als Prüfmerkmal.
  - `NebenKnopf({ onClick, disabled?, children })`: Rahmenknopf.
  - `Satz({ children })`: Anleitung in der Spalte.
  - `Auswahl({ titel, text, gewaehlt, onClick })`: Auswahlkarte, `aria-pressed={gewaehlt}`.
- Startseite: Spalte mit „Du leitest das Spiel“ (HauptKnopf „Mit Spotify anmelden“, Link „Ohne Spotify: Demo
  starten“), Trennlinie, „Du spielst mit“ (Feld „Raum-Code“, HauptKnopf „Beitreten“). Inhalt: „Hör hin. Rate. Hak ab.“,
  der Satz aus dem Mock, Legende der Kategorien. Ohne Supabase ist der Mitspieler-Teil aus und der Hinweis steht da.

- [x] **Schritt 1: Fehlschlagende Tests:** „Seite zeigt Was jetzt? links und den Inhalt“, „HauptKnopf trägt
  haupt-knopf“, „Auswahl meldet gewählt über aria-pressed“; Startseite: „zeigt beide Wege: Du leitest das Spiel, Du
  spielst mit“, „Demo starten ist ein Link, kein gefüllter Knopf“, „ohne Supabase ist Beitreten aus und der Hinweis
  steht da“. Bestehende Tests der Startseite (Anmelden, Demo, Beitreten mit „ab cd“ → „ABCD“) bleiben.
- [x] **Schritt 2: Tests müssen fehlschlagen**
- [x] **Schritt 3: Komponenten und Startseite nach Mock (Screen „Start“, 1280 und 390)**
- [x] **Schritt 4: Tests bestehen; `bash checks.sh`**
- [x] **Schritt 5: Committen** · „Add the action column and restyle the start page“

> Die Startseite hat zwei gefüllte Knöpfe, einen je Weg. Das zeigt der Mock so, Prüf-Schwerpunkt 5 nimmt die
> Startseite aus.

### Aufgabe 3: Modus und Ort mit Auswahl und „Weiter“

**Dateien:**
- Ändern: `app/ui/modus-wahl.tsx`, `app/ui/ort-wahl.tsx`, `app/ui/start.tsx`
- Test: `__tests__/ui/modus-wahl.test.tsx`, `__tests__/ui/ort-wahl.test.tsx`, `__tests__/ui/start.test.tsx`,
  `e2e/hilfen/raum.ts`

**Schnittstellen:**
- Nutzt: `Seite`, `HauptKnopf`, `Auswahl`, `Satz` aus Aufgabe 2.
- Liefert: `ModusWahl({ zurueck, onWaehlen, onZurueck })` und `OrtWahl({ modus, onTisch, onOnline, onModusAendern })`
  mit gleichen Props wie heute. Neu ist nur der Ablauf: Karte wählen, dann HauptKnopf „Weiter“. Kontext „Neuer Raum“
  bzw. „Neuer Raum · Klassisch“. Zurück als Link „← Zurück“ (Modus: Text aus `zurueck`). Online gewählt: Feld „Dein
  Name“ unter den Karten, „Weiter“ erst mit gültigem Namen (`nameLesen`).
- `e2e/hilfen/raum.ts` `raumEroeffnen` klickt nach jeder Karte „Weiter“.

- [x] **Schritt 1: Fehlschlagende Tests:** „Modus: Klick auf eine Karte wählt sie, erst Weiter ruft onWaehlen“,
  „Modus: ohne Wahl ist Weiter aus“, „Ort: Online ohne Namen lässt Weiter aus, mit Namen ruft Weiter onOnline“, „Ort:
  Am Tisch und Weiter ruft onTisch“, „genau ein haupt-knopf auf Modus und Ort“. In `start.test.tsx` die Abläufe um
  „Weiter“ ergänzen.
- [x] **Schritt 2: Tests müssen fehlschlagen**
- [x] **Schritt 3: Umbau nach Mock (Screens „Modus“ und „Ort“)**
- [x] **Schritt 4: Tests bestehen; `bash checks.sh`; `npx playwright test --repeat-each=3`**
- [x] **Schritt 5: Committen** · „Choose mode and place with a clear next button“

> Abweichung (technischer Weg): `Seite` ist in `Rahmen`, `Spalte` und `Inhalt` geteilt. Modus und Ort liefern nur
> Spalte und Inhalt, den Rahmen setzt `start.tsx`, damit `RaumKopf` (hält die Verbindung zum Raum) beim Wechsel der
> Screens nicht neu verbindet. Dazu `Frage`, `Auswahlen` und `TextKnopf`. „← Zurück“ auf dem Ort ersetzt „Modus
> ändern“, der Modus steht in der Kopfzeile. Beobachtung: Im Dreifachlauf aller Browser-Tests hing
> `spieleabend.spec.ts` (WebKit) dreimal an einem Klick, den Playwright als „html intercepts pointer events“ meldet,
> einmal auch direkt danach einzeln. Danach einzeln 1/1 und dreifach 3/3 grün. Bei Aufgabe 8 erneut beobachten.

### Aufgabe 4: Lobby, Playlist und Vorbereiten

**Dateien:**
- Ändern: `app/ui/raum-kopf.tsx` (Lobby-Ansicht ohne Plattenlabel), `app/ui/playlist-auswahl.tsx`,
  `app/ui/vorbereiten-ansicht.tsx`, `app/ui/start.tsx` (Hülle über `Seite`, `Fortschritt` raus)
- Löschen: `app/ui/fortschritt.tsx`, `__tests__/ui/fortschritt.test.tsx`
- Test: `__tests__/ui/raum-kopf.test.tsx`, `__tests__/ui/playlist-auswahl.test.tsx`, `__tests__/ui/start.test.tsx`

**Schnittstellen:**
- Nutzt: Aufgaben 2 und 3.
- Lobby: Spalte „Zeig den Code deinen Freunden. Wenn alle da sind, wähle die Playlist.“, HauptKnopf aus `aktion`
  („Playlist wählen“ bzw. „Spiel starten“, ohne Anmeldung „Mit Spotify anmelden“ als HauptKnopf und „Demo starten“
  als NebenKnopf), NebenKnopf „Raum schließen“, Status „n von m Spielern verbunden“. Inhalt: Code groß in Anton
  (`aria-label="Raum-Code KWQZ"`), QR, Anleitung mit Adresse, Liste „Spieler“ mit „verbunden“ in `verbunden` bzw.
  „getrennt“. Kontext „Raum KWQZ · Klassisch · Am Tisch“.
- Playlist: Spalte „Wähle rechts eine Playlist.“, HauptKnopf „Weiter“ (erst mit Wahl), Nebenwege „Modus ändern“,
  „Demo starten“, „Abmelden“. Inhalt: Playlists als `Auswahl`-Zeilen mit Cover, Name, „n Songs“.
- Vorbereiten: Spalte mit Fortschritt der Jahre als Satz, HauptKnopf wie heute („Spiel starten“), Nebenweg „Zurück“.

- [x] **Schritt 1: Fehlschlagende Tests:** „Lobby zeigt den Code groß, Spieler mit verbunden und getrennt, genau ein
  haupt-knopf“, „Playlist: Klick wählt, erst Weiter ruft onWaehlen“, „Playlist ohne Wahl: Weiter aus“, „keine
  Fortschrittslinie mehr“ (start.test: `queryByRole("list", { name: "Fortschritt" })` null).
- [x] **Schritt 2: Tests müssen fehlschlagen**
- [x] **Schritt 3: Umbau nach Mock (Screen „Lobby“; Playlist und Vorbereiten im selben Muster)**
- [x] **Schritt 4: Tests bestehen; `bash checks.sh`; `npx playwright test --repeat-each=3`**
- [x] **Schritt 5: Committen** · „Move lobby, playlist and preparation into the action column“

> Stand nach Aufgabe 4: `checks.sh` grün (483 Tests). Browser-Tests dreifach: alle grün außer drei Tests zur Größe des
> Tischs im Spiel („Tisch passt im Spiel ohne Scrollen auf den Laptop“, „Abschnitt zur Runde bleibt in jedem Zustand
> gleich groß“, Spieleabend „Bingo am Tisch“, Höhe 1136 statt höchstens 800 px). Der Tisch steht bis Aufgabe 6 nur
> im Inhaltsbereich, die drei Tests gehören zu deren Schritt 4. `RaumKopf` hat keinen `modus` mehr (Modus steht in der
> Kopfzeile), `ModusZeile`, `SEITE` und die Platte sind entfernt, die Lobby nummeriert die Spieler nicht mehr (Mock).

### Aufgabe 5: Verlauf der Runden

**Dateien:**
- Ändern: `lib/spiel.ts`
- Test: `__tests__/lib/spiel.test.ts`

**Schnittstellen:**
- Liefert: `Runde.beginn: number` (Zeit in ms beim Start der Runde) und `Spiel.gespielt: Runde[]` (aufgelöste
  Runden, neueste zuerst). `rundeStarten(spiel, zufall = Math.random, jetzt = Date.now())` setzt `beginn` und legt die
  vorige Runde vorne in `gespielt`, wenn sie aufgelöst war. `spielStarten` beginnt mit `gespielt: []`.
  `gespieltMitAktueller(spiel: Spiel): Runde[]`: `gespielt`, davor die aktuelle Runde nur, wenn sie aufgelöst ist.

- [x] **Schritt 1: Fehlschlagende Tests:** „neues Spiel hat keinen Verlauf“, „die nächste Runde legt die aufgelöste
  vorige vorne in gespielt“, „beginn ist der übergebene Zeitpunkt“, „eine nicht aufgelöste Runde erscheint nicht in
  gespieltMitAktueller“ (unsichtbare Anforderung), „aufgelöst erscheint sie vorne“.
- [x] **Schritt 2: Tests müssen fehlschlagen**
- [x] **Schritt 3: Umsetzung in `lib/spiel.ts`**
- [x] **Schritt 4: Tests bestehen; `bash checks.sh`**
- [x] **Schritt 5: Committen** · „Keep a history of played rounds“

> Vor Aufgabe 4 umgesetzt (unabhängig, Tests lagen bereit). `rundeAusStand` (Handy) setzt `beginn: 0`, die Handys
> zeigen keine Zeitleiste.

### Aufgabe 6: Tisch in der Aktionsspalte mit Zeitleiste

**Dateien:**
- Neu: `app/ui/zeitleiste.tsx`, `__tests__/ui/zeitleiste.test.tsx`
- Ändern: `app/ui/tisch.tsx`, `app/ui/spiel-ansicht.tsx`, `app/ui/raum-kopf.tsx` (Schublade wird „Raum zeigen“ in der
  Spalte), `app/ui/start.tsx`
- Test: `__tests__/ui/spiel-ansicht.test.tsx`, `__tests__/ui/spiel-aufloesung.test.tsx`, `__tests__/ui/spiel-musik.test.tsx`,
  `__tests__/ui/tisch-zuschauer.test.tsx`, `__tests__/ui/raum-kopf.test.tsx`,
  `e2e/design.spec.ts`, `e2e/hilfen/raum.ts`

**Schnittstellen:**
- Nutzt: `gespieltMitAktueller` aus Aufgabe 5, `Seite`, `HauptKnopf`, `NebenKnopf`, `Satz` aus Aufgabe 2.
- Liefert: `Zeitleiste({ runden }: { runden: Runde[] })`: `<section aria-label="Gespielte Songs">` mit `<ol>`, je
  Runde `<time>` (HH:MM aus `beginn`), Titel fett, Interpret, Kategorie mit Farbquadrat. Leer: „Noch kein Song
  gespielt.“
- Tisch: Die Knöpfe ziehen in die Spalte, die Logik bleibt. Hauptknopf je Zustand: „Rad drehen“ → „Lösung anzeigen“
  → „Nächste Runde“ („Von vorn“ bei leerem Stapel, „Neues Spiel“ bei Bingo). Sätze aus dem Mock: „Dreh das Rad. Dann
  startet der Song.“, „Alle raten: <Kategorie>. Zeig die Lösung, wenn alle so weit sind.“, „Wer richtig lag, hakt
  sein Feld ab.“ Nochmal, Weiterhören, Anhalten und Demo beenden sind NebenKnöpfe. Buzzer-Knopf und Jahr-Korrektur
  bleiben, wo sie fachlich hingehören (Inhalt). Inhalt: Rad, Schild der Kategorie in ihrer Farbe, Song mit Fortschritt,
  Zeitleiste. Kontext „Raum KWQZ · Runde 7“.
- „Raum zeigen“: NebenKnopf in der Spalte (`aria-expanded`), klappt Code, QR und Spieler in der Spalte auf; ersetzt die
  schwebende Schublade. Die Testhilfe `schubladeOeffnen` klickt ihn.

- [x] **Schritt 1: Fehlschlagende Tests:** Zeitleiste: „zeigt Uhrzeit, Titel und Kategorie je Runde“, „leer: Noch
  kein Song gespielt.“; Tisch: „Hauptknopf heißt je Zustand Rad drehen, Lösung anzeigen, Nächste Runde“, „genau ein
  haupt-knopf je Zustand“, „der laufende Song steht nicht in der Zeitleiste, bis die Lösung gezeigt ist“; Raum: „Raum
  zeigen klappt Code und QR in der Spalte auf“.
- [x] **Schritt 2: Tests müssen fehlschlagen**
- [x] **Schritt 3: Umbau nach Mock (Screen „Spiel“, drei Zustände)**
- [x] **Schritt 4: Tests bestehen; `bash checks.sh`; `npx playwright test --repeat-each=3` (darin „Tisch passt im Spiel
  ohne Scrollen auf den Laptop“)**
- [x] **Schritt 5: Committen** · „Move the table into the action column with a timeline“

> Entscheidung des Entwicklers am 2026-12-22 (Option A, wie im Mock): Bei 1280 × 800 passten Rad (mindestens 480 px)
> und der alte Abschnitt „Runde“ mit verdecktem Cover und vier verdeckten Angaben nicht neben die Spalte. Der Tisch
> folgt jetzt dem Mock: Rad höchstens 420 px (Browser-Test mindestens 380 statt 480 px), daneben Runde (Kategorie,
> Lösung, Buzzer) und Zeitleiste. Song mit Cover, Titel, Interpret, Jahr, Jahrzehnt sowie „Jahr korrigieren“ stehen
> in der Spalte, die vier verdeckten Angaben entfallen. Technischer Weg: Der Tisch legt seine Spalte über `ImSpalte`
> (Portal in einen Platz des `Rahmen`), ohne Rahmen (Tests, Zuschauer) steht sie an Ort und Stelle. „Raum zeigen“
> bleibt der bisherige Umschalter (`aria-expanded`) unter der Spalte, aufgeklappt jetzt kompakt (Code neben QR,
> Spieler als Kärtchen), damit Spalte und Raum im Spiel auf 800 px Höhe passen. Abweichung: Der Kontext der
> Kopfzeile bleibt „Raum KWQZ · Klassisch · Am Tisch“ statt „Runde 7“, die Runde steht im Abschnitt „Runde“.
> Prüfung: `checks.sh` grün (487 Tests). Browser-Tests dreifach: 65 grün, rot waren `online.spec.ts` (sucht die
> Lösung jetzt im Abschnitt „Runde“, dort ist „Was jetzt?“ eine zweite Überschrift) und einmal „Name schon vergeben“
> in `raum.spec.ts`. Danach beide Dateien dreifach 12/12 grün.

### Aufgabe 7: Handy-Karte und Beitritt

**Dateien:**
- Ändern: `app/ui/karte-ansicht.tsx`, `app/ui/handy-spiel.tsx`, `app/ui/handy-raum.tsx`
- Test: `__tests__/ui/karte-ansicht.test.tsx`, `__tests__/ui/handy-spiel.test.tsx`, `__tests__/ui/handy-raum.test.tsx`

**Schnittstellen:**
- Nutzt: `Seite`, `HauptKnopf`, `Satz` aus Aufgabe 2.
- Karte: Felder dunkel (`ebene`, Rand `linie`), Kategoriename in ihrer Farbe. Antippbar (nicht `ausgegraut`, nicht
  abgehakt) heißt: Fläche in der Farbe der Kategorie, 3 px weißer Rand, Schrift `grund`. Abgehakt: durchgestrichen mit
  „✓“. `aria-label` bleibt „Feld <Kategorie>“. Legende darunter.
- Handy-Spiel: Spalte oben mit „<Kategorie> ist dran“ und „Lagst du richtig? Tippe dein farbiges Feld.“; ohne Runde
  „Warte auf das Spiel …“. Kontext „Raum KWQZ · Anna“.
- Beitritt: Spalte mit „Dein Name“ und HauptKnopf „Beitreten“, Inhalt erklärt kurz das Spiel.

- [x] **Schritt 1: Fehlschlagende Tests:** „antippbare Felder tragen data-jetzt, andere nicht“, „abgehakte Felder
  zeigen ✓“, „Handy zeigt <Kategorie> ist dran“, „Beitritt hat genau einen haupt-knopf“.
- [x] **Schritt 2: Tests müssen fehlschlagen**
- [x] **Schritt 3: Umbau nach Mock (Screen „Karte“)**
- [x] **Schritt 4: Tests bestehen; `bash checks.sh`; `npx playwright test --repeat-each=3` (darin „Felder am Handy zeigen
  ihr Wort ganz“ und „Handy … passt ohne Scrollen“)**
- [x] **Schritt 5: Committen** · „Restyle the phone card and join page“

> Umgesetzt: Felder mit `data-jetzt` (Kategoriefarbe, 3 px weißer Rand), graue Felder dunkel mit farbigem Wort,
> abgehakte mit ✓ (`data-haken`) statt Kreuz-Stempel, Animation `stempel` aus `globals.css` entfernt. Am Handy ein
> kompakter Abschnitt „Was jetzt?“ über der Karte („Hör zu und rate: Titel“ bzw. „Titel ist dran“), keine volle
> Spalte, damit Karte und Notizen bei 360 × 780 ohne Scrollen passen. Beitritt als `Seite` mit genau einem Hauptknopf
> „Beitreten“. Die Seiten in `app/` rahmen jetzt mit `div` statt `main`, damit es nur ein `main` gibt.
> Prüfung: `checks.sh` grün (490 Tests), Browser-Tests dreifach 69/69 grün.

### Aufgabe 8: Aufräumen, Browser-Tests, Abgleich mit dem Mock

**Dateien:**
- Ändern: `e2e/design.spec.ts`, betroffene Specs; ungenutzte Komponenten entfernen (`Knopf`, `LINK`, `Platte`,
  `ModusZeile`, falls nichts sie mehr nutzt)

- [x] **Schritt 1: Browser-Test „Startseite, Modus, Ort, Lobby und Playlist bei 1440 und 390 px ohne seitliches
  Scrollen“ und „auf Modus, Ort, Lobby, Playlist und Tisch genau ein Hauptknopf sichtbar“ (`.haupt-knopf` zählt 1)**
- [x] **Schritt 2: `npx playwright test --repeat-each=3` grün**
- [x] **Schritt 3: Screenshots aller Screens (1280 und 390) neben `mock.html?v=b3` legen, Abweichungen beheben oder hier
  notieren**
- [x] **Schritt 4: `bash checks.sh`, committen** · „Update browser tests for the action column“

> Abgleich mit dem Mock (Screenshots bei 1280 × 800 und 390 px): Tisch, Spalte, Zeitleiste und Handy-Karte entsprechen
> B3. Behoben: Der Punkt der Zeitleiste wurde vom Scrollen der Liste halb abgeschnitten (Linie jetzt je Eintrag).
> Bleibende Abweichungen: Kontext der Kopfzeile ist Raum, Modus und Ort statt „Runde 7“ (Aufgabe 6); „Andere Playlist“
> und „Demo beenden“ bleiben als Links über dem Inhalt; das Handy zeigt „Was jetzt?“ als kompakten Kasten über der
> Karte statt als volle Spalte (Aufgabe 7). `Knopf` bleibt, er dient noch Speichern, Richtig/Falsch und dem Ton;
> `Platte` und `ModusZeile` gibt es nicht mehr.
> Prüfung: `checks.sh` grün (490 Tests), Browser-Tests dreifach 69/69 grün, auch der Spieleabend in WebKit.

## Nachtrag: Funde des plan-pruefer (2026-12-23)

- Behoben: Legende unter der Handy-Karte; `Knopf` nie mehr gefüllt (Richtig, Antwort beenden), „Spiel starten“ ohne Raum
  als `HauptKnopf`; `LINK` entfernt; Vorbereiten nennt den Fortschritt in der Spalte („Jahre gesucht: n von m.“);
  Fokusrahmen überall `fokus` 3 px. Neue Tests: Kopfzeile im Spiel (`e2e/design.spec.ts`), „Raum zeigen klappt Code und
  QR in der Spalte auf“, genau ein Hauptknopf beim Vorbereiten, `Knopf` nie gefüllt.
- Entschieden (Entwickler, 2026-12-23): Am Handy bleibt im Spiel der kompakte Kasten statt voller Spalte. ADR 0015 und
  die Projektvision (Song am Tisch in der Spalte) sind angepasst.
- Zum Abnicken, bleibt so: Die Spalte setzt bei Tailwind `md` (768 px) statt 760 px ein. Während das Rad dreht, gibt es
  keinen Hauptknopf, der Satz sagt „Gleich steht das Rad.“

