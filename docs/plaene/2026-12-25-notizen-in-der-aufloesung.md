---
titel: "Plan: Notizen in der Auflösung"
status: abgeschlossen
erstellt: 2026-12-25
tags: [plan, online, notizen, raum]
---

# Plan: Notizen in der Auflösung

**Ziel:** Im Online-Modus zeigt die Auflösung allen die Notizen aller Mitspieler und des DJs, und der DJ sieht vorher in
der Spielerleiste, wer schon etwas notiert hat.

**Vorgehen:** Teil 2 von 3 des Online-Modus ([[2026-10-26-online-spielen]], Teil 3 Ton vom DJ ist schon fertig). Vor
der Auflösung meldet jedes Gerät nur, **dass** es etwas notiert hat (Feld `notiert` im Spielerstand), nie den Text. Drückt
der DJ „Lösung anzeigen“, schickt jedes Gerät seinen Text einmal als neue Nachricht `notiz` und sperrt seine Notizfläche.
Auf `anfrage` und nach einem Wiederbeitritt schickt es ihn noch einmal, damit Nachzügler alle Notizen sehen.

**Technik:** TypeScript, React 19 (Hook für Senden und Sammeln), Supabase Realtime Broadcast über `lib/raum/kanal.ts`,
Vitest mit Testing Library (`renderHook`), Playwright.

**Anforderung:** [[0008-online-modus-mit-ton-vom-dj|ADR 0008]] („Online sehen in der Auflösung alle die Notizflächen der
anderen“, „Die Auflösung startet der DJ … und sieht vorher, wer schon etwas notiert hat“, „Der DJ … hat Karte und
Notizfläche wie alle“). Entscheidungen im Gespräch vom 2026-12-25: Text erst bei der Auflösung, der DJ bekommt online
eine Notizfläche, „notiert“ als Zeichen in der Spielerleiste, nur im Modus `normal`, nicht im Buzzer-Modus.
Mock-Wahl vom 2026-12-25 (`docs/plaene/2026-12-25-notizen-in-der-aufloesung/mock.html`): **A1/B1** (Liste im Abschnitt
„Runde“ direkt unter der Lösung, der Abschnitt wächst online in der Auflösung) und **C** (Stift im Kärtchen, gesperrte
Notizfläche mit Schloss und „Gesperrt bis zur nächsten Runde“).

## Feste Vorgaben

- Gilt nur online (`TischStand.online === true`) und nur im Modus `normal`. Lokal und im Buzzer-Modus bleibt alles wie
  heute, die Handy-Notizfläche lokal ungesperrt.
- Vor der Auflösung verlässt kein Notiztext das Gerät, auch nicht in `anfrage`-Antworten.
- Eine Notiz zählt erst, wenn sie ohne Leerzeichen am Rand nicht leer ist (`text.trim() !== ""`). Geschickt wird der
  getrimmte Text.
- Höchstlänge `NOTIZ_LAENGE = 200` Zeichen: `maxLength` an der Notizfläche, längere Nachrichten verwirft `istNotiz`.
- Ältere Fassungen der App: Ein `SpielerStand` ohne `notiert` bleibt gültig. Die neue Art `notiz` verwerfen sie
  schon heute (`raumNachrichtLesen`, `default`).
- Fachbegriffe nach `docs/Glossar.md`: **Notizfläche** (nicht „Antwortfeld“), **Auflösung**.
- Gestaltung nach [[0015-gestaltung-aktionsspalte|ADR 0015]]; bei Abweichungen zwischen Plan und freigegebenem Mock
  (Aufgabe 3) gilt der Mock.
- Die Zeile „Anna 3“ der Spielerleiste bleibt als Text so (die Browser-Tests suchen sie, `e2e/hilfen/raum.ts`
  `zeigt()`), das Zeichen „notiert“ bringt keinen eigenen Text mit.
- Prüfen mit `bash checks.sh`, Browser-Tests mit `npm run e2e` und nach Änderungen am Raum
  `npx playwright test --repeat-each=3`.

