import { expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import Page from "../app/page";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

test("Startseite zeigt Schlagzeile und „Demo ohne Spotify“", async () => {
  // Ohne Supabase wie in den Vorschauen: Startseite mit Schlagzeile und Demo.
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  render(<Page />);
  // Start zeichnet erst, nachdem ein Effekt den Speicher gelesen hat.
  expect(
    await screen.findByRole("heading", {
      level: 1,
      name: "Bingo mit euren Songs",
    }),
  ).toBeDefined();
  expect(
    await screen.findByRole("button", { name: "Demo ohne Spotify" }),
  ).toBeDefined();
  vi.unstubAllEnvs();
});
