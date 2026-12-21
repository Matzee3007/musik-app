---
titel: "Design-Brief Musik-Bingo"
status: aktiv
erstellt: 2026-12-21
tags: [design, oberflaeche, redesign]
---

# Design-Brief Musik-Bingo (abgeleitet aus Hallmark und Impeccable)

Alle Screens sind App-Screens (kein Hero, keine Landingpage-Regeln). Startseite ist Einstieg ins Werkzeug.

## 1. Prüfliste

**Floor (immer):**
- Farben und Schriften nur über Tokens (`:root`), kein Hex direkt im Markup.
- Kein `transition: all`; nur transform/opacity animieren; `prefers-reduced-motion` beachten.
- Kein einzelnes kursives/farbiges/fettes Wort in Überschriften.
- `overflow-x: clip` auf html/body, nie `100vw`.
- Sichtbarer `:focus-visible`-Ring (≥ 3:1) an jedem Bedienelement.
- Keine erfundenen Zahlen.
- Keine Eyebrows, keine Labels in gesperrten Großbuchstaben. Labels/Meta in Grundschrift, eine Stufe kleiner, normale Schreibung.
- Keine Mittelpunkt-Metazeilen („A · B“), kein Pfeil am Linktext („Spielen →“), keine Deko-Statuspunkte.
- Kein Lila-Blau-Verlauf, keine Karte in Karte, kein Emoji als Icon, kein gezeichnetes Browserfenster.
- Kein reines #000/#fff, Neutraltöne leicht getönt.
- Kontrast: Text 4.5:1, große Schrift/Icons/Feldränder 3:1; nie grauer Text auf farbiger Fläche.
- Button-Text bricht nie um. Disabled: opacity .55 + cursor not-allowed + Attribut, Grund daneben.
- Keine Floskeln, keine Gedankenstriche, kein „Mehr erfahren“. Kein falsches „Beigetreten“.

**Reflex (nur mit Grund):** Display-Schrift nicht Inter/Roboto/Poppins/System; keine Tailwind-Standardfarben; kein Glow/Orbs; Akzent < ~5 % Fläche (außer erklärte Haltung); keine drei gleichen Icon-Kacheln, kein farbiger Seitenstreifen; ein Hover-Signal, kein Bounce, kein Toast für Sichtbares; Monospace nur für den Raum-Code; max. 3 Schriftfamilien; Schrift ≥ 12px.

**App-Screens:** feste Typo-Skala (Faktor 1.125–1.2), keine Display-Schrift auf Buttons/Labels; Akzent nur für Hauptaktion, Auswahl, Status; Standardmuster (Tabs, Segmented Control) vor Eigenbau; Bedienelemente 40px, Handy 44–48px; jede Datenregion mit laden (Skeleton), leer, Fehler, voll; Signatur: die 5×5-Karte und der Raum-Code.

## 2. Drei Richtungen (alle hell oder chromatisch, keine ist „fast schwarz mit einem Akzent“)

**A „Die Karte“ (hell, zurückhaltend):** Jeder Screen ist ein Raster wie die 5×5-Karte, wählen = Feld markieren wie mit dem Bingo-Stift. Papier #F1F2EE, Papier-2 #E4E6E0, Tinte #16181D, Linien #C4C8BF, gedämpft #5B606A, Markier-Magenta #B8195A (Text darauf #FFF4F7), Fokus #C42466. Rethink Sans 800 (Display), Hanken Grotesk 400/500 (Text), IBM Plex Mono (nur Raum-Code). Haarlinien-Raster 1px statt Kartenboxen, eckig (Radius 0–2px), Primärbutton gefüllt in Tinte, Auswahl in Magenta. Vermeidet Rundungen, Schatten, Dunkel, Gold.

