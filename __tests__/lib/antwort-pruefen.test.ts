import { describe, expect, test } from "vitest";
import { textAntwortBewerten } from "@/lib/ki/antwort-pruefen";

describe("gesprochene Antwort bewerten", () => {
  test("gleiche Antwort trotz Großschreibung und Zeichensetzung ist richtig", () => {
    expect(textAntwortBewerten("don't stop me now!", "Don't Stop Me Now")).toBe(
      "richtig",
    );
  });

  test("Umlaute und Akzente entscheiden nicht über die Schreibweise", () => {
    expect(textAntwortBewerten("Beyoncé", "Beyonce")).toBe("richtig");
  });

  test("ähnliche Transkription wird der Gruppe zur Entscheidung vorgelegt", () => {
    expect(textAntwortBewerten("Bohime in Rhapsody", "Bohemian Rhapsody")).toBe(
      "strittig",
    );
  });

  test("eine klar abweichende Antwort ist falsch", () => {
    expect(textAntwortBewerten("Hotel California", "Bohemian Rhapsody")).toBe(
      "falsch",
    );
  });

  test("eine leere Transkription wird nicht als falsche Antwort gewertet", () => {
    expect(textAntwortBewerten("", "Bohemian Rhapsody")).toBe("strittig");
  });

  test("Jahr ±3 akzeptiert eine Jahreszahl innerhalb der Spanne", () => {
    expect(textAntwortBewerten("1975", "1972 bis 1978", "jahrPlusMinus3")).toBe(
      "richtig",
    );
  });

  test("Jahr ±3 akzeptiert beide Grenzen der Spanne", () => {
    expect(textAntwortBewerten("1972", "1972 bis 1978", "jahrPlusMinus3")).toBe(
      "richtig",
    );
    expect(textAntwortBewerten("1978", "1972 bis 1978", "jahrPlusMinus3")).toBe(
      "richtig",
    );
  });

  test("Jahr ±3 lehnt eine Jahreszahl außerhalb der Spanne ab", () => {
    expect(textAntwortBewerten("1980", "1972 bis 1978", "jahrPlusMinus3")).toBe(
      "falsch",
    );
  });

  test("Jahrzehnt akzeptiert die Kurzform ohne Jahrhundert", () => {
    expect(textAntwortBewerten("70er", "1970er", "jahrzehnt")).toBe("richtig");
  });

  test("Jahrzehnt lehnt ein anderes Jahrzehnt ab", () => {
    expect(textAntwortBewerten("80er", "1970er", "jahrzehnt")).toBe("falsch");
  });
});
