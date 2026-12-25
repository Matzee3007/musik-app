---
titel: Transformers.js und Whisper
status: aktiv
erstellt: 2026-12-25
tags: [tools, ki, whisper, buzzer]
---

# Transformers.js und Whisper

Teil der [[projects/musik-app/docs/tools/Tools Übersicht|Tools Übersicht]]. Entscheidung:
[[0011-buzzer-modus-mit-lokaler-ki|ADR 0011]], Plan: [[2026-12-17-buzzer-modus]].

## Was ist das?

**Transformers.js** (Paket `@huggingface/transformers`) führt KI-Modelle von Hugging Face direkt im Browser aus, ohne
Server und ohne Tokenkosten. **Whisper** ist ein Spracherkennungsmodell von OpenAI, das gesprochene Sprache in Text
umwandelt (Transkription). Wir nutzen die kleine Fassung `onnx-community/whisper-base`.

## Wofür nutzen wir es?

Im Buzzer-Modus spricht ein Spieler seine Antwort ins Mikrofon. Auf dem Gerät des DJs macht Whisper daraus Text, und
`textAntwortBewerten()` vergleicht ihn mit der verborgenen Lösung: richtig, falsch oder strittig (dann entscheidet die
Gruppe). Die gesprochene Antwort verlässt dabei nie den Raum Richtung KI-Anbieter.

## Wichtige Begriffe

- **Pipeline:** fertiger Ablauf für eine Aufgabe, hier `automatic-speech-recognition` (Sprache zu Text).
- **ONNX:** Dateiformat für Modelle, das im Browser laufen kann. Die Gewichte (rund 150 MB) lädt der Browser beim ersten
  Einsatz von Hugging Face und legt sie im Cache ab.
- **WebGPU und WASM:** zwei Wege, das Modell zu rechnen. WebGPU nutzt die Grafikkarte (schnell, Modell in `fp16`), WASM
  den Prozessor (langsamer, Modell in `q8`, also auf 8 Bit verkleinert).
- **`shader-f16`:** Fähigkeit der Grafikkarte, mit 16-Bit-Zahlen zu rechnen. Ohne sie läuft das `fp16`-Modell nicht,
  auch wenn `navigator.gpu` vorhanden ist.

## Wie haben wir es eingerichtet?

- `lib/ki/antwort-pruefen.ts`:
  - `antwortPruefen(audio, loesung, kategorie)` wandelt die Aufnahme in Mono mit 16 kHz um (das erwartet Whisper),
    transkribiert auf Deutsch (`language: "german"`) und bewertet.
  - Das Modell wird erst beim ersten Buzzer geladen (`import("@huggingface/transformers")` als dynamischer Import,
    damit es nicht im normalen Seiten-Bundle steckt) und dann wiederverwendet. Scheitert das Laden, versucht es der
    nächste Buzzer neu.
  - WebGPU nur mit `shader-f16`, sonst WASM. Scheitert WebGPU, fällt es auf WASM zurück.
  - `textAntwortBewerten()` ist eine reine Funktion mit eigenen Tests (`__tests__/lib/antwort-pruefen.test.ts`):
    Jahr und Jahrzehnt werden genau verglichen; bei Titel und Interpret zählen Einleitungen wie „Das ist“ nicht mit,
    eine nur ähnliche Antwort gilt als strittig.
- Kein Schlüssel und keine Umgebungsvariable nötig.

## Typischer Ablauf

1. Spieler buzzert und spricht, die Aufnahme kommt vom Gerät des Spielers zum DJ (lokal wie online). Buzzert der DJ
   selbst, nimmt sein eigenes Mikrofon auf.
2. Beim ersten Mal lädt der Browser des DJs das Modell, die App zeigt „Lokales Sprachmodell wird geladen …“, danach
   „Die Antwort wird lokal geprüft …“.
3. Whisper liefert den Text, die App zeigt das Urteil.

## Alle bisher benutzten Befehle

```bash
npm install @huggingface/transformers   # Laufzeit-Abhängigkeit, Version steht in package.json
npm ci                                  # nach jedem Merge mit geänderter package-lock.json
```

## Fehler, die uns passiert sind

- **`error TS2307: Cannot find module '@huggingface/transformers'`** (2026-12-19): Nach dem Merge von PR #113 stand das
  Paket in `package.json`, fehlte aber in `node_modules`. Lösung: `npm ci`. Nach jedem Merge mit geänderter
  `package-lock.json` nötig ([[Lernjournal Phase 4 - Buzzer-Modus live]]).