## Prüf-Schwerpunkte

1. **Spieler lädt in der Auflösung neu oder tritt erst jetzt bei:** Er sieht die Notizen der anderen (sie antworten
   auf seine `anfrage`). Seine eigene ist wie heute nach dem Neuladen weg. Test: Aufgabe 2,
   `schickt die Notiz auf Anfrage noch einmal`.
2. **Neue Runde nach der Auflösung:** Notizfläche leer und wieder offen, Liste weg, Zeichen „notiert“ weg. Tests:
   Aufgabe 2 `vergisst die Notizen bei einer neuen Runde`, Aufgabe 4 `leert und öffnet die Notizfläche in der neuen
   Runde`, Aufgabe 6 `notiert gilt nur für die laufende Runde`.
3. **Verbindung kurz weg, während der DJ auflöst:** Nach dem Wiederbeitritt geht die Notiz noch einmal raus, doppelt
   empfangene zählen einmal. Tests: Aufgabe 2 `schickt die Notiz nach einem Wiederbeitritt noch einmal`, Aufgabe 1
   `notizMerken ersetzt dieselbe Notiz statt sie doppelt zu führen`.
4. **Notiz nur aus Leerzeichen:** gilt nicht als notiert und wird nicht geschickt. Tests: Aufgabe 2
   `schickt keine leere Notiz`, Aufgabe 4 `meldet notiert erst bei Text`.
5. **Buzzer-Modus:** keine Nachricht `notiz`, kein `notiert`, keine Liste. Test: Aufgabe 2 `bleibt im Buzzer-Modus
   still`.

**Unsichtbare Anforderungen:**

- **Kein Text vor der Auflösung im Kanal:** Ein fremdes Gerät im Raum darf den Text vorher nicht mitlesen können.
  Tests wie ein Fremder: Aufgabe 2 `schickt vor der Auflösung keinen Text` (alles, was über den nachgebauten Kanal geht,
  enthält den Text nicht), Aufgabe 7 ein dritter Bot liest die WebSocket-Rahmen mit (`page.on("websocket")`) und findet
  den Text erst nach „Lösung anzeigen“.
- **Nach der Auflösung lässt sich die Notiz nicht mehr ändern:** Test: Aufgabe 2 `schickt nach der Auflösung keinen
  geänderten Text` (spätere Änderung an `text` ändert die Antwort auf `anfrage` nicht), Aufgabe 4 `sperrt die
  Notizfläche in der Auflösung`.
- **Fremde Nachrichten mit falscher Form zählen nicht:** Test: Aufgabe 1 `istNotiz verwirft falsche Formen`.

## Fremde Dienste

| Dienst | Timeout | Bei Ausfall | Grenze des Tarifs | Wiederholung | Bedingungen |
|---|---|---|---|---|---|
| Supabase Realtime (Broadcast) | wie bisher `kanal.senden` (Supabase-Standard, `pruefen()` wirft) | Fehlermeldung wie bei den anderen Nachrichten (`setFehler`), die Liste fehlt dann die Notiz | Free-Tarif: Nachrichten je Sekunde und Monat begrenzt; die Notizen bringen höchstens eine Nachricht je Gerät und Runde plus je `anfrage`, weit darunter | sicher: `notizMerken` führt dieselbe Notiz nur einmal, erneutes Senden nach Wiederbeitritt (Prüf-Schwerpunkt 3) | erlaubt (wird schon für den Spielstand genutzt) |

## Dateien

