---
titel: "Plan: Redesign „Plattenseite“ und Raum erst nach Modus und Ort"
status: aktiv
erstellt: 2026-12-21
tags: [plan, oberflaeche, design, raum, phase-4]
---

# Plan: Redesign „Plattenseite“ und Raum erst nach Modus und Ort

**Ziel:** Der Ablauf bis zur Playlist wird Start → Spotify oder Demo → Modus → Ort → Lobby → Playlist, der Raum mit
Code entsteht erst in der Lobby, und alle fünf Screens bekommen das Aussehen „Plattenseite“ (schwarz mit Grünstich,
grüne Haarlinien, Seladon als Akzent, Rost für Buzzer und Fehler).

**Vorgehen:** Erst der Ablauf in `start.tsx` mit den bestehenden Bausteinen (riskantester Teil: Raum später anlegen,
Neuladen, gespeicherte Räume), dann die Lobby, dann Farben und Schriften global über die Tokens in `app/globals.css`,
danach die Screens einzeln im neuen Stil und zuletzt die Browser-Tests. Tisch, Rad und Handy-Karte bekommen in diesem
Plan nur die neuen Farben und Schriften über die Tokens, ihr Aufbau folgt in einem eigenen Plan.

**Technik:** Next.js App Router, Tailwind v4 (Tokens in `@theme`), `next/font/google` (Doku:
`node_modules/next/dist/docs/app/getting-started/fonts.md`), Vitest mit Testing Library, Playwright. Keine neuen Pakete.

**Anforderung:** Gespräch vom 2026-12-21: Raum-Kachel erst nach Modus und Lobby, Design „zu KI-generiert“, Mock-Runden
1–4, freigegeben **V1 „Plattenseite“ plus Fortschrittslinie aus V3**. Mock:
[[projects/musik-app/docs/plaene/2026-12-21-redesign-plattenseite/mock.html|mock.html]] (`#v1`, Linie aus `#v3`), daraus
zusammengeführt und am 2026-12-21 freigegeben:
[[projects/musik-app/docs/plaene/2026-12-21-redesign-plattenseite/mock-final.html|mock-final.html]] (`#s1` bis `#s5`,
`#s4-leer`). Bei Abweichungen gilt `mock-final.html`.
Regeln: [[projects/musik-app/docs/plaene/2026-12-21-redesign-plattenseite/design-brief|Design-Brief]].

## Feste Vorgaben

- Farben nur über Tokens in `app/globals.css`, keine Hex-Werte im Markup (Brief, Floor 1). Ausnahme: `QRCodeSVG` braucht
  Farbwerte als Props, die stehen als Konstanten in `raum-kopf.tsx`.
- Tokens: `grund #0C110F`, `flaeche #131B17`, `ebene #1A251F`, `linie #20352B`, `rand #3A7A65`, `akzent #A8D8C2`
  (Seladon: Hauptaktion, Auswahl, Fokus, Raum-Code), `licht #E3ECE6`, `gedaempft #9DB3A8`, `signal #D08A76` (Rost:
  Buzzer, Fehler), `rost #5C2A24` (Rost-Fläche).
- Schriften: `--font-schild` Jost (500, 600), `--font-sans` Onest (400, 500, 600), `--font-ziffer` Newsreader (400,
  500) nur für Seitenbuchstaben „A/B“ und Tracknummern. Barlow entfällt.
- Verbote aus dem Brief: kein Gold, Neon, Glow, Verlauf; keine Labels in Versalien; kein Pfeil am Linktext; keine
  Mittelpunkt-Zeilen; kein Emoji; keine Karte in Karte; Kontrast Text ≥ 4.5:1, Ränder ≥ 3:1.
- Bedienelemente mindestens 44 px hoch, sichtbarer `focus-visible`-Ring in `akzent`.
- Klassisch heißt „Seite A“, Buzzer „Seite B“. Fortschritt: 1 Spotify, 2 Modus, 3 Ort, 4 Lobby, 5 Playlist.
- Ohne Supabase (Vorschauen) gibt es weder Modus noch Ort noch Raum: Anmelden führt zur Playlist, Demo zu „Spiel
  starten“, wie heute.
