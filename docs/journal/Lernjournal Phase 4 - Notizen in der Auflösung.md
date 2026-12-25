---
titel: Lernjournal Phase 4 - Notizen in der Auflösung
status: aktiv
phase: 4
erstellt: 2026-12-25
tags: [lernjournal, phase-4, online, notizen, supabase, playwright, tdd, code-review]
---

# Lernjournal Phase 4: Notizen in der Auflösung

Fortsetzung von [[Lernjournal Phase 4 - Moduswahl und Aktionsspalte]]. Gehört zu [[projects/musik-app/docs/Projektvision|Projektvision]].

## Erledigt

- [x] Dependabot-PRs geprüft und gemergt: #125 Playwright 1.66.0 → 1.66.1, #124 Next.js 16.5.2 → 16.5.3 (lokal mit dem
  neuen `main` kombiniert getestet, `checks.sh` und 23/23 Browser-Tests grün, kein Upgrade-Hinweis im Build).
- [x] PR #128: WebKit-Fehler nach dem Playwright-Update in `docs/tools/Playwright.md`.
- [x] Plan [[2026-12-25-notizen-in-der-aufloesung]] geschrieben, Mock mit Varianten gebaut (`mock-bauer`), A1/B1/C gewählt.
- [x] PR #129: Teil 2 des Online-Modus, Notizen in der Auflösung. Vor der Auflösung nur `notiert` (Stift in der
  Spielerleiste), danach schickt jedes Gerät seinen Text einmal, Notizfläche gesperrt, Liste „Notizen der Runde“ unter
  der Lösung, Notizfläche auch beim DJ. [[0016-notiztext-erst-bei-der-aufloesung|ADR 0016]].
- [x] `plan-pruefer` für #129: 6 Funde, 5 behoben (Reihenfolge der Liste, Buzzer-Test am Handy, Plantext, ADR-Satz zu
  „Notizen aus“), einer vom Entwickler entschieden (Hinweis bei Sendefehler).
- [x] `/code-review low 129`: 1 Fund (Hinweis teilte sich die Meldung mit anderen Nachrichten), behoben mit eigenem
  Fehlerzustand im Hook. 524 Tests, `checks.sh` grün, `npm run e2e` 24/24, CI grün.
- [x] PR #130: Tool-Notiz [[Transformers.js und Whisper]], Buzzer-Modus in README und Tools-Übersicht.
- [ ] Buzzer-Plan abschließen: `plan-pruefer` fand zwei echte Fehler (Song läuft bis 34,5 s statt 30 s, keine Meldung
  beim DJ ohne Audio) und kleinere Punkte. Stehen als Liste im Plan [[2026-12-17-buzzer-modus]], der bleibt `aktiv`.
- [ ] Notizen einmal selbst mit Spotify und zwei Geräten ausprobieren.

## Entscheidungen

| Art | Entscheidung | Warum | Wer |
|---|---|---|---|
| Technik | Notiztext erst bei der Auflösung, vorher nur `notiert` | [[0016-notiztext-erst-bei-der-aufloesung\|ADR 0016]] | Entwickler |
| Produkt | Der DJ bekommt online eine Notizfläche, ohne An/Aus | ADR 0008 sah sie vor, sonst stünde er in der Auflösung ohne Antwort da | Entwickler |
| Design | „Hat notiert“ als Stift im Kärtchen der Spielerleiste, „Anna 3“ bleibt als Text | keine neue Fläche, Browser-Tests suchen die Zeile | Entwickler |
| Produkt | Notizen in der Auflösung nur im Modus normal, nicht im Buzzer-Modus | dort antwortet nur einer per Mikrofon | Entwickler |
| Design | Liste unter der Lösung im Abschnitt „Runde“ (Mock A1/B1), der Abschnitt wächst online | Lösung und Antworten auf einen Blick | Entwickler |
| Produkt | Höchstens 200 Zeichen, getrimmt, nur Leerzeichen zählen nicht | im Plan unter „Aufgetaucht“ genannt, mit „passt“ bestätigt | Entwickler |
| Produkt | Wer „Notizen aus“ hat, schickt nichts, sieht aber die Liste der anderen | die Liste soll alle erreichen | Entwickler |
| Prüfen | Sendefehler der Notiz als eigene rote Zeile unter der Notizfläche, gelöscht beim nächsten Erfolg | erst geteilte Meldung, das Review zeigte Querwirkungen | Entwickler |
| Bauen | Eigene Notiz steht in der Liste an ihrer Ankunftsstelle (bei der Auflösung) | Fund des `plan-pruefer`, so verlangte es der Plan | Entwickler |
| Prüfen | Buzzer-Plan bleibt `aktiv`, die Funde stehen als Liste im Plan | zwei echte Fehler brauchen eine eigene Session | Entwickler |