| Datei | Zuständig für |
|---|---|
| Neu: `lib/raum/notizen.ts` | Typ `Notiz`, `NOTIZ_LAENGE`, `istNotiz`, `notizMerken`, `notizenDerRunde` (reine Funktionen) |
| Ändern: `lib/raum/kanal.ts` | neue Nachricht `{ art: "notiz"; notiz: Notiz }` in `RaumNachricht` und `raumNachrichtLesen` |
| Ändern: `lib/raum/stand.ts` | `SpielerStand.notiert?: number` (Rundennummer), `istSpielerStand` |
| Neu: `app/ui/notizen-der-runde.ts` | Hook `useNotizenDerRunde`: eigene Notiz bei der Auflösung senden, auf `anfrage` und Wiederbeitritt wiederholen, fremde sammeln |
| Neu: `app/ui/notizflaeche.tsx` | die Notizfläche als gesteuertes Textfeld, aus `handy-spiel.tsx` herausgezogen, für Handy und DJ |
| Neu: `app/ui/notizen-liste.tsx` | Liste „Notizen der Runde“ in der Auflösung |
| Ändern: `app/ui/handy-spiel.tsx` | Notizfläche gesteuert, `notiert` im Stand, Hook, Liste an den Tisch |
| Ändern: `app/ui/spiel-ansicht.tsx` | online: Notizfläche des DJs unter seiner Karte, Hook, Liste an den Tisch |
| Ändern: `app/ui/tisch.tsx` | Prop `notizen?: Notiz[]`, zeigt `NotizenListe` in der Auflösung |
| Ändern: `lib/raum/spieler.ts` | `spielerleiste(…, runde)` liefert `notiert: boolean` |
| Ändern: `app/ui/raum-kopf.tsx` | Zeichen „notiert“ in der Spielerleiste |
| Ändern: `e2e/online.spec.ts`, `e2e/hilfen/raum.ts` | Notizen im echten Raum, Mitlesen als Fremder |
| Neu: `docs/adr/0016-notiztext-erst-bei-der-aufloesung.md` | Entscheidung „Text erst bei der Auflösung“ mit Alternativen |
| Ändern: `docs/Glossar.md`, `docs/adr/0008-online-modus-mit-ton-vom-dj.md`, `docs/plaene/2026-10-26-online-spielen.md` | Notizfläche auch beim DJ, Verweis auf ADR 0016, Teil 2 erledigt |

Tests: `__tests__/lib/raum/notizen.test.ts` (neu), `__tests__/lib/raum/kanal.test.ts`, `__tests__/lib/raum/stand.test.ts`,
`__tests__/lib/raum/spieler.test.ts`, `__tests__/ui/notizen-der-runde.test.tsx` (neu), `__tests__/ui/handy-spiel.test.tsx`,
`__tests__/ui/spiel-raum.test.tsx`, `__tests__/ui/raum-kopf.test.tsx`.

## Aufgaben

### Aufgabe 1: Notiz als Nachricht und `notiert` im Spielerstand

**Dateien:**
- Neu: `lib/raum/notizen.ts`
- Ändern: `lib/raum/kanal.ts`, `lib/raum/stand.ts`
- Test: `__tests__/lib/raum/notizen.test.ts`, `__tests__/lib/raum/kanal.test.ts`, `__tests__/lib/raum/stand.test.ts`

**Schnittstellen:**
- Liefert:
  - `type Notiz = { name: string; spiel: string; runde: number; text: string }`
  - `const NOTIZ_LAENGE = 200`
  - `istNotiz(wert: unknown): wert is Notiz`: `name` und `spiel` Text, `runde` ganze Zahl > 0, `text` Text mit
    `text.trim() !== ""` und `text.length <= NOTIZ_LAENGE`
  - `notizMerken(bisher: readonly Notiz[], neu: Notiz): readonly Notiz[]`: ersetzt die Notiz mit gleichem `name`,
    `spiel` und `runde`, sonst hinten anhängen; bei gleichem Text dasselbe Array zurück (kein neues Rendern)
  - `notizenDerRunde(notizen: readonly Notiz[], spiel: string, runde: number): Notiz[]`
  - `RaumNachricht` um `{ art: "notiz"; notiz: Notiz }`
  - `SpielerStand` um `notiert?: number`; `istSpielerStand` nimmt `undefined` oder eine ganze Zahl > 0

- [x] **Schritt 1: Fehlschlagende Tests schreiben**