- Am Handy (unter `lg`) ist die Raum-Schublade auf der Playlist-Seite anfangs zugeklappt, damit die Playlists oben
  stehen (Entscheidung 2026-12-21). Am Desktop steht sie offen links. Gilt nur für den ersten Aufruf ohne gespeicherte
  Wahl in `raumSichtbar()`.
- Prüfbefehle: `bash checks.sh` vor jedem Commit, `npm run e2e` nach Aufgabe 2 und 8, nach Änderungen am Raum zusätzlich
  `npx playwright test --repeat-each=3`.

## Prüf-Schwerpunkte

1. Der DJ lädt in der Lobby oder im Spiel neu: Er landet in der Lobby mit demselben Code und Modus, die Handys bleiben
   im Raum (Test in Aufgabe 2).
2. Reifegrad: Auf dem Laptop liegt ein Raum aus der alten Version ohne `modus`: Die Lobby öffnet sich, gespielt wird
   klassisch, nichts stürzt ab (Test in Aufgabe 1 und 2).
3. „Modus ändern“ auf der Playlist-Seite, während der Raum schon offen ist: Der Raum und sein Code bleiben, nur der
   Modus ändert sich, danach geht es zurück zur Playlist (Test in Aufgabe 2).
4. Am Handy (390 × 844) ist in der Lobby die Hauptaktion ohne Scrollen sichtbar, und keine Seite scrollt seitlich (Test
   in Aufgabe 8).
5. Ein Spieler tritt in der Lobby bei, bevor der DJ eine Playlist hat: Er steht in der Trackliste als verbunden, sein
   Handy zeigt „Warte auf das Spiel …“ (Test in Aufgabe 8).
6. Unsichtbar: Vor der Lobby wird kein Raum angelegt und kein Realtime-Kanal geöffnet. Test greift direkt zu:
   `kanalOeffnen` wurde nicht aufgerufen und `tischRaumLaden()` ist `null`, solange Modus oder Ort fehlen (Aufgabe 2).

## Fremde Dienste

| Dienst | Timeout | Bei Ausfall | Grenze des Tarifs | Wiederholung | Bedingungen |
|---|---|---|---|---|---|
| Supabase Realtime | wie bisher in `lib/raum/kanal.ts` | Lobby zeigt den Fehler in der Trackliste, wie heute in der Schublade | unverändert, der Kanal öffnet nur später | unverändert | erlaubt (ADR 0001) |
| Google Fonts über `next/font` | – (lädt beim Build) | Build schlägt fehl, Production bleibt auf dem alten Stand | keine | Build neu starten | erlaubt (OFL-Schriften) |

## Dateien

- Ändern `lib/raum/speicher.ts`: `TischRaum` merkt sich den Modus.
- Ändern `app/ui/start.tsx`: der neue Ablauf als Zustandsfolge, Raum erst nach dem Ort.
- Neu `app/ui/ort-wahl.tsx`: Am Tisch oder Online mit Namen (übernimmt das Namensfeld aus `buehne.tsx`).
- Ändern `app/ui/buehne.tsx`: Startseite ohne Raum-Knöpfe: Auflegen, Mitspielen, Ausprobieren.
- Löschen `app/ui/raum-offen.tsx` und `__tests__/ui/raum-offen.test.tsx`: Den Zustand „Raum offen, nicht angemeldet“
  gibt es nicht mehr.
- Ändern `app/ui/raum-kopf.tsx`: zwei Ansichten, `lobby` (Platte, QR, Trackliste) und `schublade` (wie heute).
- Neu `app/ui/fortschritt.tsx`: die Schrittlinie.
- Ändern `app/ui/modus-wahl.tsx`, `app/ui/playlist-auswahl.tsx`, `app/ui/knopf.tsx`: neuer Stil.
- Ändern `app/globals.css`, `app/layout.tsx`: Tokens und Schriften.
- Ändern `e2e/hilfen/raum.ts`, `e2e/design.spec.ts` und die Specs, die den alten Ablauf klicken.
- Neu `docs/adr/0013-raum-erst-nach-modus-und-ort.md`, `docs/adr/0014-gestaltung-plattenseite.md`.

## Aufgaben

### Aufgabe 1: Der Raum merkt sich den Modus

**Dateien:**
- Ändern: `lib/raum/speicher.ts`
- Test: `__tests__/lib/raum/speicher.test.ts`

