---
titel: Lernjournal Phase 4 - Moduswahl und Aktionsspalte
status: aktiv
phase: 4
erstellt: 2026-12-23
tags: [lernjournal, phase-4, design, tailwind, react, playwright, code-review]
---

# Lernjournal Phase 4: Moduswahl und Aktionsspalte

Fortsetzung von [[Lernjournal Phase 4 - Buzzer-Modus live]]. Gehört zu [[projects/musik-app/docs/Projektvision|Projektvision]].

## Erledigt

- [x] Spielmodus (Klassisch oder Buzzer) wird vor der Playlist gewählt (PR #122).
- [x] Redesign „Plattenseite“, Raum erst nach Modus und Ort (PR #123, ADR 0013 und 0014).
- [x] Neue Gestaltung über drei Mock-Runden gesucht, Variante B3 „Aktionsspalte“ gewählt.
- [x] Plan `docs/plaene/2026-12-22-redesign-aktionsspalte.md` mit 8 Aufgaben geschrieben und umgesetzt.
- [x] ADR 0015 „Gestaltung Aktionsspalte“ löst ADR 0014 ab.
- [x] Spielzustand mit Verlauf der Runden (`gespielt`, `gespieltMitAktueller`), Zeitleiste am Tisch.
- [x] Tisch, Lobby, Playlist, Vorbereiten, Handy-Karte und Beitritt in der Aktionsspalte.
- [x] Funde des `plan-pruefer` behoben, `/code-review low 126` ohne Funde, PR #126 gemergt.
- [ ] Dependabot-PRs #124 (Next.js) und #125 (Playwright) sind noch offen.

## Entscheidungen

| Art | Entscheidung | Warum | Wer |
|---|---|---|---|
| Design | Variante B3 „Aktionsspalte“: jeder Screen genau ein weißer Hauptknopf, links die Spalte „Was jetzt?“ | Die vorigen Layouts machten nicht klar, wo man klickt, siehe [[0015-gestaltung-aktionsspalte]] | Entwickler |
| Design | Tisch nach Option A wie im Mock: Rad etwa 420 px, Song und Knöpfe in der Spalte, die vier verdeckten Angaben entfallen | Rad mit mindestens 480 px und die alte Runde passten bei 1280 × 800 nicht neben die Spalte | Entwickler |
| Prüfen | Browser-Test für die Radgröße von mindestens 480 auf 380 px gesenkt | Folge von Option A | Entwickler |
| Design | Handy im Spiel: kompakter Kasten „Was jetzt?“ über der Karte statt voller Spalte, ADR 0015 angepasst | Karte und Notizen müssen bei 360 × 780 ohne Scrollen passen | Entwickler |
| Bauen | Plan normal umsetzen, ohne `/goal` | Wunsch des Entwicklers | Entwickler |
| Technik | Der Tisch legt seine Knöpfe per Portal (`ImSpalte`) in einen Platz des `Rahmen` | Der `RaumKopf` hält die Kanal-Verbindung und darf nicht neu eingehängt werden | ungefragt |
| Design | Raum-Schublade aufgeklappt kompakt: Code neben QR, Spieler als Kärtchen | Spalte und Raum mussten zusammen unter 800 px Höhe bleiben | ungefragt |
| Design | Kopfzeile zeigt „Raum KWQZ · Klassisch · Am Tisch“ statt „Runde 7“ | Nachzügler finden den Code ohne Aufklappen, die Runde steht im Abschnitt „Runde“ | ungefragt |
| Design | `Knopf` ist nie mehr gefüllt, nur `HauptKnopf` ist weiß | ADR 0015 verlangt genau einen gefüllten Knopf je Screen | ungefragt |
| Technik | Die Seiten in `app/` rahmen mit `div` statt `main` | Sonst gäbe es zwei `main` auf einer Seite | ungefragt |

## Befehle: Prüfen

```bash
bash checks.sh
caffeinate -i npx playwright test --repeat-each=3 --reporter=line
npx playwright test e2e/design.spec.ts --project=chromium
gh pr checks 126 --watch --interval 20
gh pr merge 126 --merge --delete-branch
```

- `bash checks.sh`: Lint, Formatierung, Typen, 494 Unit-Tests und Build in einem Befehl, vor jedem Commit.
- `caffeinate -i npx playwright test --repeat-each=3`: Jeder Browser-Test läuft dreimal, so fallen wackelige Tests auf.
  `caffeinate -i` hält den Mac wach, solange der Lauf dauert.
- `npx playwright test <datei> --project=chromium`: nur eine Datei in einem Browser, für schnelle Zwischenprüfungen.
- `gh pr checks 126 --watch`: wartet, bis die CI des PR fertig ist.
- `gh pr merge 126 --merge --delete-branch`: übernimmt den PR in `main` und löscht den Branch auf GitHub.

## Befehle: Messen im Browser

```bash
npx playwright test e2e/zz-messen.spec.ts --project=chromium --reporter=line; rm e2e/zz-messen.spec.ts
```

- Ein Wegwerf-Test misst mit `getBoundingClientRect()` die Höhe jedes Teils der Seite und gibt sie per `console.log`
  aus. So zeigte sich, dass die geöffnete Raum-Schublade (399 px) den Tisch auf 893 px Höhe brachte.

## Neu gelernt

### Portal (`createPortal`)

React kann ein Element an einer anderen Stelle im Seitenbaum zeichnen, als es im Code steht. Der Tisch steht im
Inhalt, legt aber Satz, Hauptknopf und Song per Portal in die Spalte. Seine Zustände (Rad dreht, Jahr korrigieren)
bleiben dabei in einer Komponente.

### Ein scrollender Bereich schneidet ab

Hat eine Liste `overflow-y-auto`, schneidet der Browser alles ab, was links oder rechts über ihren Rand ragt. Der
Punkt am Anfang der Zeitleiste war deshalb halb verschwunden. Die Lösung: den Punkt in den Innenabstand der Liste legen.

### Eine Prüfung mit frischem Blick findet, was man selbst abhakt

Der `plan-pruefer` fand nach „alle Schritte abgehakt“ noch sieben Lücken, darunter eine fehlende Legende und weitere
gefüllte Knöpfe. Wer selbst baut, hakt leicht ab, was er gemeint, aber nicht gebaut hat.

### Tests zählen nur, was sie suchen

Der Test „genau ein Hauptknopf“ zählte nur `.haupt-knopf`. Weiß gefüllte `Knopf` sah er nicht. Deshalb prüft jetzt ein
eigener Test, dass `Knopf` nie gefüllt ist.

## Fehler und Lösungen

### `Expected: <= 800  Received: 893`

- **Wo:** Browser-Test „Tisch passt im Spiel ohne Scrollen auf den Laptop“ nach dem Umbau des Tischs.
- **Ursache:** Die aufgeklappte Raum-Schublade in der Spalte war 399 px hoch.
- **Lösung:** Schublade kompakt (Code neben QR, Spieler als Kärtchen).
- **Prüfen:** `npx playwright test e2e/design.spec.ts:25 --project=chromium`

### `Found multiple elements with the role "heading"`

- **Wo:** `__tests__/ui/spiel-raum.test.tsx` und `e2e/online.spec.ts`, Suche nach der Lösung als Überschrift level 2.
- **Ursache:** In der Spalte ist „Was jetzt?“ ebenfalls eine Überschrift level 2.
- **Lösung:** Die Lösung im Abschnitt „Runde“ suchen (`within(getByRole("region", { name: "Runde" }))`).
- **Prüfen:** `npx playwright test e2e/online.spec.ts --repeat-each=3`

### `[warn] Code style issues found in the above file. Run Prettier with --write to fix.`

- **Wo:** `checks.sh` nach Änderungen per Python-Skript.
- **Ursache:** Der Prettier-Hook greift nur bei Edit und Write, nicht bei Änderungen über die Shell.
- **Lösung:** `npx prettier --write <dateien>` nach jeder Änderung per Shell.
- **Prüfen:** `bash checks.sh` endet mit Exit-Code 0.

### `html intercepts pointer events`

- **Wo:** Spieleabend in WebKit im Dreifachlauf, der Test hing bis zum Timeout.
- **Ursache:** nicht gefunden, trat nur zeitweise auf.
- **Lösung:** keine nötig, spätere Dreifachläufe waren grün (zuletzt 69/69). Weiter beobachten.
- **Prüfen:** `npx playwright test e2e/spieleabend.spec.ts --repeat-each=3`

### `command not found: timeout`

- **Wo:** Ein langer Testlauf sollte nach einer Frist abbrechen.
- **Ursache:** macOS hat den Befehl `timeout` aus GNU nicht.
- **Lösung:** Lange Läufe im Hintergrund starten und auf die Meldung warten.
- **Prüfen:** -

## Aus dem Chat

-

## Offene Fragen

- Warum hängt der Spieleabend in WebKit gelegentlich mit „html intercepts pointer events“?

## Nächste Schritte

1. Dependabot-PRs #124 (Next.js) und #125 (Playwright) prüfen und mergen.
2. Die Aktionsspalte mit Freunden am echten Spieleabend ausprobieren.
3. Teil 2 des Online-Modus planen: Notizen in der Auflösung.
