---
titel: Nächste Session
status: aktiv
erstellt: 2026-11-30
tags: [session, übergabe]
---

# Nächste Session

Stand vom 2026-11-30. Gehört zu [[projects/musik-app/docs/Projektvision|Projektvision]], letztes Journal:
[[Lernjournal Phase 4 - Schnelleres Vorbereiten]].

## Stand bei Sessionende

- **Branch:** `main` (nach dem Merge von PR #103)
- **Offene PRs:** #101 und #102 von Dependabot (am 2026-11-30 geöffnet, nicht aus dieser Session, siehe „Vor dem
  Start“ Schritt 3)
- **Nicht committet:** `.codex/` (nicht von Claude, stammt vermutlich vom Codex-Import am 2026-11-05). `.env.local` mit
  Spotify-Client-ID und Supabase-Werten liegt nur lokal und ist von Git ignoriert.
- **Production:** `https://musik-bingo.vercel.app` mit schnellerem Vorbereiten (PR #100, bis zu 25 Songs je
  MusicBrainz-Anfrage). Der Entwickler hat dort eine Playlist vorbereitet: „das hat geklappt“.

## Vor dem Start

1. Claude Code im Projektordner starten:

   ```bash
   cd ~/claude-ecosystem/projects/musik-app
   claude
   ```

2. `main` aktualisieren:

   ```bash
   git switch main
   git pull
   ```

   `git switch main` wechselt auf den Hauptzweig, `git pull` holt den Stand von GitHub.

3. Dependabot-PRs #101 und #102 prüfen (`gh pr list --author 'app/dependabot'`), Ablauf in
   [[projects/musik-app/docs/tools/Dependabot - Einrichtung|Dependabot - Einrichtung]].

## KI-Radar

