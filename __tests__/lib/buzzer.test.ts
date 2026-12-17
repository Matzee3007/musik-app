import { describe, expect, test } from "vitest";
import {
  antwortBewerten,
  buzzerDruecken,
  buzzerStarten,
  gruppeEntscheidet,
  loesungManuellAnzeigen,
  spielzeitFortschreiben,
} from "@/lib/buzzer";

describe("Buzzer-Runde", () => {
  test("der erste Buzzer hält die Musikzeit an, bis die Antwort bewertet ist", () => {
    let stand = spielzeitFortschreiben(buzzerStarten(), 8_000);
    stand = buzzerDruecken(stand, "Mia");
    stand = spielzeitFortschreiben(stand, 10_000);

    expect(stand.spielzeitMs).toBe(8_000);
    expect(antwortBewerten(stand, "falsch")).toMatchObject({
      phase: "laeuft",
      antworter: null,
      spielzeitMs: 8_000,
    });
  });

  test("dieselbe Person darf nach einer falschen Antwort erneut buzzern", () => {
    const stand = antwortBewerten(
      buzzerDruecken(buzzerStarten(), "Mia"),
      "falsch",
    );

    expect(buzzerDruecken(stand, "Mia").antworter).toBe("Mia");
  });

  test("nur die richtige Antwort erzeugt einen Gewinner", () => {
    const stand = antwortBewerten(
      buzzerDruecken(buzzerStarten(), "Mia"),
      "richtig",
    );

    expect(stand).toMatchObject({ phase: "aufgeloest", gewinner: "Mia" });
    expect(buzzerDruecken(stand, "Noah")).toBe(stand);
  });

  test("die Gruppe entscheidet bei einem strittigen KI-Urteil", () => {
    const strittig = antwortBewerten(
      buzzerDruecken(buzzerStarten(), "Mia"),
      "strittig",
    );

    expect(strittig.phase).toBe("strittig");
    expect(gruppeEntscheidet(strittig, true)).toMatchObject({
      phase: "aufgeloest",
      gewinner: "Mia",
    });
  });

  test("nach insgesamt 30 Sekunden endet die Musik und die Lösung bleibt verborgen", () => {
    let stand = spielzeitFortschreiben(buzzerStarten(), 17_000);
    stand = spielzeitFortschreiben(stand, 20_000);

    expect(stand).toMatchObject({ phase: "beendet", spielzeitMs: 30_000 });
    expect(loesungManuellAnzeigen(stand)).toMatchObject({
      phase: "aufgeloest",
      gewinner: null,
    });
  });

  test("Spielzeit unter Antwort und Bewertung läuft nicht weiter", () => {
    const antwort = buzzerDruecken(buzzerStarten(), "Mia");
    expect(spielzeitFortschreiben(antwort, 30_000)).toBe(antwort);
    expect(antwortBewerten(antwort, "strittig").spielzeitMs).toBe(0);
  });
});