**Schnittstellen:**
- Liefert: `type TischRaum = { code: string; bekannt: string[]; dj?: string; modus?: SpielModus }` und
  `tischRaumModus(raum: TischRaum): SpielModus` (fehlt `modus`, dann `"normal"`).

- [x] **Schritt 1: Fehlschlagende Tests schreiben**

```ts
test("ein gespeicherter Raum behält seinen Modus", () => {
  tischRaumSpeichern({ code: "KWQZ", bekannt: [], modus: "buzzer" });
  expect(tischRaumModus(tischRaumLaden()!)).toBe("buzzer");
});

test("ein Raum aus der alten Version ohne Modus spielt klassisch", () => {
  localStorage.setItem("musik-app:tisch-raum", JSON.stringify({ code: "KWQZ", bekannt: ["Anna"] }));
  expect(tischRaumModus(tischRaumLaden()!)).toBe("normal");
});
```

- [x] **Schritt 2: Tests laufen lassen, sie müssen fehlschlagen**

`npx vitest run __tests__/lib/raum/speicher.test.ts` · Erwartet: FAIL, `tischRaumModus` ist nicht exportiert.

- [x] **Schritt 3: `modus?: SpielModus` in `TischRaum`, `tischRaumModus(raum: TischRaum): SpielModus` in `lib/raum/speicher.ts`**

- [x] **Schritt 4: Tests laufen lassen, sie müssen bestehen**

- [x] **Schritt 5: Prüfen und committen**

```bash
bash checks.sh
git add lib/raum/speicher.ts __tests__/lib/raum/speicher.test.ts
git commit -m "Remember the game mode with the table room"
```

### Aufgabe 2: Ablauf Start → Modus → Ort → Lobby → Playlist

**Dateien:**
- Ändern: `app/ui/start.tsx`, `app/ui/buehne.tsx`
- Neu: `app/ui/ort-wahl.tsx`, `docs/adr/0013-raum-erst-nach-modus-und-ort.md`
- Löschen: `app/ui/raum-offen.tsx`, `__tests__/ui/raum-offen.test.tsx`
- Ändern: `docs/adr/0012-spielmodus-vor-der-playlist.md` (Hinweis „geändert durch ADR 0013“)
- Test: `__tests__/ui/start.test.tsx`, `__tests__/ui/ort-wahl.test.tsx`, `__tests__/ui/buehne.test.tsx`

**Schnittstellen:**
- Nutzt: `tischRaumModus` aus Aufgabe 1, `ModusWahl` (unverändert), `RaumKopf` (unverändert), `PlaylistAuswahl`.
- Liefert:
  - `OrtWahl({ modus, onTisch, onOnline, onModusAendern }: { modus: SpielModus; onTisch: () => void; onOnline: (dj: string) => void; onModusAendern: () => void })`,
    Überschrift „Wo spielt ihr?“, Knöpfe „Am Tisch“ und „Online“; „Online“ zeigt das Feld „Dein Name“ und den Knopf
    „Online-Raum eröffnen“ (Name über `nameLesen`).
  - `Buehne({ supabase, anmeldenAus, hinweis, onAnmelden, onDemo, onBeitreten })`: Knöpfe „Mit Spotify anmelden“,
    „Demo starten“, Feld „Raum-Code“ mit „Beitreten“. Die Knöpfe „Am Tisch spielen“ und „Online spielen“ entfallen.
  - In `start.tsx`: `eroeffnen(modus: SpielModus, dj?: string)` speichert `{ code, bekannt: [], modus, dj? }`. Ein
    Zustand `weiter: boolean` trennt Lobby (`false`) und Playlist bzw. Spiel (`true`). In der Lobby: Knopf
    „Playlist wählen“ mit Spotify, „Spiel starten“ in der Demo.
- Zustandsfolge mit Supabase: kein Token und keine Demo und kein Raum → `Buehne`; Token oder Demo, kein Modus → `ModusWahl`;
  Modus, kein Raum → `OrtWahl`; Raum, nicht `weiter` → Lobby; Raum und `weiter` → Playlist bzw. Spiel. Ein gespeicherter
  Raum setzt den Modus mit `tischRaumModus` und öffnet die Lobby. „Modus ändern“ mit offenem Raum zeigt `ModusWahl`, die
  Wahl speichert den Modus im Raum und führt zurück zur Playlist. „Raum schließen“ führt zur Modus-Wahl.