```ts
const anna: Notiz = { name: "Anna", spiel: "s1", runde: 3, text: "Queen" };

test("istNotiz verwirft falsche Formen", () => {
  expect(istNotiz(anna)).toBe(true);
  expect(istNotiz({ ...anna, text: "   " })).toBe(false);
  expect(istNotiz({ ...anna, text: "x".repeat(201) })).toBe(false);
  expect(istNotiz({ ...anna, runde: 0 })).toBe(false);
  expect(istNotiz({ ...anna, name: 7 })).toBe(false);
});

test("notizMerken ersetzt dieselbe Notiz statt sie doppelt zu führen", () => {
  const eins = notizMerken([], anna);
  expect(notizMerken(eins, anna)).toBe(eins);
  expect(notizMerken(eins, { ...anna, text: "Freddie" })).toEqual([{ ...anna, text: "Freddie" }]);
  expect(notizMerken(eins, { ...anna, name: "Ben" })).toHaveLength(2);
});

test("notizenDerRunde nimmt nur Spiel und Runde", () => {
  const alle = [anna, { ...anna, name: "Ben", runde: 2 }, { ...anna, name: "Cem", spiel: "s0" }];
  expect(notizenDerRunde(alle, "s1", 3)).toEqual([anna]);
});
```

In `kanal.test.ts`: `liest eine Notiz und verwirft eine kaputte` (`{ art: "notiz", notiz: anna }` → gleiche Nachricht,
`{ art: "notiz", notiz: { ...anna, text: "" } }` → `null`). In `stand.test.ts`: `SpielerStand mit und ohne notiert`
(`{ spiel: "s1", abgehakt: 2, bingo: false }` und mit `notiert: 3` gültig, mit `notiert: "ja"` ungültig).

- [x] **Schritt 2: Tests laufen lassen, sie müssen fehlschlagen**

`npx vitest run __tests__/lib/raum/notizen.test.ts __tests__/lib/raum/kanal.test.ts __tests__/lib/raum/stand.test.ts`
Erwartet: FAIL, `lib/raum/notizen.ts` fehlt.

- [x] **Schritt 3: `lib/raum/notizen.ts`, `raumNachrichtLesen` (Fall `"notiz"` mit `istNotiz`), `istSpielerStand`**

- [x] **Schritt 4: Tests laufen lassen, sie müssen bestehen**

Gleicher Befehl, erwartet: PASS.

- [x] **Schritt 5: Prüfen und committen**

```bash
bash checks.sh
git add lib/raum/notizen.ts lib/raum/kanal.ts lib/raum/stand.ts __tests__/lib/raum/
git commit -m "Add note message and noted flag to the room"
```

### Aufgabe 2: Hook `useNotizenDerRunde` (Senden bei der Auflösung, Wiederholen, Sammeln)

Das Riskanteste: Hier entscheidet sich, ob der Text vorher geheim bleibt und ob Nachzügler alle Notizen sehen.

**Dateien:**
- Neu: `app/ui/notizen-der-runde.ts`
- Test: `__tests__/ui/notizen-der-runde.test.tsx` (mit `nachgebauterRaum()` aus `__tests__/hilfen/raum-kanal.ts`)

**Schnittstellen:**
- Nutzt: `Notiz`, `notizMerken`, `notizenDerRunde` (Aufgabe 1), `RaumKanal`
- Liefert:

```ts
export function useNotizenDerRunde(args: {
  kanal: RaumKanal | undefined;
  name: string;
  spiel: string;
  runde: { nummer: number; aufgeloest: boolean } | null;
  text: string;
  an: boolean; // online und Modus normal
}): { notizen: Notiz[]; fehler: string | null };
```