**B „Das Rad“ (hell, volle Palette):** Die fünf Kategoriefarben sind das ganze Farbsystem, jede mit fester Rolle. Grund #EAF2EF, Tinte #1A2420, Titel #E4572E, Interpret #2E6FAB, Jahrzehnt #F2A541, Erscheinungsjahr #6A4C93, Jahr ±3 #2F9E5E (Tinte auf Gelb/Grün, #FFF7F0 auf Blau/Lila/Rot, Kontrast prüfen). League Spartan 700 (Display), Onest 400/500 (Text). Asymmetrisch mit Leseachse links, Farbe in großen Flächen statt Gesprenkel, Klassisch/Buzzer als zwei farbige Flächen unterschiedlicher Größe. Pillen 48px, ein gefüllter Primärbutton in Tinte. Vermeidet Emojis, Bounce, Rad-Illustration als Deko, Verläufe.

**C „Setlist“ (chromatische Fläche):** Startseite und Lobby als Konzertplakat, Listen (Spieler, Playlists) wie eine Setlist auf hellen Blättern. Feld #C8372D (Signalrot), Schrift darauf #FFF1E8, Listenfläche #F7E9DF, Tinte #1F0E0B, Linien #D9BFB2, Fokus #FFE08A auf Rot. Alfa Slab One (Display), Chivo 400/700 (Text). Titel und Raum-Code in Plakatgröße, Listen als Zeilen mit Haarlinien und nummerierter `<ol>`, Playlists als Zeilen mit kleinem Cover. Rechteckig (Radius 4px), Primärbutton Creme auf Rot, Sekundäres nur als Text. Vermeidet Schwarz, Neon, Glow, Papiertextur.

## 3. Umsetzung

- Grundschrift ≥ 16px, Zeilenhöhe 1.5–1.65; Display Laufweite −0.02 bis −0.04em (sehr fett 0 bis −0.015em), Zeilenhöhe 1.0–1.15; `tabular-nums` für Code/Zahlen; `text-wrap: balance` für Überschriften.
- Abstände nur 2, 4, 8, 12, 16, 24, 40, 64, 96px. Handy-Rand 16px.
- Container mit Maximalbreite zentriert; unter 60rem in Lesereihenfolge stapeln; kein einzelnes Element allein in letzter Rasterzeile.
- Flächenleiter: Weißraum → Haarlinie → getönte Fläche → Karte (Rand oder Schatten, nie beides). Karten nur für unabhängig bedienbare Dinge (Playlist).
- Zustände: Hover ein Signal nur bei `(hover: hover)`; Focus 2px Ring + 2px Abstand; Active 1px tiefer; Leer-Zustand mit Grund und Aktion („Noch niemand im Raum. Code oder QR zeigen.“); Fehler ohne „Oops“.
- Formular „Raum beitreten“: sichtbares Label, Platzhalter nur Format, Feld so hoch wie Button, Fehlerzeile reserviert.
- Bewegung 120ms (Klick/Farbe) bzw. 220ms (Hover), ease-out.

## 4. Selbstprüfung

1. Könnte ein anderes Produkt den Screen unverändert nutzen? 2. Hat er eine Haltung, der man widersprechen kann? 3. Ist beim Augenzukneifen klar, was am wichtigsten ist? 4. Taucht etwas Verbrauchtes auf (dunkel + ein Akzent, Eyebrow, Mittelpunkte, Pfeil am Link)? 5. Pro Screen eine Entscheidung, höchstens 4 Optionen? 6. Muss man sich etwas vom vorigen Screen merken (z. B. Modus in der Lobby sichtbar)? 7. Gibt es überall einen Weg zurück? 8. Ist der erste Schritt auf der Startseite in 5 Sekunden klar? 9. Hauptaktion am Handy mit dem Daumen erreichbar, Ziele ≥ 44×44? 10. Tastatur, sichtbarer Fokus, keine Info nur über Farbe? 11. Laden/leer/Fehler für Spielerliste und Playlists gezeichnet? 12. Was lässt sich weglassen? 13. Alles aus Tokens, Kontrast eingehalten? 14. Signatur (Karte/Raum-Code) sofort sichtbar? 15. Sagen die Überschriften allein, wo man ist und was zu tun ist?