- [x] **Schritt 1: Fehlschlagende Tests schreiben** (in `start.test.tsx`; alte Tests zu Bühne mit Raum-Knöpfen und
  `RaumOffen` werden auf den neuen Ablauf umgeschrieben, nicht gelöscht)

```ts
test("angemeldet: Modus, dann Ort, erst dann Raum und Kanal", async () => {
  // angemeldet, mit Supabase, kanalOeffnen als vi.fn um nachgebauterRaum().oeffnen
  fireEvent.click(await screen.findByRole("button", { name: /Buzzer/ }));
  expect(screen.getByRole("heading", { name: "Wo spielt ihr?" })).toBeDefined();
  expect(tischRaumLaden()).toBeNull();
  expect(kanalOeffnen).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: /^Am Tisch/ }));
  expect(tischRaumLaden()).toMatchObject({ modus: "buzzer" });
  expect(screen.getByText(tischRaumLaden()!.code)).toBeDefined();
  fireEvent.click(screen.getByRole("button", { name: "Playlist wählen" }));
  expect(await screen.findByRole("heading", { name: "Playlist wählen" })).toBeDefined();
});

test("Online fragt nach dem Namen und eröffnet einen Online-Raum", ...);        // tischRaumLaden() hat dj
test("Demo ohne Anmeldung: Modus, Ort, Lobby, Spiel starten im gewählten Modus", ...); // Buzzer: nach Drehen „00:00 / 00:30“
test("nach dem Neuladen öffnet ein gespeicherter Raum die Lobby mit seinem Modus", ...);
test("ein alter Raum ohne Modus öffnet die Lobby und spielt klassisch", ...);
test("Modus ändern im offenen Raum behält den Code und speichert den neuen Modus", ...);
test("Raum schließen führt zurück zur Modus-Wahl", ...);
test("ohne Supabase: Anmelden führt direkt zur Playlist, die Demo zu Spiel starten", ...);
```

  In `ort-wahl.test.tsx`: „Am Tisch ruft onTisch“, „Online zeigt Dein Name, Online-Raum eröffnen erst mit gültigem Namen
  aktiv und ruft onOnline mit dem Namen“, „Modus ändern ruft onModusAendern“, „der gewählte Modus steht über den
  Knöpfen“. In `buehne.test.tsx`: „keine Knöpfe Am Tisch spielen und Online spielen“, „Mit Spotify anmelden und Demo
  starten rufen ihre Handler“.

- [x] **Schritt 2: Tests laufen lassen, sie müssen fehlschlagen**

`npx vitest run __tests__/ui/start.test.tsx __tests__/ui/ort-wahl.test.tsx __tests__/ui/buehne.test.tsx`

- [x] **Schritt 3: `OrtWahl` anlegen, `Buehne` umbauen, Zustandsfolge in `start.tsx`, `RaumOffen` löschen**

  Lobby in dieser Aufgabe: `RaumKopf` wie heute plus Hauptaktion darunter; das Aussehen kommt in Aufgabe 3.

- [x] **Schritt 4: Tests laufen lassen, sie müssen bestehen**

- [x] **Schritt 5: ADR 0013 schreiben** (Kontext: Raum entstand am Anfang, Kachel schon vor Modus; Entscheidung: Raum
  nach Modus und Ort, Modus im Raum gespeichert, Raum schließen → Modus-Wahl; Alternativen: Raum wie bisher und Kachel
  später, Modus ganz am Anfang; Konsequenzen: `RaumOffen` entfällt, Spieler können erst ab der Lobby beitreten). In
  ADR 0012 unter Entscheidung den Satz „Geändert am 2026-12-21 durch ADR 0013“.

- [x] **Schritt 6: Prüfen und committen**

```bash
bash checks.sh
git add -A app/ui __tests__/ui docs/adr
git commit -m "Open the room only after mode and place are chosen"
```

Umgesetzt mit einer Abweichung: Die Browser-Tests (`e2e/hilfen/raum.ts` mit `raumEroeffnen(seite, dj?)`, die Specs mit
dem alten Ablauf, `design.spec.ts` „Lobby bei … px“) sind schon hier umgestellt, weil `npm run e2e` nach Aufgabe 2 sonst
nicht läuft. Aufgabe 8 ergänzt nur noch die neuen Prüfungen. `npx playwright test --repeat-each=3`: 60 bestanden.