## Befehle: Dependabot-PRs prüfen

```bash
gh pr checkout 125
npm ci
bash checks.sh
npx playwright install webkit
npm run e2e
git merge -q --no-edit origin/main
gh pr merge 124 --merge
```

- `gh pr checkout 125`: holt den Branch des PRs lokal, um ihn selbst zu testen.
- `npm ci`: installiert genau die Versionen aus `package-lock.json`, nach jedem Wechsel nötig.
- `npx playwright install webkit`: lädt die Safari-Engine passend zur neuen Playwright-Version.
- `git merge origin/main` (nur lokal): kombiniert #124 mit dem schon gemergten #125, damit genau der Stand nach dem
  Merge getestet wird.

## Befehle: Bauen und Prüfen

```bash
npx vitest run __tests__/ui/notizen-der-runde.test.tsx
npx playwright test e2e/online.spec.ts --repeat-each=3
gh pr checks 129 --watch
```

- `npx vitest run <datei>`: nur die Tests einer Datei, schnell während der Rot-Grün-Schleife.
- `--repeat-each=3`: jeden Browser-Test dreimal, deckt wackelige Tests im echten Raum auf.
- `gh pr checks <nr> --watch`: wartet, bis die CI fertig ist, Exit-Code 0 heißt grün.

## Neu gelernt

### Broadcast erreicht alle Geräte

Was über den Raum-Kanal von Supabase geht, bekommt jedes Gerät im Raum, auch wenn die App es nicht anzeigt. Wer die
Entwicklertools öffnet, liest es mit. Geheimes darf deshalb erst raus, wenn es nicht mehr geheim sein muss.

### Test als Fremder

Für eine unsichtbare Anforderung („kein Text vor der Auflösung“) prüft ein Test nicht die Oberfläche, sondern greift
zu wie ein Fremder: Ein dritter Bot schreibt in `routeWebSocket` mit `server.onMessage` alle Rahmen von Supabase mit.
Wer selbst `onMessage` setzt, muss die Rahmen auch selbst weitergeben (`socket.send`).

### Gegenprobe

Nach jedem Grün eine Zeile absichtlich kaputt machen, der Test muss rot werden. Zweimal blieb er grün: einmal prüfte
der Test zu wenig (vor „Notizen aus“ wurde nichts getippt), einmal hatte eine Prüfung im Code keine Wirkung und flog raus.

### Zustand beim Rendern ableiten

Statt in einem Effekt den Text bei der Auflösung festzuhalten, vergleicht der Hook beim Rendern die „Stelle“
(Spiel und Runde) mit der gemerkten und setzt dann sofort den neuen Zustand. So gibt es keinen Zwischenstand, in dem
noch der alte Text gilt, und spätere Änderungen am Text zählen nicht.

## Fehler und Lösungen

### `browserType.launch: Executable doesn't exist at …/ms-playwright/webkit-2413/pw_run.sh`

- **Wo:** `npm run e2e` auf dem Branch von PR #125, Projekt `iphone`.
- **Ursache:** Jede Playwright-Version erwartet eigene Browser, nur Chromium war neu geladen.
- **Lösung:** `npx playwright install webkit` (allgemein `npx playwright install chromium webkit` nach jedem Update).
- **Prüfen:** `npx playwright test --project=iphone` → `1 passed`.

### `strict mode violation: getByLabel('Notizen') resolved to 2 elements`

- **Wo:** neuer Browser-Test „Notizen erst in der Auflösung“, Prüfung auf `readonly`.
- **Ursache:** `getByLabel` vergleicht ohne `exact` Teile des Textes und zählt `aria-label="Notizen der Runde"` mit.
- **Lösung:** `getByRole("textbox", { name: "Notizen" })`.
- **Prüfen:** `npx playwright test e2e/online.spec.ts --repeat-each=3` → `6 passed`.

### `Code style issues found in the above file` bei `docs/plaene/…/mock.html`

- **Wo:** `bash checks.sh`, Schritt `format:check`, nach dem Mock des `mock-bauer`.
- **Ursache:** Prettier prüft auch HTML in `docs/`, der Mock war nicht formatiert.
- **Lösung:** `npx prettier --write docs/plaene/2026-12-25-notizen-in-der-aufloesung/mock.html`.
- **Prüfen:** `bash checks.sh` → `alles grün`.

## Aus dem Chat

-

## Offene Fragen

-

## Nächste Schritte

1. Notizen selbst ausprobieren: Online-Raum mit Spotify, zweites Gerät, beide notieren, „Lösung anzeigen“.
2. Buzzer-Plan fertig machen: 30-Sekunden-Grenze und Meldung ohne Audio (je mit Test), dazu die Texte nach ADR 0011 und
   „Jahr ±3“ am Handy. Danach über die übrigen Punkte der Liste entscheiden.
