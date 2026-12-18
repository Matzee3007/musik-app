#!/usr/bin/env bash
# Alle Prüfungen des Projekts in einem Befehl: bash checks.sh
# Läuft vor jedem Commit, vor /code-review und in der CI. Exit-Code 0 heißt: alles grün.
# Regeln: nichts abfragen, keine Dateien umschreiben (kein --fix, kein Snapshot-Update), bei jedem Fehler abbrechen.
set -euo pipefail
cd "$(dirname "$0")"

# Linter, Formatierung, Typen und Tests (Skript „check“ in package.json)
npm run check

# Produktionsfassung bauen: findet Fehler, die nur beim Build auffallen (z. B. Grenzen zwischen Server und Client)
npm run build

echo 'checks.sh: alles grün'