- [ ] 2026-12-06 chrome-devtools-mcp einrichten: Claude sieht in der laufenden Web-App Konsole, Netzwerk, Performance-Traces und Barrierefreiheit; nur hier in `.mcp.json` mit fester Version statt `@latest` und `--isolated --no-usage-statistics --no-performance-crux` (Nutzungsdaten gehen sonst an Google), vorher im Repo von chrome-devtools-mcp `docs/configuration.md` lesen, ob `--isolated` wirklich ohne deine Anmeldungen läuft, und gegen Claude in Chrome und Playwright abgrenzen (https://github.com/ChromeDevTools/chrome-devtools-mcp)

## Womit es weitergeht

**Phase 4 – Eigene Ideen** läuft weiter. Claude fragt zuerst, was als Nächstes ansteht.

0. Nebenbei: „Andere Playlist“ beim nächsten Spiel mit Spotify einmal benutzen.
1. **Anstehende Entscheidungen**, bitte bestätigen oder umdrehen:
   - Aus [[Lernjournal Phase 4 - Schnelleres Vorbereiten]], von Claude ungefragt getroffen: Gruppengröße 25 ISRCs je
     MusicBrainz-Anfrage; die Stichprobe für den Vergleich (89 ISRCs aus der MusicBrainz-Suche statt aus einer
     eigenen Playlist).
   - Aus der vorletzten Übergabe: Dependabot-PRs einzeln mergen, bei `CONFLICTING` `@dependabot rebase`;
     `minimatch` (Dependabot-Hinweis Nr. 1, nur Entwicklungs-Abhängigkeit) liegen lassen.
2. **Offene Frage aus dem Vorbereiten:** Die Erscheinungsjahre liegen nur im `localStorage` des Browsers. Fängt das
   Vorbereiten auf einem anderen Rechner oder Browser wieder bei null an, und stört das? Falls ja: eigenes Thema
   (Jahre in Supabase, die Projektvision sieht Postgres für Songs und Jahre in Phase 4 vor).
3. **Spieleabend auswerten:** Der Online-Spieleabend war am 2026-11-19 vorbereitet, sein Ergebnis noch nicht
   berichtet. Claude fragt danach: Bekam jeder Ton (sonst Netz notieren, evtl. TURN, siehe [[WebRTC]])? Riss bei
   jemandem der Ton immer wieder ab (Hinweis aus [[0010-offener-raum-ton-nur-an-sichtbare|ADR 0010]])? Passten Tisch
   und Karte auf die Bildschirme? Fehler zuerst mit `fehler-diagnose` eingrenzen. Steht der Abend noch aus: vorher
   Supabase prüfen ([[projects/musik-app/docs/tools/Supabase|Supabase]], „Pausiert das kostenlose Projekt?“) und
   einen kurzen Probelauf mit zwei Geräten machen.
4. **Teil 2 des Online-Modus mit `plan-schreiben` planen:** Notizen in der Auflösung. Jeder schickt seine Notizfläche
   mit, die Auflösung zeigt alle Antworten, der DJ sieht vorher, wer schon etwas notiert hat. Vorher
   `docs/Tools für später.md` auf vorgemerkte Werkzeuge für Phase 4 prüfen.
5. **Offene Review-Funde**, je klein:
   - PR #88: Nr. 4 Scheitert der erste Abgleich des DJ-Kanals, bleibt die Liste der Sichtbaren leer bis zur nächsten
     Presence-Änderung; Nr. 5 wartende `hallo` werden nie aufgeräumt.
   - PR #85: Nr. 7 (Rahmen von Bühne und „Raum offen“ kopiert statt geteilt). PR #74: Nr. 5, 8, 9.
   - PR #65: Nr. 3, 5, 8, 9. PR #66: Nr. 9. Details in [[Lernjournal Phase 4 - Raum offen und Dependabot]] und
     früheren Journalen.
6. **`.github/dependabot.yml` nachziehen** (ein PR mit `/code-review`): `npm-klein` mit `exclude-patterns` für `next`
   und `react`, `cooldown` mit `default-days: 7`.
7. **Aus [[Engineering for Vibe Coders - Auswertung]], ungeprüft:** Lädt ein Client nach einer Unterbrechung von
   Supabase Realtime den ganzen Stand neu (Artikel 84, 132)? Wird bei HTTP 429 von Spotify `Retry-After` beachtet
   (Artikel 38)?
8. **Restpunkte**, wenn Zeit ist: `app/ui/vorbereiten-ansicht.tsx` (`tokenHolen`) ohne Netz, Karte im Querformat oder
   auf dem Tablet, `e2e/raum.spec.ts` beobachten, Funde aus PR #24 und PR #20, `noUncheckedIndexedAccess`.

**Aus dem Ecosystem (2026-11-17): MIT-Lizenz.** Das Repo ist seit 2026-11-16 öffentlich (siehe [[docs/GitHub-Profil|GitHub-Profil]]).
Eine `LICENSE` mit MIT-Lizenz im Wurzelordner anlegen, als Rechteinhaber `Matzee3007` (kein Klarname, Entscheidung im
GitHub-Profil), dazu in der README einen kurzen Abschnitt „Lizenz“. Eigener kleiner PR.

**Aus dem Ecosystem (2026-12-01): KI-Idee „Themenrunde“** (aus einer Stellenanzeige als Lernkarte, Begriffe im
[KI-Kompass](https://claude.ai/artifact/3bW7k5dqcdV2GaVUJp6izD)). Der DJ nennt ein Thema („Deutschpop der 90er“), ein Agent sucht mit Werkzeugen
(Spotify-Suche, MusicBrainz, Wikidata per SPARQL) passende Songs, prüft sie (Jahr vorhanden, abspielbar) und legt die
Liste zur Freigabe vor. Lernziele: Agent mit Tools, Planung, Zustand, Fehlerbehandlung (Ratenlimits von Spotify, siehe
Punkt 7), Human-in-the-Loop, Ontologie (die von Wikidata), SPARQL, Text-to-Query. Im ADR die einfachere Alternative
prüfen: feste SPARQL-Vorlagen und ein Workflow statt eines Agenten. Nur eine Idee für Phase 4: erst fragen, dann `/grill-with-docs`.

### Aus dem Ecosystem (2026-12-02): Stack-Pakete und `checks.sh`

Eigener kleiner PR, gern vor dem nächsten Schritt der Phase ([[0032-stack-pakete-als-lokaler-marktplatz|ADR 0032]], Plan [[docs/plaene/2026-12-02-stack-pakete|Stack-Pakete]]).

- [x] In `.claude/settings.json` die Pakete einschalten (Block `enabledPlugins` anlegen oder ergänzen):

  ```json
  "enabledPlugins": {
    "web-ts@ecosystem-stacks": true
  }
  ```
- [x] Alte Kopie löschen: `.claude/hooks/prettier-nach-aenderung.sh` und ihr Eintrag unter `hooks` in `.claude/settings.json`, sonst läuft der Hook doppelt. Das Paket `supabase` braucht musik-app nicht (kein SQL im Repo).
- [x] `checks.sh` nachrüsten (Regel „Erst das Skript, dann die KI“): `~/claude-ecosystem/vorlagen/projekt/checks.sh` kopieren, den Platzhalter durch `npm run check` ersetzen, `bash checks.sh` muss mit `checks.sh: alles grün` enden. In `CLAUDE.md` unter „Befehle“ nennen; läuft in der CI ein eigener Prüfbefehl, dort ebenfalls `bash checks.sh` nehmen.
- [ ] Prüfen: neue Session im Projekt starten, eine `.ts`-Datei ändern lassen, die Statusmeldung „Prettier und ESLint prüfen die Datei …“ erscheint einmal.

**Aus dem Ecosystem (2026-12-18): Dependabot-Hinweise prüfen**, vor den anderen Punkten, weil die App öffentlich
erreichbar ist: im Reiter „Security“ auf GitHub mit der höchsten Stufe beginnen.
Erledigt am 2026-12-18 mit PR #116, siehe [[projects/musik-app/docs/tools/Dependabot - Einrichtung|Dependabot - Einrichtung]].

### Aus dem Ecosystem (2026-12-18): Codex-Adapter in Git bringen

Ziel: Das Projekt lässt sich in Claude Code und Codex gleich bearbeiten. Die Codex-Dateien liegen bisher nur lokal und
fehlen deshalb in jedem neuen Worktree und Klon. Der PR dafür ist fertig gebaut, aber offen. Gern als erste Aufgabe.

- [x] PR #110 prüfen (`/code-review`, Hooks sind ein Risikobereich: `medium`) und mergen. Vorher zwei Lücken gegenüber der
  Paritätsprüfung klären: Die Agent-Dateien heißen dort `playwright_test_….toml`, das Inventar `codex/paritaet.json` im
  Ecosystem erwartet `playwright-test-….toml`. In `.codex/config.toml` fehlen die vier Abschaltungen für Claude-Mods
  (`blast-radius`, `replay-theater`, `session-wrapped`, `swarm`).
- [x] Vor dem `git pull` die lokalen, nicht versionierten Codex-Dateien (`.codex/`, dazu die Smoke-Dateien aus PR #110 in `e2e/` und `specs/`) in einen Sicherungsordner außerhalb des Repos
  verschieben. Git bricht sonst ab, weil es sie nicht überschreibt. Inhalte vorher mit dem PR vergleichen, sie weichen ab.
- [x] Danach im Worktree `musik-app-buzzer-mode` (PR #113) `.codex/` ebenso sichern und verschieben, dann `main`
  hineinmergen. Die Dateien dort stammen vom automatischen Import der ChatGPT-App (seit 2026-12-18 abgeschaltet), haben
  ungültige Agent-Namen und machen `checks.sh` im Ecosystem lokal rot.
- [x] Prüfen: `python3 ~/claude-ecosystem/scripts/pruefe_paritaet.py --wurzel ~/claude-ecosystem` meldet für dieses Projekt
  nichts mehr, auch kein `NICHT IN GIT`.

## Passende Skills

- `fehler-diagnose`: wenn am Spieleabend etwas nicht klang oder nicht passte
- `plan-schreiben`: Teil 2 des Online-Modus planen
- `tdd`: beim Abarbeiten der Review-Funde
