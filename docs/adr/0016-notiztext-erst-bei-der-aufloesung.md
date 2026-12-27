---
titel: "ADR 0016: Notiztext erst bei der Auflösung"
status: akzeptiert
erstellt: 2026-12-25
tags: [adr, architektur, online, notizen, raum]
---

# ADR (Architecture Decision Record) 0016: Notiztext erst bei der Auflösung

Ergänzt [[0008-online-modus-mit-ton-vom-dj|ADR 0008]]. Plan: [[2026-12-25-notizen-in-der-aufloesung]].

## Kontext

Online sehen in der Auflösung alle die Notizflächen der anderen, und der DJ sieht vorher, wer schon etwas notiert hat
(ADR 0008). Alle Nachrichten eines Raums laufen über Supabase Realtime Broadcast ([[0006-spielstand-ueber-broadcast|ADR 0006]])
und erreichen **jedes** Gerät im Raum. Ein Text, der vor der Auflösung verschickt wird, kann also jeder Mitspieler in den
Entwicklertools seines Browsers mitlesen, auch wenn die App ihn erst später anzeigt.

## Entscheidung

Vor der Auflösung schickt ein Gerät nur, **dass** es etwas notiert hat: das Feld `notiert` (Rundennummer) im
Spielerstand, ohne Text. Erst wenn der Stand des DJs `aufgeloest` zeigt, hält jedes Gerät seinen Text fest, sperrt die
Notizfläche und schickt ihn einmal als Nachricht `notiz`. Auf `anfrage` und nach einem Wiederbeitritt schickt es
denselben festgehaltenen Text noch einmal, damit Nachzügler alle Notizen sehen. Gilt nur online und nur im Modus
`normal`, nicht im Buzzer-Modus. Entschieden im Gespräch vom 2026-12-25.

## Alternativen

- **Laufend beim Tippen schicken, erst in der Auflösung anzeigen:** einfacher (eine Nachricht, kein Festhalten), aber
  jeder kann vorher abschreiben. Verworfen.
- **Nur an den DJ schicken:** Broadcast kennt keine Empfänger, es bräuchte einen eigenen Kanal je Spieler oder eine
  Verschlüsselung. Viel Aufwand, und die Spieler sähen die Notizen der anderen trotzdem erst nach der Auflösung.
  Verworfen.
- **Server prüft die Auflösung:** Eine Datenbank oder Serverfunktion gibt die Texte erst frei, wenn der DJ auflöst.
  Wirklich manipulationssicher, aber der Raum kommt bewusst ohne Tabellen aus
  ([[0004-mehrspieler-ohne-tabellen|ADR 0004]]). Für eine Runde unter Freunden
  zu viel. Verworfen.

## Konsequenzen

- Wer die App selbst verändert, kann seinen Text weiter vor der Auflösung schicken oder danach ändern. Gegen einen
  normalen Mitspieler mit Entwicklertools schützt die Entscheidung, gegen Absicht nicht. Für einen Spieleabend unter
  Freunden reicht das.
- Zwischen „Lösung anzeigen“ und dem Senden liegt die Laufzeit einer Nachricht. Wer genau dann tippt, ändert seine
  Notiz noch, sieht die Lösung aber selbst erst danach.
- Wer in der Auflösung neu lädt, verliert seine eigene Notiz (wie vorher), sieht aber die der anderen.
- Der Schalter „Notizen aus“ gilt nur noch am Handy im lokalen Modus (geändert am 2026-12-27 mit
  [[0019-gestaltung-spielshow|ADR 0019]]): Online ist das Notizfeld immer da. Wer nichts eintippt, schickt weder `notiert`
  noch Text und sieht in der Auflösung trotzdem die Notizen der anderen.
- Ältere Fassungen der App ignorieren `notiz` und `notiert`, beide Seiten bleiben verträglich.
- Ein Browser-Test liest als dritter Spieler die WebSocket-Rahmen mit (`Spieler.mitlesen()` in `e2e/hilfen/raum.ts`)
  und wird rot, sobald ein Notiztext vor der Auflösung durch den Raum geht.
