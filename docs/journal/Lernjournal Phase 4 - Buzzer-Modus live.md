---
titel: Lernjournal Phase 4 - Buzzer-Modus live
status: aktiv
phase: 4
erstellt: 2026-12-19
tags: [lernjournal, phase-4, buzzer, webrtc, whisper, code-review, vitest]
---

# Lernjournal Phase 4: Buzzer-Modus live

Fortsetzung von [[Lernjournal Phase 4 - Buzzer-Modus]]. Gehört zu
[[projects/musik-app/docs/Projektvision|Projektvision]].

## Erledigt

- [x] `main` in `feature/buzzer-mode` geholt, Konflikt in `package.json` und `package-lock.json` aufgelöst (Next.js
  16.5.2 und `@huggingface/transformers` 4.3.2).
- [x] Gerätetest 1 bestanden: Der echte Spotify-Ton ist online am zweiten PC hörbar. Gebuzzert hat der DJ am Laptop.
- [x] `/code-review low 113`: neun Funde, alle behoben, 24 neue Testfälle (449 Tests grün).
- [x] Gerätetest 2 bestanden: Antworten vom zweiten PC, falsch und richtig, mit echter Spotify-Wiedergabe.
- [x] PR #113 gemergt, der Buzzer-Modus ist auf `musik-bingo.vercel.app` live.
- [x] Worktree `musik-app-buzzer-mode` entfernt, er enthielt nur `node_modules` und Build-Dateien.
- [x] MIT-Lizenz mit Rechteinhaber `Matzee3007` angelegt, README ergänzt, PR #120 gemergt.

## Entscheidungen

| Art | Entscheidung | Warum | Wer |
|---|---|---|---|
| Prüfen | Alle neun Review-Funde vor dem Merge beheben | Jeder kann einen Spieleabend stören | Entwickler |
| Produkt | Keine oder mehrere erkannte Jahreszahlen sind strittig, auch „keine Ahnung“ ([[0011-buzzer-modus-mit-lokaler-ki\|ADR 0011]]) | Die KI kann die Antwort nicht eindeutig lesen | ungefragt |
| Produkt | Titel und Interpret: Einleitungen wie „Das ist“ zählen nicht mit, steht die Lösung neben anderen Wörtern, ist es strittig ([[0011-buzzer-modus-mit-lokaler-ki\|ADR 0011]]) | „Queen oder Abba“ soll nicht automatisch gewinnen | ungefragt |
| Technik | Wer während einer Antwort beitritt, hört diese Antwort nicht | Ein Neustart der Verbindungen bräche die Aufnahme ab | ungefragt |

## Befehle: Merge und Prüfung

```bash
git merge --no-commit origin/main
npm install --package-lock-only
npm ci
bash checks.sh
gh pr checks 113 --watch
```

- `git merge --no-commit origin/main`: holt `main` in den Branch, ohne gleich zu committen, damit erst geprüft wird.
- `npm install --package-lock-only`: ergänzt nur die Lock-Datei, hier um das Paket aus dem Branch.
- `npm ci`: installiert genau nach `package-lock.json`.
- `bash checks.sh`: alle Prüfungen und der Build.
- `gh pr checks 113 --watch`: wartet auf die CI des PRs.

## Neu gelernt

### Ein gestopptes Mikrofon merkt die Gegenseite nicht

`track.stop()` beendet die Spur nur auf dem eigenen Gerät. Im Versuch mit Chromium blieb die Spur beim Empfänger
12 Sekunden später noch `live`, und sein Recorder nahm weiter auf. Erst das Schließen der Verbindung beendete sie. Das
Ende muss deshalb als eigene Nachricht (`ende`) ankommen.

### Ein Gerätetest prüft nur den Weg, der benutzt wurde

Der erste Test war erfolgreich, obwohl der Weg vom zweiten PC zum DJ fehlerhaft war: Gebuzzert hatte der DJ, dessen
Aufnahme direkt auf dem Laptop läuft. In Testschritte gehört deshalb, welches Gerät handelt.

### Späte Ergebnisse brauchen eine Nummer

Die KI-Prüfung kann fertig werden, wenn schon die nächste Runde läuft. Jeder Antwortversuch hat jetzt eine Nummer, ein
Ergebnis mit alter Nummer wird verworfen.

## Fehler und Lösungen

### `CONFLICT (content): Merge conflict in package-lock.json`

- **Wo:** beim Merge von `main` in `feature/buzzer-mode`, ebenso in `package.json`.
- **Ursache:** `main` hatte neue Versionen, der Branch ein zusätzliches Paket in denselben Zeilen.
- **Lösung:** beide Dateien aus `main` nehmen, das Paket wieder eintragen, Lock-Datei mit npm ergänzen.
- **Prüfen:** `npm ci` und `bash checks.sh` laufen durch.

### `error TS2307: Cannot find module '@huggingface/transformers' or its corresponding type declarations.`

- **Wo:** `bash checks.sh` im Hauptordner, nach dem Merge von PR #113.
- **Ursache:** Der Merge brachte das Paket in `package.json`, in `node_modules` fehlte es noch.
- **Lösung:** `npm ci`. Nach jedem Merge mit geänderter `package-lock.json` nötig.
- **Prüfen:** `bash checks.sh` ist grün.

## Aus dem Chat

-

## Offene Fragen

-

## Nächste Schritte

1. Teil 2 des Online-Modus planen: Notizen in der Auflösung.
2. Tool-Notiz für Transformers.js und Whisper anlegen, README um den Buzzer-Modus ergänzen.