### Aufgabe 3: Lobby als Plattenseite

**Dateien:**
- Ändern: `app/ui/raum-kopf.tsx`, `app/ui/start.tsx`
- Test: `__tests__/ui/raum-kopf.test.tsx`

**Schnittstellen:**
- Nutzt: Lobby-Zustand aus Aufgabe 2.
- Liefert: `RaumKopf` bekommt `ansicht?: "schublade" | "lobby"` (Standard `"schublade"`, Verhalten wie heute) und
  `modus?: SpielModus`, `aktion?: React.ReactNode`. In `"lobby"`: Überschrift „Der Raum ist offen“, der Code groß auf
  einem runden Label (`aria-label="Raum-Code KWQZ, Seite B, Buzzer, Online"`), darunter „Seite A, Klassisch“ bzw. „Seite B, Buzzer“ und
  „Am Tisch“ oder „Online“, QR-Code mit dem Satz „QR-Code scannen oder <Adresse> öffnen und den Code eingeben.“ (online:
  „Link schicken: <Adresse>/raum/<Code>“), Spieler als `<ol>` mit Nummer „01“, Name und „verbunden“ oder „getrennt“,
  Kopf „Spieler“ mit „n von m verbunden“, leer: „Noch niemand im Raum. Code oder QR zeigen.“; `aktion` und „Raum
  schließen“ darunter. Kanal, Presence und Nachrichten laufen in beiden Ansichten gleich, die Komponente bleibt beim
  Wechsel Lobby → Playlist gemountet (nur `ansicht` wechselt).

- [x] **Schritt 1: Fehlschlagende Tests schreiben**

```ts
test("Lobby zeigt Code auf dem Label, Modus und Ort, Spieler als nummerierte Liste", ...);
// getByLabelText("Raum-Code ABCD"), getByText("Seite B, Buzzer"), within(list).getAllByRole("listitem")[0].textContent enthält "01", "Anna", "verbunden"
test("Lobby ohne Spieler zeigt den Leer-Zustand", ...);
test("Lobby zeigt die übergebene Aktion und Raum schließen", ...);
test("Wechsel von Lobby zu Schublade verbindet den Kanal nicht neu", ...); // verbinden genau 1-mal
test("ohne gespeicherte Wahl beginnt die Schublade unter lg zugeklappt", ...); // matchMedia("(min-width: 1024px)") false → Knopf "Raum KWQZ zeigen"
```

- [x] **Schritt 2: Tests laufen lassen, sie müssen fehlschlagen**
- [x] **Schritt 3: Lobby-Ansicht in `raum-kopf.tsx`, `start.tsx` gibt `ansicht`, `modus` und `aktion` weiter**

  Am Handy: Label höchstens 200 px, Hauptaktion vor dem QR-Code, damit sie ohne Scrollen sichtbar ist.

- [x] **Schritt 4: Tests laufen lassen, sie müssen bestehen**
- [x] **Schritt 5: Prüfen und committen** · `bash checks.sh` · Commit „Show the lobby as a record label“

### Aufgabe 4: Farben und Schriften

**Dateien:**
- Ändern: `app/globals.css`, `app/layout.tsx`, `app/ui/raum-kopf.tsx` (QR-Farben)
- Neu: `docs/adr/0014-gestaltung-plattenseite.md`
- Test: `e2e/design.spec.ts`

**Schnittstellen:**
- Liefert: Tailwind-Klassen `bg-grund`, `bg-flaeche`, `bg-ebene`, `border-linie`, `border-rand`, `text-akzent`,
  `text-licht`, `text-gedaempft`, `text-signal`, `bg-rost`, `font-sans`, `font-schild`, `font-ziffer`.

- [x] **Schritt 1: Fehlschlagenden Browser-Test schreiben**

```ts
test("Grund, Text und Schriften der Plattenseite", async ({ page }) => {
  await page.goto("/");
  const body = page.locator("body");
  await expect(body).toHaveCSS("background-color", "rgb(12, 17, 15)");
  await expect(body).toHaveCSS("color", "rgb(227, 236, 230)");
  expect(await body.evaluate((e) => getComputedStyle(e).fontFamily)).toMatch(/Onest/);
});
```

