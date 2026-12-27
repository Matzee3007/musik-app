import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import Musikspur from "@/app/ui/musikspur";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const vergehen = (ms: number) => act(() => vi.advanceTimersByTime(ms));

test("zählt den Ausschnitt mit und bleibt beim Anhalten stehen", () => {
  const { rerender } = render(<Musikspur laeuft dauerMs={30_000} />);
  expect(screen.getByText("0:00 von 0:30")).toBeDefined();
  vergehen(14_000);
  expect(screen.getByText("Song läuft")).toBeDefined();
  expect(screen.getByText("0:14 von 0:30")).toBeDefined();
  rerender(<Musikspur laeuft={false} dauerMs={30_000} />);
  vergehen(5_000);
  expect(screen.getByText("Song angehalten")).toBeDefined();
  expect(screen.getByText("0:14 von 0:30")).toBeDefined();
});

test("am Ende heißt es „Song beendet“", () => {
  const { rerender } = render(<Musikspur laeuft dauerMs={15_000} />);
  vergehen(15_000);
  rerender(<Musikspur laeuft={false} dauerMs={15_000} />);
  expect(screen.getByText("Song beendet")).toBeDefined();
  expect(screen.getByText("0:15 von 0:15")).toBeDefined();
});

test("ohne festes Ende steht keine Zeit da", () => {
  render(<Musikspur laeuft dauerMs={null} />);
  expect(screen.getByText("Song läuft")).toBeDefined();
  expect(screen.queryByText(/ von /)).toBeNull();
});

test("mit Buzzer zeigt sie die Zeit des Spiels", () => {
  render(<Musikspur laeuft dauerMs={30_000} vergangenMs={12_900} />);
  vergehen(5_000);
  expect(screen.getByText("0:12 von 0:30")).toBeDefined();
});
