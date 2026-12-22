---
titel: Nächste Session
status: aktiv
erstellt: 2026-12-23
tags: [session, übergabe]
---

# Nächste Session

Stand vom 2026-12-23. Gehört zu [[projects/musik-app/docs/Projektvision|Projektvision]], letztes Journal:
[[Lernjournal Phase 4 - Moduswahl und Aktionsspalte]].

## Stand bei Sessionende

- **Branch:** `main` (nach dem Merge von PR #127, Journal und Übergabe)
- **Offene PRs:** #124 Next.js-Update und #125 Playwright-Update (Dependabot, noch nicht geprüft)
- **Nicht committet:** nichts

## Vor dem Start

1. Claude Code im Projektordner starten:

   ```bash
   cd ~/claude-ecosystem/projects/musik-app
   git pull
   claude
   ```

   `git pull` holt den Stand von GitHub, `claude` startet die Session.

## Wartet auf dich

- [ ] Die neue Aktionsspalte einmal selbst ansehen (blockiert: nichts)
  - Ort im Browser: `https://musik-bingo.vercel.app`, mit Spotify anmelden, Modus, Ort, Lobby, eine Runde spielen
  - Erwartet: Jeder Screen hat links „Was jetzt?“ mit genau einem weißen Knopf. Was nicht gefällt, als Punkt mitbringen.

## KI-Radar

- [ ] 2026-12-06 chrome-devtools-mcp einrichten: Claude sieht in der laufenden Web-App Konsole, Netzwerk, Performance-Traces und Barrierefreiheit; nur hier in `.mcp.json` mit fester Version statt `@latest` und `--isolated --no-usage-statistics --no-performance-crux` (Nutzungsdaten gehen sonst an Google), vorher im Repo von chrome-devtools-mcp `docs/configuration.md` lesen, ob `--isolated` wirklich ohne deine Anmeldungen läuft, und gegen Claude in Chrome und Playwright abgrenzen (https://github.com/ChromeDevTools/chrome-devtools-mcp)

## Womit es weitergeht

**Phase 4 – Eigene Ideen** läuft weiter. Das Redesign „Aktionsspalte“ ist fertig (PR #126, [[0015-gestaltung-aktionsspalte|ADR 0015]]).

- [ ] **Dependabot-PRs #124 und #125** einzeln prüfen (`bash checks.sh`, Browser-Tests) und mergen. #124 hebt Next.js
  an: vorher den Hinweis in `AGENTS.md` zu Upgrades beachten.
- [ ] **Teil 2 des Online-Modus mit `plan-schreiben` planen:** Notizen in der Auflösung. Jeder schickt seine Notizfläche
  mit, die Auflösung zeigt alle Antworten, der DJ sieht vorher, wer schon etwas notiert hat. Vorher
  `docs/Tools für später.md` auf vorgemerkte Werkzeuge für Phase 4 prüfen.
- [ ] **Buzzer-Doku nachziehen** (klein): Tool-Notiz für Transformers.js und Whisper in `docs/tools/`, Buzzer-Modus in
  der README, Plan `docs/plaene/2026-12-17-buzzer-modus.md` mit `plan-pruefer` prüfen und abschließen.

**Neue anstehende Entscheidungen** aus [[Lernjournal Phase 4 - Moduswahl und Aktionsspalte]], von Claude ungefragt
getroffen, bitte bestätigen oder umdrehen: Knöpfe des Tischs per Portal in die Spalte; Raum-Schublade kompakt (Code
neben QR, Spieler als Kärtchen); Kopfzeile zeigt Raum, Modus und Ort statt „Runde 7“; `Knopf` nie mehr gefüllt; Seiten
rahmen mit `div` statt `main`. Neu beobachten: Der Spieleabend in WebKit hing gelegentlich mit „html intercepts pointer
events“.

Danach die weiteren Punkte:

0. Nebenbei: „Andere Playlist“ beim nächsten Spiel mit Spotify einmal benutzen.
1. **Anstehende Entscheidungen**, bitte bestätigen oder umdrehen:
   - Aus [[Lernjournal Phase 4 - Schnelleres Vorbereiten]], von Claude ungefragt getroffen: Gruppengröße 25 ISRCs je
     MusicBrainz-Anfrage; die Stichprobe für den Vergleich (89 ISRCs aus der MusicBrainz-Suche statt aus einer
     eigenen Playlist).
   - Aus [[Lernjournal Phase 4 - Sicherheitswarnungen und Stack-Paket]], von Claude ungefragt getroffen: `checks.sh`
     enthält auch den Build; Codex fragt bei Browser-Aktionen wieder nach; Dependabot-Branches hinter `main` vor den
     Prüfungen mit `main` zusammenführen; PR #111 ohne `/code-review` gemergt.
   - Aus [[Lernjournal Phase 4 - Buzzer-Modus live]], von Claude ungefragt getroffen: Antworten ohne eindeutige
     Jahreszahl entscheidet die Gruppe, auch „keine Ahnung“; „Das ist Queen“ ist richtig, „Queen oder Abba“ strittig;
     wer während einer Antwort beitritt, hört diese nicht.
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
4. **Offene Review-Funde**, je klein:
   - PR #88: Nr. 4 Scheitert der erste Abgleich des DJ-Kanals, bleibt die Liste der Sichtbaren leer bis zur nächsten
     Presence-Änderung; Nr. 5 wartende `hallo` werden nie aufgeräumt.
   - PR #85: Nr. 7 (Rahmen von Bühne und „Raum offen“ kopiert statt geteilt). PR #74: Nr. 5, 8, 9.
   - PR #65: Nr. 3, 5, 8, 9. PR #66: Nr. 9. Details in [[Lernjournal Phase 4 - Raum offen und Dependabot]] und
     früheren Journalen.
5. **`.github/dependabot.yml` nachziehen** (ein PR mit `/code-review`): `npm-klein` mit `exclude-patterns` für `next`
   und `react`, `cooldown` mit `default-days: 7`.
6. **Aus [[Engineering for Vibe Coders - Auswertung]], ungeprüft:** Lädt ein Client nach einer Unterbrechung von
   Supabase Realtime den ganzen Stand neu (Artikel 84, 132)? Wird bei HTTP 429 von Spotify `Retry-After` beachtet
   (Artikel 38)?
7. **Restpunkte**, wenn Zeit ist: `app/ui/vorbereiten-ansicht.tsx` (`tokenHolen`) ohne Netz, Karte im Querformat oder
   auf dem Tablet, `e2e/raum.spec.ts` beobachten, Funde aus PR #24 und PR #20, `noUncheckedIndexedAccess`.
   `portraet/data.json` nennt noch den gelöschten Hook. Nach dem Merge von PR #110 evtl. überflüssig, erst fragen: die
   Worktrees `parity-musik-app` und `review-musik-pr110` unter `~/orca/workspaces/musik-app/` und die Sicherung
   `~/claude-ecosystem-sicherung/2026-12-18-musik-app-codex/`. Alte, schon gemergte Branches lokal und auf GitHub
   aufräumen.

**Aus dem Ecosystem (2026-12-01): KI-Idee „Themenrunde“** (aus einer Stellenanzeige als Lernkarte, Begriffe im
[KI-Kompass](https://claude.ai/artifact/3bW7k5dqcdV2GaVUJp6izD)). Der DJ nennt ein Thema („Deutschpop der 90er“), ein Agent sucht mit Werkzeugen
(Spotify-Suche, MusicBrainz, Wikidata per SPARQL) passende Songs, prüft sie (Jahr vorhanden, abspielbar) und legt die
Liste zur Freigabe vor. Lernziele: Agent mit Tools, Planung, Zustand, Fehlerbehandlung (Ratenlimits von Spotify, siehe
Punkt 6), Human-in-the-Loop, Ontologie (die von Wikidata), SPARQL, Text-to-Query. Im ADR die einfachere Alternative
prüfen: feste SPARQL-Vorlagen und ein Workflow statt eines Agenten. Nur eine Idee für Phase 4: erst fragen, dann `/grill-with-docs`.

## Passende Skills

- `plan-schreiben`: Teil 2 des Online-Modus planen
- `tdd`: beim Bauen der Notizen in der Auflösung
- `fehler-diagnose`: falls der WebKit-Hänger wieder auftritt
