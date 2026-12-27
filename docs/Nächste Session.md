---
titel: Nächste Session
status: aktiv
erstellt: 2026-12-27
tags: [session, übergabe]
---

# Nächste Session

Stand vom 2026-12-27. Gehört zu [[projects/musik-app/docs/Projektvision|Projektvision]], letztes Journal:
[[Lernjournal Phase 4 - Redesign Spielshow]].

## Stand bei Sessionende

- **Branch:** `main` (nach dem Merge von PR #145, Mocks, Journal und Übergabe)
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

2. Nur für die Themenliste: die Ollama-App öffnen, erst dann die App laden. Ohne Ollama fehlt der Eintrag „Themenliste
   erstellen“.

## Wartet auf dich

- [ ] Testplaylist löschen (blockiert: nichts)
  - Ort: Spotify, Playlist „Musik-Bingo Test“
  - Erwartet: Sie fehlt danach in der Playlist-Auswahl der App.
- [ ] Unbenutzten Schlüssel entfernen (blockiert: nichts)
  - Ort: `.env.local` im Projektordner, die Zeile mit `LISTENBRAINZ_TOKEN`. Claude darf die Datei nicht öffnen.
  - Erwartet: Die App läuft unverändert, kein Code nutzt ListenBrainz.

## Womit es weitergeht

**Phase 4 – Eigene Ideen** läuft weiter, Hauptthema ist das **Redesign**. An der App selbst ist noch nichts geändert.
Letzter Mock: `docs/plaene/2026-12-26-redesign-spielshow/mock-studio8.html`, auch privat unter
<https://claude.ai/artifact/N9WPbS22pbGUPtqutNScwD>. Was schon entschieden ist, steht in
[[Lernjournal Phase 4 - Redesign Spielshow]] unter „Entscheidungen“.

1. **Zuerst entscheiden:**
   - Rad 1 (Kacheln, Empfehlung) oder Rad 2 (Ring)? „3 Matt bisher“ dient nur zum Vergleich.
   - Passt der Rest des Mocks: Startseite, Raum, Tisch, Online, Handy?
   - Von Claude ungefragt getroffen, bitte bestätigen oder umdrehen: Das Rad kommt als fertige Bildebenen in die App
     (Vorlagen und Skripte in `rad3d/`); im Buzzer-Modus zeigt die Auflösung online statt der Notizen, wer richtig lag.
2. **Danach ein ADR**, das [[0015-gestaltung-aktionsspalte|ADR 0015]] ersetzt sowie
   [[0012-spielmodus-vor-der-playlist|ADR 0012]] und [[0013-raum-erst-nach-modus-und-ort|ADR 0013]] ändert: Modus und Ort
   stehen auf der Startseite, die App muss sich die Wahl über die Spotify-Anmeldung merken.
3. **Dann der Umsetzungsplan** mit `plan-schreiben`, erst nach Freigabe bauen. Hinein gehören:
   - „Nächste Runde“ dreht das Rad sofort.
   - Mini-Karten am Tisch: `SpielerStand` sendet nur Anzahl und Bingo, gebraucht werden die Positionen der Felder.
   - Im Mock fehlen: das Handy während des Ratens und der Buzzer-Ablauf am Tisch und Handy.
   - Themenliste nur anbieten, wo sie geht (eigener Rechner). Der Text auf der Startseite nennt sie immer.
   - Fehler heute: Am Tisch ist „1992 bis 1998“ bei 1280×800 abgeschnitten.
   - Auf echten Handys und in Safari prüfen, der Mock lief nur in Chromium.

Danach die weiteren Punkte:

1. Offen aus der Roadmap: Scoreboard über einen Spieleabend, weitere Kategorien, Tisch ganz am Handy, dazu die aus
   Phase 3 verschobenen Punkte.
2. Nebenbei: „Andere Playlist“ beim nächsten Spiel mit Spotify einmal benutzen.
3. **Offene Frage aus dem Vorbereiten:** Die Erscheinungsjahre liegen nur im `localStorage` des Browsers. Fängt das
   Vorbereiten auf einem anderen Rechner oder Browser wieder bei null an, und stört das? Falls ja: eigenes Thema
   (Jahre in Supabase, die Projektvision sieht Postgres für Songs und Jahre in Phase 4 vor).
4. **Spieleabend auswerten:** Der Online-Spieleabend war am 2026-11-19 vorbereitet, sein Ergebnis noch nicht
   berichtet. Claude fragt danach: Bekam jeder Ton (sonst Netz notieren, evtl. TURN, siehe [[WebRTC]])? Riss bei
   jemandem der Ton immer wieder ab (Hinweis aus [[0010-offener-raum-ton-nur-an-sichtbare|ADR 0010]])? Passten Tisch
   und Karte auf die Bildschirme? Fehler zuerst mit `fehler-diagnose` eingrenzen. Steht der Abend noch aus: vorher
   Supabase prüfen ([[projects/musik-app/docs/tools/Supabase|Supabase]], „Pausiert das kostenlose Projekt?“) und
   einen kurzen Probelauf mit zwei Geräten machen.
5. **HTTP 429:** Die App beachtet `Retry-After` nur beim Erstellen von Themenlisten (`geduldigAbrufen`), nicht bei den
   übrigen Anfragen an Spotify ([[Engineering for Vibe Coders - Auswertung]], Artikel 38).
6. **Dependabot:** Beim nächsten wöchentlichen Lauf ansehen, ob `next` und `react` nicht mehr in `npm-klein` stecken.
   Die PRs einzeln mergen, bei `CONFLICTING` `@dependabot rebase`.
7. **Restpunkte**, wenn Zeit ist: `app/ui/vorbereiten-ansicht.tsx` (`tokenHolen`) ohne Netz, Karte im Querformat oder
   auf dem Tablet, `e2e/raum.spec.ts` beobachten, der Spieleabend in WebKit hing gelegentlich mit „html intercepts
   pointer events“, Funde aus PR #24 und PR #20, `noUncheckedIndexedAccess`. `portraet/data.json` nennt noch den
   gelöschten Hook. Evtl. überflüssig, erst fragen: die Sicherung
   `~/claude-ecosystem-sicherung/2026-12-18-musik-app-codex/`.

## Passende Skills

- `grill-with-docs`: die Design-Entscheidung als ADR festhalten
- `plan-schreiben`: den Umbau in kleine, prüfbare Aufgaben schneiden
- `tdd`: beim Bauen, vor allem für die Positionen der Felder im `SpielerStand`
