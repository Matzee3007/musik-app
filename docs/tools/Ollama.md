---
titel: Ollama
status: aktiv
erstellt: 2026-12-26
tags: [tools, ollama, ki, agent, themenliste]
---

# Ollama

Teil der [[projects/musik-app/docs/tools/Tools Übersicht|Tools Übersicht]]. Plan:
[[2026-12-25-themenliste-katalog-und-agent]], Entscheidung: [[0017-themenliste-mit-lokalem-agenten]].

## Was ist das?

Ein Programm, das KI-Sprachmodelle auf dem eigenen Rechner ausführt. Es läuft als App im Hintergrund und nimmt Anfragen
unter `http://127.0.0.1:11434` an. Nichts davon geht ins Internet, es gibt kein Konto und keine Kosten je Anfrage.

## Wofür nutzen wir es?

Für den **Agenten** hinter der Themenliste: Er übersetzt ein Thema („Rock der 80er“) in eine Suche im
[[projects/musik-app/docs/tools/Wikidata|Songkatalog]].

## Wichtige Begriffe

- **Modell:** die eigentliche KI, eine große Datei. Der DJ wählt es selbst, getestet haben wir
  `qwen3.5:9b`. Es muss das Kennzeichen „tools“ haben.
- **Werkzeugaufruf** (tool call): Das Modell antwortet nicht mit Text, sondern bittet um eine Funktion mit Eingaben,
  bei uns `suche_vorschlagen`. Ausführen muss sie unser Code. Nicht jedes Modell kann das (`phi3`, `gemma3:270m` nicht).
- **Agentenschleife:** Modell fragen, Werkzeug ausführen, Ergebnis zurückgeben, wieder fragen, bis es passt.
- **Human in the Loop:** Ein Mensch entscheidet mit. Der DJ sieht Filter und Trefferzahl und sagt „passt“ oder was
  sich ändern soll.
- **Kontextfenster** (`num_ctx`): wie viel Text das Modell auf einmal sieht, bei uns 8192 Tokens (Wortstücke).
- **Temperatur:** wie stark das Modell variiert. 0,2 heißt: fast immer die naheliegende Antwort.

## Wie haben wir es eingerichtet?

App von `https://ollama.com` installiert, Modell mit `ollama pull` geladen. Der Code:

- `lib/themenliste/ollama.ts`: ein Aufruf an `/api/chat`, übersetzt Fehler in Meldungen für den DJ
- `lib/themenliste/agent.ts`: die Schleife. Sie prüft jede Eingabe des Modells und gibt ihm bei unter 30 Songs die
  Trefferzahl ohne je einen Filter zurück. Höchstens 4 Versuche je Vorschlag. Titel und Interpreten sieht das Modell nie.
- `scripts/themenliste.ts`: das Gespräch im Terminal
- `app/ui/themenliste-ansicht.tsx`: das Gespräch in der App. Der Browser fragt Ollama direkt, nicht über den Server.
- `lib/themenliste/ki.ts`: fragt Ollama nach passenden Modellen (`/api/tags`, `capabilities`) und merkt sich die Wahl
- `app/ui/ki-anleitung.tsx`: die Anleitung hinter dem „i“ neben „KI-generierte Playlist erstellen“

**Von der Live-Seite aus** (seit 2026-12-27): Ollama erlaubt im Browser nur lokale Adressen. `OLLAMA_ORIGINS` gibt
zusätzlich unsere Seite frei, nie `*`, sonst könnte jede Webseite das Modell nutzen. Chrome fragt beim ersten Mal nach
Zugriff auf lokale Programme.

## Alle bisher benutzten Befehle

```bash
ollama --version                          # installierte Version
ollama list                               # geladene Modelle
ollama show qwen3.5:9b                    # was ein Modell kann, z. B. tools
ollama pull qwen3.5:9b                    # Modell laden
launchctl setenv OLLAMA_ORIGINS "https://musik-bingo.vercel.app"   # Mac: Live-Seite freigeben, danach Ollama neu starten
setx OLLAMA_ORIGINS "https://musik-bingo.vercel.app"               # dasselbe unter Windows, bleibt gespeichert
npm run themenliste -- 'Rock der 80er'    # Themenliste im Terminal zusammenstellen
```

## Fehler

| Meldung | Ursache | Lösung |
|---|---|---|
| `Ollama läuft nicht. Starte die Ollama-App.` | Auf Port 11434 antwortet nichts | Ollama-App öffnen |
| `Ollama hat nach 120 Sekunden nicht geantwortet.` | Zu wenig freier Speicher beim Laden des Modells (2026-12-26: 1,6 GB frei, sonst 7 s Kaltstart) | Große Programme schließen und erneut starten. Protokoll: `~/.ollama/logs/server.log` |
| `Das Modell fehlt. …` | Ollama kennt das Modell nicht (Status 404) | `ollama pull qwen3.5:9b` |
| Status 403 bei Anfragen von `https://musik-bingo.vercel.app` | Ollama erlaubt im Browser nur lokale Adressen | `OLLAMA_ORIGINS` setzen und Ollama neu starten, am Mac nach jedem Neustart |
