import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  Auswahl,
  Eingabe,
  HauptKnopf,
  NebenKnopf,
  Satz,
  Seite,
} from "@/app/ui/aktionsspalte";

afterEach(cleanup);

test("Seite zeigt Was jetzt? links und den Inhalt", () => {
  render(
    <Seite kontext="Neuer Raum" spalte={<Satz>Wähle einen Modus.</Satz>}>
      <p>Inhalt</p>
    </Seite>,
  );
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
    "Musik-Bingo",
  );
  expect(screen.getByText("Neuer Raum")).toBeDefined();
  const spalte = screen.getByRole("complementary", { name: "Was jetzt?" });
  expect(spalte.textContent).toContain("Was jetzt?");
  expect(spalte.textContent).toContain("Wähle einen Modus.");
  expect(screen.getByRole("main").textContent).toBe("Inhalt");
});

test("HauptKnopf trägt haupt-knopf, NebenKnopf nicht, beide melden Klicks", () => {
  const haupt = vi.fn();
  const neben = vi.fn();
  render(
    <>
      <HauptKnopf onClick={haupt}>Weiter</HauptKnopf>
      <NebenKnopf onClick={neben}>Raum schließen</NebenKnopf>
    </>,
  );
  const weiter = screen.getByRole("button", { name: "Weiter" });
  const schliessen = screen.getByRole("button", { name: "Raum schließen" });
  expect(weiter.classList.contains("haupt-knopf")).toBe(true);
  expect(schliessen.classList.contains("haupt-knopf")).toBe(false);
  fireEvent.click(weiter);
  fireEvent.click(schliessen);
  expect(haupt).toHaveBeenCalledOnce();
  expect(neben).toHaveBeenCalledOnce();
});

test("ein ausgeschalteter HauptKnopf meldet keinen Klick", () => {
  const haupt = vi.fn();
  render(
    <HauptKnopf onClick={haupt} disabled>
      Weiter
    </HauptKnopf>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Weiter" }));
  expect(haupt).not.toHaveBeenCalled();
});

test("Auswahl meldet gewählt über aria-pressed und zeigt Ausgewählt", () => {
  const klick = vi.fn();
  const { rerender } = render(
    <Auswahl
      titel="Klassisch"
      text="Alle raten gleichzeitig."
      gewaehlt={false}
      onClick={klick}
    />,
  );
  const karte = screen.getByRole("button", { name: /^Klassisch/ });
  expect(karte.getAttribute("aria-pressed")).toBe("false");
  expect(karte.textContent).toContain("Auswählen");
  fireEvent.click(karte);
  expect(klick).toHaveBeenCalledOnce();
  rerender(
    <Auswahl
      titel="Klassisch"
      text="Alle raten gleichzeitig."
      gewaehlt
      onClick={klick}
    />,
  );
  expect(karte.getAttribute("aria-pressed")).toBe("true");
  expect(karte.textContent).toContain("✓ Ausgewählt");
});

test("Eingabe ist über ihr Label erreichbar, meldet Text und Enter und ist auf 80 Zeichen begrenzt", () => {
  const onAendern = vi.fn();
  const onEnter = vi.fn();
  render(
    <Eingabe
      label="Dein Thema"
      wert="Rock"
      platzhalter="z. B. Rock der 80er"
      onAendern={onAendern}
      onEnter={onEnter}
    />,
  );
  const feld = screen.getByLabelText<HTMLInputElement>("Dein Thema");
  expect(feld.value).toBe("Rock");
  expect(feld.maxLength).toBe(80);
  fireEvent.change(feld, { target: { value: "Rock der 80er" } });
  expect(onAendern).toHaveBeenCalledWith("Rock der 80er");
  fireEvent.keyDown(feld, { key: "a" });
  expect(onEnter).not.toHaveBeenCalled();
  fireEvent.keyDown(feld, { key: "Enter" });
  expect(onEnter).toHaveBeenCalledTimes(1);
});