Rückgabe `notizen`: vor der Auflösung `[]`, danach alle Notizen dieser Runde (eigene eingeschlossen) in Ankunftsreihenfolge.
Den eigenen Text beim Wechsel auf `aufgeloest` in einer Ref festhalten; nur dieser festgehaltene Text geht raus, auch
bei `anfrage` und `beiVerbunden`. Mit `an === false` sendet der Hook nichts und liefert `[]` (fremde Notizen sammelt er
trotzdem, das ist nicht zu beobachten). Die eigene Notiz steht an der Stelle, an der sie bei der Auflösung „ankam“:
hinter den fremden, die vorher da waren (Test `hält die Ankunftsreihenfolge, die eigene Notiz kommt bei der Auflösung`).

- [x] **Schritt 1: Fehlschlagende Tests schreiben**

Je Test `renderHook` mit `rerender` für den Wechsel der Runde:

- `schickt vor der Auflösung keinen Text`: Text „Queen“, Runde offen, dann `nachrichtSchicken({ art: "anfrage" })`.
  `JSON.stringify(raum.gesendet)` enthält nicht „Queen“.
- `schickt die Notiz bei der Auflösung`: Wechsel auf `aufgeloest: true` → `gesendet` enthält genau
  `{ art: "notiz", notiz: { name: "Anna", spiel: "s1", runde: 3, text: "Queen" } }`, Rückgabe enthält sie.
- `schickt keine leere Notiz`: Text `"  "` → nach der Auflösung keine Nachricht `notiz`.
- `schickt nach der Auflösung keinen geänderten Text`: nach der Auflösung `text: "Freddie"`, dann `anfrage` → die neue
  Nachricht trägt weiter „Queen“.
- `schickt die Notiz auf Anfrage noch einmal`: nach der Auflösung `anfrage` → zweite Nachricht `notiz`.
- `schickt die Notiz nach einem Wiederbeitritt noch einmal`: nach der Auflösung `verbundenMelden()` → zweite Nachricht.
- `sammelt fremde Notizen der Runde`: `nachrichtSchicken` mit Notiz von „Ben“ (Runde 3) und „Cem“ (Runde 2) → Rückgabe
  hat Anna und Ben.
- `vergisst die Notizen bei einer neuen Runde`: `runde: { nummer: 4, aufgeloest: false }` → Rückgabe `[]`.
- `bleibt im Buzzer-Modus still`: `an: false` → nach der Auflösung keine Nachricht, Rückgabe `[]`.

- [x] **Schritt 2: Tests laufen lassen, sie müssen fehlschlagen**

`npx vitest run __tests__/ui/notizen-der-runde.test.tsx`
Erwartet: FAIL, `app/ui/notizen-der-runde.ts` fehlt.

- [x] **Schritt 3: `useNotizenDerRunde` in `app/ui/notizen-der-runde.ts`**

