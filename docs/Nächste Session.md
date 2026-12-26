---
titel: Nächste Session
status: aktiv
erstellt: 2026-12-26
tags: [session, übergabe]
---

# Nächste Session

Stand vom 2026-12-26. Gehört zu [[projects/musik-app/docs/Projektvision|Projektvision]], letztes Journal:
[[Lernjournal Phase 4 - Themenliste mit lokalem Agenten]].

## Stand bei Sessionende

- **Branch:** `main` (nach dem Merge von PR #138, Entscheidungen zur Themenliste)
- **Offene PRs:** keine
- **Nicht committet:** nichts. Der Songkatalog `daten/songkatalog.json` liegt nur auf diesem Mac (per `.gitignore`
  ausgeschlossen, neu laden mit `npm run songkatalog`)

## Vor dem Start

1. Claude Code im Projektordner starten:

   ```bash
   cd ~/claude-ecosystem/projects/musik-app
   git pull
   claude
   ```

   `git pull` holt den Stand von GitHub, `claude` startet die Session.

2. Nur für die Themenliste: die Ollama-App öffnen. Ohne sie meldet der Agent `Ollama läuft nicht.`

## Womit es weitergeht

**Phase 4 – Eigene Ideen** läuft weiter. Die **Themenliste** funktioniert im Terminal (Plan A
[[2026-12-25-themenliste-katalog-und-agent]] abgeschlossen, PR #136, [[0017-themenliste-mit-lokalem-agenten|ADR 0017]]).

**Zuerst zwei Entscheidungen des Entwicklers vom 2026-12-26 umsetzen**, der Code macht es noch anders
(`lib/themenliste/agent.ts`):

- **Genre beim Nachbessern:** Findet der Agent zu wenig, darf er das Genre nur weglassen, wenn das Thema kein Genre
  verlangt. Bei „Deutschpop“ oder „Rock“ bleibt es. Reicht es dann nicht für 30 Songs, meldet er „zu wenige“, und der DJ
  entscheidet. Danach die fünf Abnahmethemen neu messen.
- **Klassiker** sind viel gespielte Songs, die oft in Playlists vorkommen, vor allem in solchen, die „Klassiker“ heißen.
  Bisher heißt es: 1950 bis 2000, die mit den meisten Wikipedia-Sprachen zuerst. Der Katalog kennt keine Abspielzahlen.
  Erst eine Quelle dafür suchen und ihre Bedingungen lesen, dann entscheiden. Idee, ungeprüft: offene Hördaten von
  ListenBrainz. Die KI darf keine Spotify-Daten sehen (ADR 0017).

Danach **Plan B**: die Liste als private Spotify-Playlist anlegen und „Themenliste erstellen“ in der App.

1. Mock für „Themenliste erstellen“ in der Playlist-Auswahl (`mock-bauer`), Freigabe abwarten.
2. Riskantestes zuerst messen: Wie viele Songs einer Themenliste findet Spotify? Der erste Interpret im Katalog kann eine
   Coverversion sein („Land of Confusion“: Disturbed vor Genesis).
3. Plan mit `plan-schreiben`. Schon bekannt: neues Recht `playlist-modify-private`, höchstens 100 Songs je Anfrage, der
   Eintrag erscheint nur auf dem Mac mit erreichbarem Ollama, die App zeigt vor dem Spiel keine Titel
   ([[0007-keine-songliste-vor-dem-spiel|ADR 0007]]).

**Ältere anstehende Entscheidungen** aus [[Lernjournal Phase 4 - Moduswahl und Aktionsspalte]], von Claude ungefragt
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

## Passende Skills

- `plan-schreiben`: Plan B in kleine, prüfbare Aufgaben schneiden
- `tdd`: Plan B umsetzen
- `grill-with-docs`: falls beim Mock offene Fragen zur Oberfläche auftauchen
