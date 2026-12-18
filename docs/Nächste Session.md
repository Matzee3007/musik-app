---
titel: Nächste Session
status: aktiv
erstellt: 2026-12-18
tags: [session, übergabe]
---

# Nächste Session

Stand vom 2026-12-18. Gehört zu [[projects/musik-app/docs/Projektvision|Projektvision]], letztes Journal:
[[Lernjournal Phase 4 - Sicherheitswarnungen und Stack-Paket]].

## Stand bei Sessionende

- **Branch:** `main` (nach dem Merge von PR #118)
- **Offene PRs:** #113 Buzzer-Modus (siehe „Wartet auf dich“), #111 von Dependabot (siehe „Womit es weitergeht“)
- **Nicht committet:** nichts
- **Buzzer-Modus:** liegt im Worktree `~/claude-ecosystem/projects/musik-app-buzzer-mode`, Branch `feature/buzzer-mode`

## Vor dem Start

1. Claude Code im Projektordner neu starten, erst eine neue Session lädt das Paket `web-ts`:

   ```bash
   cd ~/claude-ecosystem/projects/musik-app
   git pull
   claude
   ```

   `git pull` holt den Stand von GitHub, `claude` startet die Session.

## Wartet auf dich

- [ ] Echten Spotify-Musikton im Online-Buzzer testen (blockiert: PR #113). Claude führt durch den Test.
  - Ort: Chrome-Fenster des DJs und ein zweiter PC, App aus dem Worktree `musik-app-buzzer-mode`.
  - „Ton teilen“ anklicken, Spotify-Tab oder -Fenster wählen. Am zweiten PC demselben Raum beitreten.
  - Buzzer-Modus starten, buzzern, eine falsche Antwort ins Mikrofon sprechen, „Antwort beenden“. Danach eine richtige.
  - Erwartet: Der Song ist am zweiten PC hörbar. Nach der falschen Antwort bleibt die Lösung verborgen, der Song läuft
    weiter, andere können buzzern. Nach der richtigen wird sie aufgedeckt, und nur dieser Spieler bekommt den Punkt. Kein
    `MediaRecorder.start()`-Fehler.

## KI-Radar

- [ ] 2026-12-06 chrome-devtools-mcp einrichten: Claude sieht in der laufenden Web-App Konsole, Netzwerk, Performance-Traces und Barrierefreiheit; nur hier in `.mcp.json` mit fester Version statt `@latest` und `--isolated --no-usage-statistics --no-performance-crux` (Nutzungsdaten gehen sonst an Google), vorher im Repo von chrome-devtools-mcp `docs/configuration.md` lesen, ob `--isolated` wirklich ohne deine Anmeldungen läuft, und gegen Claude in Chrome und Playwright abgrenzen (https://github.com/ChromeDevTools/chrome-devtools-mcp)

## Womit es weitergeht

**Phase 4 – Eigene Ideen** läuft weiter. Reihenfolge der nächsten Session, vom Entwickler am 2026-12-18 so gewünscht:

- [ ] **Hook testen:** Claude ändert eine `.ts`-Datei mit Edit. Die Meldung „Prettier und ESLint prüfen die Datei …“
  erscheint genau einmal, danach die Änderung zurücknehmen.
- [ ] **Buzzer-Modus abschließen:** Gerätetest (siehe „Wartet auf dich“), dann `/code-review low 113`, Funde
  besprechen, bei grünen Checks mergen und den Worktree entfernen. Plan: `docs/plaene/2026-12-17-buzzer-modus.md` im Branch.
- [ ] **PR #111 prüfen** (12 kleine Paket-Updates), Ablauf in
  [[projects/musik-app/docs/tools/Dependabot - Einrichtung|Dependabot - Einrichtung]]. Steht er auf `CONFLICTING`:
  `@dependabot rebase`.

Danach die weiteren Punkte:

0. Nebenbei: „Andere Playlist“ beim nächsten Spiel mit Spotify einmal benutzen.
1. **Anstehende Entscheidungen**, bitte bestätigen oder umdrehen:
   - Aus [[Lernjournal Phase 4 - Schnelleres Vorbereiten]], von Claude ungefragt getroffen: Gruppengröße 25 ISRCs je
     MusicBrainz-Anfrage; die Stichprobe für den Vergleich (89 ISRCs aus der MusicBrainz-Suche statt aus einer
     eigenen Playlist).
   - Aus [[Lernjournal Phase 4 - Sicherheitswarnungen und Stack-Paket]], von Claude ungefragt getroffen: `checks.sh`
     enthält auch den Build; Codex fragt bei Browser-Aktionen wieder nach.
   - Dependabot-PRs einzeln mergen, bei `CONFLICTING` `@dependabot rebase`. Ausnahme seit 2026-12-18:
     Sicherheitslücken gesammelt mit `npm audit fix`.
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
   `portraet/data.json` nennt noch den gelöschten Hook. Nach dem Merge von PR #110 evtl. überflüssig, erst fragen: die
   Worktrees `parity-musik-app` und `review-musik-pr110` unter `~/orca/workspaces/musik-app/` und die Sicherung
   `~/claude-ecosystem-sicherung/2026-12-18-musik-app-codex/`.

**Aus dem Ecosystem (2026-11-17): MIT-Lizenz.** Das Repo ist seit 2026-11-16 öffentlich (siehe [[docs/GitHub-Profil|GitHub-Profil]]).
Eine `LICENSE` mit MIT-Lizenz im Wurzelordner anlegen, als Rechteinhaber `Matzee3007` (kein Klarname, Entscheidung im
GitHub-Profil), dazu in der README einen kurzen Abschnitt „Lizenz“. Eigener kleiner PR.

**Aus dem Ecosystem (2026-12-01): KI-Idee „Themenrunde“** (aus einer Stellenanzeige als Lernkarte, Begriffe im
[KI-Kompass](https://claude.ai/artifact/3bW7k5dqcdV2GaVUJp6izD)). Der DJ nennt ein Thema („Deutschpop der 90er“), ein Agent sucht mit Werkzeugen
(Spotify-Suche, MusicBrainz, Wikidata per SPARQL) passende Songs, prüft sie (Jahr vorhanden, abspielbar) und legt die
Liste zur Freigabe vor. Lernziele: Agent mit Tools, Planung, Zustand, Fehlerbehandlung (Ratenlimits von Spotify, siehe
Punkt 7), Human-in-the-Loop, Ontologie (die von Wikidata), SPARQL, Text-to-Query. Im ADR die einfachere Alternative
prüfen: feste SPARQL-Vorlagen und ein Workflow statt eines Agenten. Nur eine Idee für Phase 4: erst fragen, dann `/grill-with-docs`.

## Passende Skills

- `fehler-diagnose`: wenn beim Gerätetest Ton, Mikrofon oder Bewertung nicht gehen
- `code-review`: PR #113 nach dem Gerätetest
- `plan-schreiben`: danach Teil 2 des Online-Modus planen