Fremde Notizen kommen schon vor der eigenen Auflösung an, wenn ein anderes Gerät den Stand früher bekommt: sammeln
und erst ab `aufgeloest` zurückgeben. Sendefehler setzen den eigenen Zustand `fehler`, jedes erfolgreiche Senden löscht ihn, eine neue Runde
ebenso; `Notizflaeche` zeigt ihn als `role="alert"` „Notiz nicht gesendet: …“. Anfrage und Wiederbeitritt wiederholen
(Entscheidungen im Gespräch vom 2026-12-25 nach Planprüfung und Review von PR #129, Tests `zeigt einen eigenen Fehler,
bis die Wiederholung klappt`, `vergisst den Fehler in der neuen Runde`).

- [x] **Schritt 4: Tests laufen lassen, sie müssen bestehen**

Gleicher Befehl, erwartet: PASS.

- [x] **Schritt 5: Prüfen und committen**

```bash
bash checks.sh
git add app/ui/notizen-der-runde.ts __tests__/ui/notizen-der-runde.test.tsx
git commit -m "Send notes once the round is revealed"
```

### Aufgabe 3: Mock und Freigabe

Kein Code der App. Neue Oberfläche, deshalb zuerst ein Mock (globale `CLAUDE.md`).

- [x] **Schritt 1:** Agent `mock-bauer` baut `docs/plaene/2026-12-25-notizen-in-der-aufloesung/mock.html` im Stil von
  ADR 0015 mit drei Ausschnitten: (a) Spieler-Ansicht am PC in der Auflösung mit Liste „Notizen der Runde“ und
  gesperrter eigener Notizfläche, (b) DJ-Ansicht mit Notizfläche unter der Karte, (c) Spielerleiste des DJs mit Zeichen
  „notiert“ bei zwei von drei Spielern. Je Ausschnitt zwei Varianten für den Platz der Liste (im Abschnitt „Runde“ unter
  der Lösung oder als eigener Block unter dem Tisch).
- [x] **Schritt 2:** Der Entwickler wählt eine Variante je Ausschnitt. Die Wahl kommt als Zeile unter „Anforderung“ in
  diesen Plan.

### Aufgabe 4: Notizfläche als Komponente, am Handy gesteuert und gesperrt

**Dateien:**
- Neu: `app/ui/notizflaeche.tsx`
- Ändern: `app/ui/handy-spiel.tsx:417-428` (Textfeld), Stand senden (`meinStand`, um Zeile 186)
- Test: `__tests__/ui/handy-spiel.test.tsx`

**Schnittstellen:**
- Nutzt: `NOTIZ_LAENGE` (Aufgabe 1), `useNotizenDerRunde` (Aufgabe 2)
- Liefert: `Notizflaeche({ text, onText, gesperrt }: { text: string; onText: (text: string) => void; gesperrt: boolean })`:
  `<label>` „Notizen“ mit `<textarea maxLength={NOTIZ_LAENGE} readOnly={gesperrt}>`, Klassen wie heute.

Der Text liegt in `HandySpiel` als State mit der Runde als Schlüssel (`{ runde: string; text: string }`,
`runde = \`${stand.spiel}-${stand.runde?.nummer}\``), anderer Schlüssel heißt leerer Text, wie heute der `key`. `meinStand` bekommt
`notiert: stand.runde.nummer`, wenn online, Modus `normal`, Runde offen und `text.trim() !== ""`.

- [x] **Schritt 1: Fehlschlagende Tests schreiben**

- `meldet notiert erst bei Text`: online, Runde 3 offen; tippen „  “ → letzter gesendeter `spieler`-Stand ohne `notiert`;
  tippen „Queen“ → `notiert: 3`.
- `sperrt die Notizfläche in der Auflösung`: online, Stand mit `aufgeloest: true` → `getByLabelText("Notizen")` hat
  `readonly`.
- `leert und öffnet die Notizfläche in der neuen Runde`: danach Stand mit Runde 4 offen → Feld leer, ohne `readonly`.
- `bleibt lokal offen`: Stand ohne `online`, `aufgeloest: true` → kein `readonly`, kein `notiert`.

- [x] **Schritt 2: Tests laufen lassen, sie müssen fehlschlagen**

`npx vitest run __tests__/ui/handy-spiel.test.tsx`
Erwartet: FAIL bei den vier neuen Tests.

- [x] **Schritt 3: `Notizflaeche` anlegen, `HandySpiel` umstellen, Hook mit `an = stand.online === true && stand.buzzer === undefined` aufrufen**

Der Modus steht im `TischStand` nur als `buzzer` (gesetzt im Buzzer-Modus, `tischStand()`), daher diese Bedingung.

- [x] **Schritt 4: Tests laufen lassen, sie müssen bestehen**

`npx vitest run __tests__/ui/` Erwartet: PASS, auch die bisherigen Handy-Tests.

- [x] **Schritt 5: Prüfen und committen**

```bash
bash checks.sh
git add app/ui/notizflaeche.tsx app/ui/handy-spiel.tsx __tests__/ui/handy-spiel.test.tsx
git commit -m "Lock the note area once the round is revealed"
```

### Aufgabe 5: Liste in der Auflösung, Notizfläche des DJs

