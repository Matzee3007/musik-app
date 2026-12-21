import { afterEach, expect, test } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import Fortschritt from "@/app/ui/fortschritt";

afterEach(cleanup);

test("Schritt 3 ist aktuell, 1 und 2 erledigt", () => {
  render(<Fortschritt schritt={3} />);
  const schritte = within(
    screen.getByRole("list", { name: "Fortschritt" }),
  ).getAllByRole("listitem");
  expect(schritte.map((s) => s.textContent)).toEqual([
    "Spotify, erledigt",
    "Modus, erledigt",
    "3Ort",
    "4Lobby",
    "5Playlist",
  ]);
  expect(schritte[2].getAttribute("aria-current")).toBe("step");
  expect(schritte.filter((s) => s.hasAttribute("aria-current"))).toHaveLength(
    1,
  );
});
