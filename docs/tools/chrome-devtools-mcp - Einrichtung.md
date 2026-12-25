---
titel: chrome-devtools-mcp - Einrichtung
status: aktiv
erstellt: 2026-12-25
tags: [tools, mcp, browser, performance, einrichtung]
---

# chrome-devtools-mcp: Einrichtung in musik-app

Teil der [[projects/musik-app/docs/tools/Tools Übersicht|Tools Übersicht]]. Was der Server ist, Begriffe und Fehler
stehen in der Werkzeug-Notiz des Ecosystems: [[chrome-devtools-mcp]]. Hier steht nur die Einrichtung für Claude Code in
diesem Projekt. Codex hat den Server global ([[0049-codex-browser-per-mcp|ADR 0049]]).

## Wie haben wir es eingerichtet?

Eintrag `chrome-devtools` in `.mcp.json`, Version und Schalter wie bei Codex:

- `chrome-devtools-mcp@1.17.0`: feste Version statt `@latest`, ein Update ist eine bewusste Änderung.
- `--isolated`: leeres Chrome-Profil, das nach der Sitzung gelöscht wird, also ohne Anmeldungen.
- `--no-usage-statistics`, `--no-performance-crux`: keine Nutzungsdaten und keine Adressen an Google.
- `--screenshotFormat=jpeg`, `--screenshotMaxWidth=1024`: kleinere Bilder, weniger Tokens.

Claude Code lädt `.mcp.json` beim Start und fragt beim ersten Mal, ob der Server erlaubt ist.

## Wann welches Browser-Werkzeug?

| Aufgabe | Werkzeug |
|---|---|
| Ladezeit (Performance-Trace), Lighthouse, Speicher | chrome-devtools-mcp |
| Seiten hinter der Spotify-Anmeldung | Claude in Chrome |
| Wiederholbare Tests, mehrere Geräte im Raum | [[Playwright]] |

## Fehler

**`Invalid arguments for tool lighthouse_audit: pageId: … expected number, received undefined`** (2026-12-25):
- Ursache: Werkzeuge für eine Seite brauchen die Nummer des Tabs.
- Lösung: `pageId` mitgeben, `list_pages` zeigt die Nummern.