**Dateien:**
- Neu: `app/ui/notizen-liste.tsx`
- Ändern: `app/ui/tisch.tsx` (Prop und Platz nach Mock), `app/ui/handy-spiel.tsx` (Rückgabe des Hooks an `Tisch`),
  `app/ui/spiel-ansicht.tsx` (online: `Notizflaeche` unter `KarteAnsicht`, Hook, Liste an `Tisch`)
- Test: `__tests__/ui/handy-spiel.test.tsx`, `__tests__/ui/spiel-raum.test.tsx`

**Schnittstellen:**
- Nutzt: `Notiz` (Aufgabe 1), `useNotizenDerRunde` (Aufgabe 2), `Notizflaeche` (Aufgabe 4)
- Liefert: `NotizenListe({ notizen }: { notizen: readonly Notiz[] })`: `<section aria-label="Notizen der Runde">`, je
  Notiz Name und Text; ohne Notizen der Satz „Niemand hat etwas notiert.“ `Tisch` bekommt `notizen?: readonly Notiz[]`
  und zeigt die Liste nur, wenn gesetzt und die Runde aufgelöst ist.

Der DJ ruft den Hook mit `name = dj`, `spiel = spielId`, `an = online && spiel.modus === "normal"` auf. Sein Text wird bei
der Auflösung gesperrt wie am Handy.

- [x] **Schritt 1: Fehlschlagende Tests schreiben**

- Handy: `zeigt in der Auflösung die Notizen aller`: online, Auflösung, `nachrichtSchicken` mit Notiz von „Matthias“ →
  in „Notizen der Runde“ stehen „Matthias“ und „Queen“ sowie die eigene.
- Handy: `zeigt vor der Auflösung keine Liste`: Runde offen → `queryByRole("region", { name: "Notizen der Runde" })`
  ist `null`.
- DJ (`spiel-raum.test.tsx`): `DJ notiert online und sieht die Liste`: online, Rad drehen, in „Notizen“ „Queen“ tippen,
  „Lösung anzeigen“ → `gesendet` enthält die Notiz des DJs, Liste zeigt sie, Feld `readonly`.
- DJ: `DJ hat lokal keine Notizfläche`: Raum ohne `dj` → kein Feld „Notizen“.

- [x] **Schritt 2: Tests laufen lassen, sie müssen fehlschlagen**

`npx vitest run __tests__/ui/handy-spiel.test.tsx __tests__/ui/spiel-raum.test.tsx`
Erwartet: FAIL bei den vier neuen Tests.

- [x] **Schritt 3: `NotizenListe`, Prop in `Tisch`, Einbau in `HandySpiel` und `SpielAnsicht` nach dem Mock**

- [x] **Schritt 4: Tests laufen lassen, sie müssen bestehen**

`npx vitest run __tests__/ui/` Erwartet: PASS.

- [x] **Schritt 5: Prüfen und committen**

```bash
bash checks.sh
git add app/ui/notizen-liste.tsx app/ui/tisch.tsx app/ui/handy-spiel.tsx app/ui/spiel-ansicht.tsx __tests__/ui/
git commit -m "Show everyone's notes when the round is revealed"
```

### Aufgabe 6: Zeichen „notiert“ in der Spielerleiste

**Dateien:**
- Ändern: `lib/raum/spieler.ts` (`spielerleiste`), `app/ui/raum-kopf.tsx:305-316`
- Test: `__tests__/lib/raum/spieler.test.ts`, `__tests__/ui/raum-kopf.test.tsx`

**Schnittstellen:**
- Nutzt: `SpielerStand.notiert` (Aufgabe 1)
- Liefert: `spielerleiste(bekannt, anwesende, staende, spiel, runde: number | null)` mit `notiert: boolean` je Eintrag
  (verbunden, Stand im laufenden Spiel, `stand.notiert === runde`). In `raum-kopf.tsx` übergibt die Leiste
  (um Zeile 150) `stand?.runde?.nummer ?? null`, der Aufruf für die bekannten Namen (um Zeile 66) `null`. Die bisherigen
  Tests in `spieler.test.ts` bekommen das fünfte Argument `null`.

- [x] **Schritt 1: Fehlschlagende Tests schreiben**