- [x] **Schritt 2: `npx playwright test e2e/design.spec.ts -g "Plattenseite"`, er muss fehlschlagen**
- [x] **Schritt 3: Tokens nach „Feste Vorgaben“ in `globals.css`, Schriften mit `next/font/google` in `layout.tsx`
  (vorher `fonts.md` lesen), QR-Farben aus `licht` und `grund`, Barlow entfernen, Dev-Server neu starten**
- [x] **Schritt 4: Test muss bestehen; `bash checks.sh`**
- [x] **Schritt 5: ADR 0014 schreiben** (Kontext: alter Look „Anthrazit und Messing“ wirkte KI-generiert; Entscheidung:
  Plattenseite mit Tokens und Schriften wie oben, Regeln aus dem Design-Brief nach Hallmark; Alternativen: Runden 1–4
  mit A/B/C, D1–D3, S1/S2, V2/V3; Konsequenzen: Tisch und Handy erben die Farben, ihr Aufbau folgt später; ersetzt den
  Stil aus `docs/plaene/2026-10-22-design-ueberarbeitung.md`)
- [x] **Schritt 6: Committen** · Commit „Switch colors and fonts to the record sleeve style“

### Aufgabe 5: Startseite im neuen Stil

**Dateien:**
- Ändern: `app/ui/buehne.tsx`, `app/ui/knopf.tsx`
- Test: `__tests__/ui/buehne.test.tsx`, `__tests__/ui/knopf.test.tsx`

**Schnittstellen:**
- Nutzt: Tokens aus Aufgabe 4.
- Liefert: Startseite mit drei nummerierten Abschnitten wie im Mock: „Auflegen“ (Mit Spotify anmelden), „Mitspielen“
  (Label „Raum-Code vom DJ“, Platzhalter „ABCD“, Beitreten), „Ausprobieren“ (Demo starten). `Logo` und `ring` (Messing)
  entfallen. `Knopf` „haupt“: Fläche `akzent`, Schrift `grund`; „neben“: Rand `rand`, Schrift `licht`; eckig
  (Radius 4 px), mindestens 48 px hoch.

- [x] **Schritt 1: Fehlschlagende Tests** („Startseite zeigt Auflegen, Mitspielen und Ausprobieren als Überschriften“,
  „Code-Feld heißt Raum-Code vom DJ“, „ohne Supabase ist Beitreten aus und der Hinweis steht da“)
- [x] **Schritt 2: Tests müssen fehlschlagen**
- [x] **Schritt 3: Umbau nach `mock-final.html`, Screen „Start“, Desktop und Handy**
- [x] **Schritt 4: Tests müssen bestehen**
- [x] **Schritt 5: Prüfen und committen** · Commit „Restyle the start page as record sides“

### Aufgabe 6: Modus, Ort und Playlist im neuen Stil

**Dateien:**
- Ändern: `app/ui/modus-wahl.tsx`, `app/ui/ort-wahl.tsx`, `app/ui/playlist-auswahl.tsx`
- Test: `__tests__/ui/modus-wahl.test.tsx`, `__tests__/ui/ort-wahl.test.tsx`, `__tests__/ui/playlist-auswahl.test.tsx`

**Schnittstellen:**
- Liefert: `ModusWahl`: Klassisch als „Seite A“, Buzzer als „Seite B“ (Rost-Linie und -Symbol), je eine Trackliste der
  Schritte (A1–A4, B1–B4) mit Angaben rechts („30 Sekunden je Song“, „Mikrofon nötig“). Knopf-Namen beginnen weiter
  mit „Klassisch“ bzw. „Buzzer“. `OrtWahl`: zwei Tracks „01 Am Tisch“, „02 Online“. `PlaylistAuswahl`: Überschrift bleibt
  „Playlist wählen“, Modus-Zeile „Seite A, Klassisch“ bzw. „Seite B, Buzzer“ mit „ändern“.

- [x] **Schritt 1: Fehlschlagende Tests** („Modus-Wahl zeigt Seite A und Seite B“, „Buzzer-Karte nennt 30 Sekunden je
  Song“, „Ort-Wahl nummeriert 01 und 02“, „Playlist-Seite zeigt Seite B, Buzzer“)
