# Codex Playwright-Agent Smoke

## Ziel

Der Smoke-Test prüft, dass ein Codex-Playwright-Agent die Projektanweisungen und den Startseiten-Testplan in einen
ausführbaren Browser-Test umsetzen kann. Er bleibt auf der anmeldefreien Startseite und legt keinen Spielraum an.

## Voraussetzungen

- Die App läuft unter `http://127.0.0.1:3000` (Playwright startet sie über `playwright.config.ts`, falls nötig).
- Ein frischer Browserkontext wird pro Test verwendet.
- Keine Anmeldung, Spotify-Zugriff oder Supabase-Schreiboperation ist nötig.

## Ausführbarer Testplan

### Startseite ohne Anmeldung

1. Öffne `/` in einem frischen Browserkontext.
2. Prüfe Seitentitel und Hauptüberschrift.
3. Prüfe, dass „Am Tisch spielen“ und „Online spielen“ sichtbar sind.
4. Prüfe anhand des angezeigten Supabase-Hinweises den passenden Zustand:
   - Ohne Supabase: Die beiden Spielaktionen sind sichtbar und deaktiviert; „Mitspielen“ fehlt.
   - Mit Supabase: „Raum-Code“ ist leer und „Beitreten“ deaktiviert.

**Erwartet:** Titel „Musik-Bingo“, Hauptüberschrift „Dreh das Rad. Erkenn den Song.“ und beide Spielaktionen sichtbar.
Der restliche Zustand entspricht der lokalen Supabase-Konfiguration.

## Grenzen

Dieser Test startet absichtlich keinen Raum, kein Online-Spiel, keine Spotify-Anmeldung und keine Demo. Dafür wären
separate Testpläne mit passenden Voraussetzungen erforderlich.
