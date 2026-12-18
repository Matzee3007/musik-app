---
titel: Lernjournal Phase 4 - Buzzer-Modus
status: aktiv
phase: 4
erstellt: 2026-12-18
tags: [lernjournal, phase-4, buzzer, webrtc, vitest, code-review]
---

# Lernjournal Phase 4: Buzzer-Modus

Fortsetzung von [[Lernjournal Phase 4 - Schnelleres Vorbereiten]]. Gehört zu
[[projects/musik-app/docs/Projektvision|Projektvision]].

## Erledigt

- [x] Fehler beim Online-Buzzer reproduziert: `MediaRecorder.start()` bekam nach dem React-Strict-Mode-Effekt-Replay
  eine bereits beendete Mikrofonspur.
- [x] Recorder auf eine geklonte Mikrofonspur umgestellt. Der Kind-Effekt räumt nur seine eigene Spur auf; der
  Elternteil beendet den Mikrofon-Stream zum Ende der Antwortphase.
- [x] Strict-Mode-Regressionstest ergänzt: beide Recorder-Starts erhalten eine aktive Spur; die ursprüngliche Spur
  bleibt aktiv.
- [x] `npm run check`: 53 Testdateien und 425 Tests grün. `npm run build` und GitHub-CI ebenfalls grün.
- [x] PR #113 mit Commit `e5c6cb6` aktualisiert; Vercel-Vorschau ist bereit.
- [ ] Echten Spotify-Musikton im Online-Spiel manuell testen. Beim Versuch in dieser Session meldete die App
  „Teilen hat nicht geklappt“; die Fensterfreigabe ließ sich nicht öffnen. Der Entwickler übernimmt diesen Gerätetest
  in der nächsten Session.

## Entscheidungen

| Art | Entscheidung | Warum | Wer |
|---|---|---|---|
| Technik | `BuzzerTonSenden` zeichnet eine geklonte Mikrofonspur auf; der Elternteil besitzt und beendet den Original-Stream | Der Strict-Mode-Cleanup des Kind-Effekts darf den Stream des Elternteils nicht beenden | ungefragt |
| Prüfen | Echter Spotify-Tontest wird in der nächsten Session durchgeführt; PR #113 bleibt bis dahin offen | Die Vorschau spielt keine Spotify-Musik und die Bildschirmfreigabe ließ sich in dieser Session nicht starten | Entwickler |

## Befehle: Buzzer-Fix prüfen

```bash
npm run check
npm run build
gh pr checks 113
```

- `npm run check`: prüft Lint, Formatierung, TypeScript und alle Vitest-Tests.
- `npm run build`: prüft die Produktionsfassung.
- `gh pr checks 113`: zeigt CI und Vorschau-Deployment des PRs.

## Neu gelernt

### Stream-Eigentum bei React Strict Mode

React Strict Mode kann Effekte bei der Entwicklung erneut ausführen und aufräumen. Wenn ein Kind-Komponent im Cleanup
einen vom Elternteil verwalteten Mikrofon-Stream stoppt, kann der nächste Effektlauf mit beendeten Spuren starten.
`MediaStream.clone()` liefert eigene Track-Objekte für den Recorder, die denselben Mikrofonursprung verwenden, aber
unabhängig beendet werden können.

## Fehler und Lösungen

### `NotSupportedError: Failed to execute 'start' on 'MediaRecorder': There was an error starting the MediaRecorder.`

- **Wo:** Online-Buzzer-Versuch im DJ-Fenster nach Freigabe des Mikrofons.
- **Ursache:** Der Strict-Mode-Effekt-Cleanup der Kind-Komponente stoppte den Stream des Elternteils; beim erneuten
  Effektstart war dessen Spur bereits beendet.
- **Lösung:** Recorder über einen geklonten Stream betreiben und nur dessen Tracks beim Effekt-Cleanup stoppen.
- **Prüfen:** Strict-Mode-Regressionstest sowie `npm run check` und `npm run build`.

### `Teilen hat nicht geklappt.`

- **Wo:** Manueller Online-Retest mit Spotify in Chrome.
- **Ursache:** In dieser Session nicht festgestellt; die Fensterfreigabe war über die Browsersteuerung nicht verfügbar.
- **Lösung:** Echter Spotify-Gerätetest in der nächsten Session durchführen.
- **Prüfen:** DJ-Spotify-Ton teilen und am zweiten PC hören; anschließend eine falsche und eine richtige Buzzer-Antwort
  durchspielen.

## Aus dem Chat

-

## Offene Fragen

- Ist der DJ-Musikton mit echter Spotify-Wiedergabe auf dem zweiten PC hörbar?
- Läuft nach einer falschen gesprochenen Antwort die Aufnahme/Bewertung weiter, bleibt die Lösung verborgen und wird
  der Buzzer für andere Spieler wieder freigegeben?

## Nächste Schritte

1. Mit zwei PCs und echter Spotify-Wiedergabe den offenen Gerätetest ausführen.
2. Danach `/code-review low 113` durchführen und mögliche Funde mit dem Entwickler besprechen.
3. PR #113 erst nach erfolgreichem Test, Review und grünen Checks mergen.