- [x] **Schritt 2: Tests müssen fehlschlagen**
- [x] **Schritt 3: Umbau nach `mock-final.html`, Screens „Modus“, „Ort“, „Playlist“ mit Laden, Leer und Fehler**
- [x] **Schritt 4: Tests müssen bestehen**
- [x] **Schritt 5: Prüfen und committen** · Commit „Restyle mode, place and playlist pages“

### Aufgabe 7: Fortschrittslinie

**Dateien:**
- Neu: `app/ui/fortschritt.tsx`
- Ändern: `app/ui/start.tsx`
- Test: `__tests__/ui/fortschritt.test.tsx`, `__tests__/ui/start.test.tsx`

**Schnittstellen:**
- Liefert: `Fortschritt({ schritt }: { schritt: 1 | 2 | 3 | 4 | 5 })`: `<ol aria-label="Fortschritt">` mit „Spotify“,
  „Modus“, „Ort“, „Lobby“, „Playlist“; der aktuelle Schritt hat `aria-current="step"`, erledigte sind als erledigt
  markiert (Text für Screenreader, nicht nur Farbe). Gezeigt auf Modus (2), Ort (3), Lobby (4), Playlist (5); nicht auf
  der Startseite, nicht im Spiel, nicht ohne Supabase.

- [x] **Schritt 1: Fehlschlagende Tests** („Schritt 3 ist aktuell, 1 und 2 erledigt“, „in start.tsx steht die Linie
  auf Modus, Ort, Lobby und Playlist, im Spiel nicht“)
- [x] **Schritt 2: Tests müssen fehlschlagen**
- [x] **Schritt 3: `Fortschritt` nach Mock `#v3` (Linie unten), in `start.tsx` einbauen**
- [x] **Schritt 4: Tests müssen bestehen**
- [x] **Schritt 5: Prüfen und committen** · Commit „Show progress from Spotify to playlist“

### Aufgabe 8: Browser-Tests und Abgleich mit dem Mock

**Dateien:**
- Ändern: `e2e/hilfen/raum.ts`, `e2e/design.spec.ts`, Specs mit dem alten Ablauf (`spiel.spec.ts`,
  `zwei-runden.spec.ts`, `online.spec.ts`, `raum.spec.ts`, `wiederkommen.spec.ts`, `spieleabend.spec.ts`, je nach Fund)

**Schnittstellen:**
- Liefert: `Tisch.eroeffnen(browser, dj?)` klickt „Demo starten“ → „Klassisch“ → „Am Tisch“ bzw. „Online“ mit Namen;
  `demoStarten()` klickt in der Lobby „Spiel starten“.

- [x] **Schritt 1: Tests anpassen und ergänzen:** Design-Test „Lobby bei 390 × 844: Spiel starten ohne Scrollen
  sichtbar, kein seitliches Scrollen“ (`toBeInViewport()`), „Startseite, Modus, Ort, Lobby und Playlist bei 1440 und
  390 px ohne seitliches Scrollen“; Raum-Test „Anna tritt in der Lobby bei: Trackliste zeigt Anna verbunden, ihr Handy
  wartet auf das Spiel“
- [x] **Schritt 2: `npm run e2e` und `npx playwright test --repeat-each=3`, alle grün**
- [x] **Schritt 3: Screenshots der fünf Screens (Desktop und Handy) neben den Mock legen, Abweichungen beheben oder in
  der Übergabe nennen**
- [x] **Schritt 4: Prüfen und committen** · `bash checks.sh` · Commit „Update browser tests for the new flow“

> Abgleich mit `mock-final.html` (2026-12-21): Start, Modus, Ort, Lobby und Playlist stimmen bei 1280 und 390 px.
> Offen und nicht umgesetzt, weil neues Verhalten: rechts in der Kopfzeile „Bei Spotify angemeldet als …“ und
> „Zurück zur Lobby“. Die Schublade hat Farben und Ecken des Mocks, aber noch nicht seinen Aufbau (Überschrift „Raum
> für Nachzügler“, Adresse, „verbunden“ je Spieler). Playlists ohne Cover zeigen den ersten Buchstaben statt eines
> Musters. Im Spiel liegt die offene Schublade am Laptop über dem Rad, wie schon auf `main`.