- `notiert gilt nur für die laufende Runde`: Stand mit `notiert: 3`, `runde` 3 → `true`, `runde` 4 → `false`, Spieler
  nicht verbunden → `false`.
- `raum-kopf.test.tsx`: `zeigt, wer notiert hat`: Stand von Anna mit `notiert` der laufenden Runde →
  `getByRole("img", { name: "Anna hat notiert" })`; der Text der Zeile bleibt „Anna 2“.

- [x] **Schritt 2: Tests laufen lassen, sie müssen fehlschlagen**

`npx vitest run __tests__/lib/raum/spieler.test.ts __tests__/ui/raum-kopf.test.tsx`
Erwartet: FAIL bei den zwei neuen Tests.

- [x] **Schritt 3: `spielerleiste` erweitern, im `<li>` ein Stift-Zeichen als `<svg role="img" aria-label="… hat notiert">` ohne Text**

- [x] **Schritt 4: Tests laufen lassen, sie müssen bestehen**

Gleicher Befehl, erwartet: PASS.

- [x] **Schritt 5: Prüfen und committen**

```bash
bash checks.sh
git add lib/raum/spieler.ts app/ui/raum-kopf.tsx __tests__/lib/raum/spieler.test.ts __tests__/ui/raum-kopf.test.tsx
git commit -m "Show who has noted something in the player bar"
```

### Aufgabe 7: Browser-Test im echten Raum, Doku

**Dateien:**
- Ändern: `e2e/online.spec.ts`, `e2e/hilfen/raum.ts`
- Neu: `docs/adr/0016-notiztext-erst-bei-der-aufloesung.md`
- Ändern: `docs/Glossar.md` (Notizfläche: auch beim DJ online, in der Auflösung gesperrt und für alle sichtbar),
  `docs/adr/0008-online-modus-mit-ton-vom-dj.md` (Verweis auf ADR 0016),
  `docs/plaene/2026-10-26-online-spielen.md` (Teil 2 verweist auf diesen Plan), `docs/tools/Playwright.md` (neuer Test)

**Schnittstellen:**
- Nutzt: alles aus Aufgabe 1 bis 6
- Liefert: `Spieler.notieren(text: string)` und `Spieler.mitlesen(): string` in `e2e/hilfen/raum.ts`. `mitlesen` liefert
  alle WebSocket-Rahmen, die Supabase dem Bot seit dem Beitritt geschickt hat, als einen Text. Mitgeschrieben in der
  vorhandenen `routeWebSocket`-Umleitung über `server.onMessage` (dann leitet Playwright nicht mehr selbst weiter).

- [x] **Schritt 1: Browser-Test schreiben**

Neuer Test in `e2e/online.spec.ts`, `Online-Raum: Notizen erst in der Auflösung`: DJ „Matthias“, Spieler Anna und Ben.
Rad drehen, Anna notiert „Queen“, der DJ notiert „Bohemian“. Der DJ sieht `Anna hat notiert`, nicht `Ben hat notiert`.
Vor „Lösung anzeigen“ enthält `ben.mitlesen()` weder „Queen“ noch „Bohemian“. Danach zeigen Anna, Ben und der DJ in
„Notizen der Runde“ beide Notizen, Annas Feld ist `readonly`. Keine Fehler im Browser.

- [x] **Schritt 2: Test laufen lassen**

`npx playwright test e2e/online.spec.ts --repeat-each=3` Erwartet: alle bestanden. Scheitert er, mit dem Skill
`fehler-diagnose` eingrenzen.

- [x] **Schritt 3: ADR 0016 nach `ADR-FORMAT.md` (Kontext, Entscheidung, Alternativen „laufend beim Tippen“ und „nur
  an den DJ“, Konsequenzen) und die übrige Doku**

- [x] **Schritt 4: Alles prüfen und committen**

```bash
bash checks.sh && npm run e2e
git add e2e/ docs/
git commit -m "Test notes in a real online room and record the decision"
```
