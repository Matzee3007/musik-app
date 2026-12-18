---
titel: Nächste Session
status: aktiv
erstellt: 2026-12-18
tags: [session, übergabe]
---

# Nächste Session

Stand vom 2026-12-18. Gehört zu [[projects/musik-app/docs/Projektvision|Projektvision]], letztes Journal:
[[Lernjournal Phase 4 - Buzzer-Modus]].

## Stand bei Sessionende

- **Branch:** `feature/buzzer-mode`
- **Offene PRs dieser Session:** #113, wartet auf den Gerätetest und den formellen Code-Review.
- **Weitere offene PRs:** #107, #109, #110, #111 und #112 (nicht bearbeitet in dieser Session).
- **Nicht committet:** Im sauberen `feature/buzzer-mode`-Worktree nichts. Im separaten Projektordner auf `main` (`musik-app/`, drei Commits hinter `origin/main`) liegen `docs/Agents.md`, `.codex/`, `.playwright-mcp/`, `e2e/codex-parity-healer-smoke.spec.ts`, `e2e/codex-parity-smoke.spec.ts` und `specs/codex-parity-agent-smoke.md`; diese Dateien stammen nicht aus dieser Session und wurden nicht angefasst.

## Vor dem Start

1. Im Buzzer-Branch weiterarbeiten:

   ```bash
   cd ~/claude-ecosystem/projects/musik-app-buzzer-mode
   git status --short --branch
   ```

   Der erste Befehl öffnet den Feature-Worktree; der zweite bestätigt Branch und sauberen Stand.

## Wartet auf dich

- [ ] Echten Spotify-Musikton im Online-Buzzer testen (blockiert: PR #113).
  - Chrome-DJ-Fenster: „Ton teilen“ anklicken und Spotify-Tab oder -Fenster auswählen. Zweiter PC: demselben Raum
    beitreten und prüfen, ob der Song hörbar ist.
  - Buzzer-Modus starten. Am Spieler-PC buzzern, eine falsche Antwort ins Mikrofon sprechen und „Antwort beenden“
    drücken. Prüfen: KI bewertet sie, Lösung bleibt verborgen, Song läuft weiter und andere können buzzern. Danach eine
    richtige Antwort prüfen: Lösung wird aufgedeckt und nur dieser Spieler erhält den Punkt.
  - Erwartet: Freigabe und Antwortaufnahme funktionieren ohne `MediaRecorder.start()`-Fehler.

## KI-Radar

- [ ] 2026-12-06 chrome-devtools-mcp einrichten: Konsole, Netzwerk, Performance-Traces und Barrierefreiheit in der
  Web-App ansehen; nur hier in `.mcp.json` mit fester Version statt `@latest` und `--isolated --no-usage-statistics
  --no-performance-crux` (Nutzungsdaten gehen sonst an Google). Vorher in dessen `docs/configuration.md` prüfen, ob
  `--isolated` ohne Anmeldungen läuft, und gegen Claude in Chrome und Playwright abgrenzen:
  https://github.com/ChromeDevTools/chrome-devtools-mcp

## Womit es weitergeht

**Phase 4 – Eigene Ideen** läuft weiter; der Buzzer-Modus-Plan bleibt aktiv. Zuerst den obigen Gerätetest abschließen,
dann `/code-review low 113` ausführen und Funde mit dem Entwickler besprechen. PR #113 erst nach erfolgreichem Test,
Review und grünen Checks mergen.

Danach die weiteren offenen Phase-4-Punkte aus den bestehenden Journaleinträgen wieder aufnehmen, insbesondere die
ungefragten Entscheidungen und offenen Fragen in [[Lernjournal Phase 4 - Schnelleres Vorbereiten]] sowie die Review-
Funde in [[Lernjournal Phase 4 - Raum offen und Dependabot]]. In der bisherigen Übergabe außerdem noch offen:
Teil 2 des Online-Modus (Notizen in der Auflösung), `.github/dependabot.yml` (`npm-klein`-Ausschlüsse und Cooldown),
Realtime-Wiederverbindung, Spotify-`Retry-After` und die dort aufgeführten Restpunkte.

**Aus dem Ecosystem (2026-12-18): Dependabot-Hinweise prüfen**, vor den anderen Punkten, weil die App öffentlich
erreichbar ist: im Reiter „Security“ auf GitHub mit der höchsten Stufe beginnen.

### Aus dem Ecosystem (2026-12-18): Codex-Adapter in Git bringen

Ziel: Das Projekt lässt sich in Claude Code und Codex gleich bearbeiten. Die Codex-Dateien liegen bisher nur lokal und
fehlen deshalb in jedem neuen Worktree und Klon. Der PR dafür ist fertig gebaut, aber offen. Gern als erste Aufgabe.

- [ ] PR #110 prüfen (`/code-review`, Hooks sind ein Risikobereich: `medium`) und mergen. Vorher zwei Lücken gegenüber der
  Paritätsprüfung klären: Die Agent-Dateien heißen dort `playwright_test_….toml`, das Inventar `codex/paritaet.json` im
  Ecosystem erwartet `playwright-test-….toml`. In `.codex/config.toml` fehlen die vier Abschaltungen für Claude-Mods
  (`blast-radius`, `replay-theater`, `session-wrapped`, `swarm`).
- [ ] Vor dem `git pull` die lokalen, nicht versionierten Codex-Dateien (`.codex/`, dazu die Smoke-Dateien aus PR #110 in `e2e/` und `specs/`) in einen Sicherungsordner außerhalb des Repos
  verschieben. Git bricht sonst ab, weil es sie nicht überschreibt. Inhalte vorher mit dem PR vergleichen, sie weichen ab.
- [ ] Danach im Worktree `musik-app-buzzer-mode` (PR #113) `.codex/` ebenso sichern und verschieben, dann `main`
  hineinmergen. Die Dateien dort stammen vom automatischen Import der ChatGPT-App (seit 2026-12-18 abgeschaltet), haben
  ungültige Agent-Namen und machen `checks.sh` im Ecosystem lokal rot.
- [ ] Prüfen: `python3 ~/claude-ecosystem/scripts/pruefe_paritaet.py --wurzel ~/claude-ecosystem` meldet für dieses Projekt
  nichts mehr, auch kein `NICHT IN GIT`.

## Passende Skills

- `fehler-diagnose`: falls Tonfreigabe, Aufnahme oder Übertragung beim Gerätetest scheitert.
- `tdd`: falls sich beim Retest ein Fehler zeigt.
