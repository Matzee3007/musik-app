// Notizen im Online-Modus (ADR 0008): Erst bei der Auflösung schickt jedes Gerät seinen Text, damit niemand vorher
// abschreibt oder danach ändert.
export type Notiz = {
  name: string;
  spiel: string;
  runde: number;
  text: string;
};

export const NOTIZ_LAENGE = 200;

// Nachrichten kommen von anderen Geräten: Form prüfen, bevor eine Notiz zählt.
export function istNotiz(wert: unknown): wert is Notiz {
  const n = wert as Notiz | null;
  return (
    typeof n?.name === "string" &&
    typeof n.spiel === "string" &&
    Number.isInteger(n.runde) &&
    n.runde > 0 &&
    typeof n.text === "string" &&
    n.text.trim() !== "" &&
    n.text.length <= NOTIZ_LAENGE
  );
}

function gleicheStelle(a: Notiz, b: Notiz): boolean {
  return a.name === b.name && a.spiel === b.spiel && a.runde === b.runde;
}

// Dieselbe Notiz kommt nach einer Anfrage oder einem Wiederbeitritt noch einmal: dann dasselbe Array, sonst
// rendert jede Wiederholung neu.
export function notizMerken(
  bisher: readonly Notiz[],
  neu: Notiz,
): readonly Notiz[] {
  const alt = bisher.find((n) => gleicheStelle(n, neu));
  if (!alt) return [...bisher, neu];
  if (alt.text === neu.text) return bisher;
  return bisher.map((n) => (n === alt ? neu : n));
}

export function notizenDerRunde(
  notizen: readonly Notiz[],
  spiel: string,
  runde: number,
): Notiz[] {
  return notizen.filter((n) => n.spiel === spiel && n.runde === runde);
}
