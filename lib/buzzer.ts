export type BuzzerUrteil = "richtig" | "falsch" | "strittig";

export type BuzzerStand = {
  // rad: Das Rad dreht noch, der Buzzer ist zu.
  phase: "rad" | "laeuft" | "antwort" | "strittig" | "aufgeloest" | "beendet";
  spielzeitMs: number;
  antworter: string | null;
  gewinner: string | null;
};

export const BUZZER_SPIELZEIT_MS = 30_000;

export function buzzerStarten(): BuzzerStand {
  return {
    phase: "laeuft",
    spielzeitMs: 0,
    antworter: null,
    gewinner: null,
  };
}

// Neue Runde: Der Buzzer öffnet erst, wenn das Rad steht und der Song startet.
export function buzzerWarten(): BuzzerStand {
  return { ...buzzerStarten(), phase: "rad" };
}

export function buzzerOeffnen(stand: BuzzerStand): BuzzerStand {
  return stand.phase === "rad" ? { ...stand, phase: "laeuft" } : stand;
}

export function buzzerDruecken(
  stand: BuzzerStand,
  spieler: string,
): BuzzerStand {
  if (stand.phase !== "laeuft" || stand.spielzeitMs >= BUZZER_SPIELZEIT_MS)
    return stand;
  return { ...stand, phase: "antwort", antworter: spieler };
}

export function antwortBewerten(
  stand: BuzzerStand,
  urteil: BuzzerUrteil,
): BuzzerStand {
  if (stand.phase !== "antwort" || !stand.antworter) return stand;
  if (urteil === "richtig") {
    return {
      ...stand,
      phase: "aufgeloest",
      gewinner: stand.antworter,
      antworter: null,
    };
  }
  if (urteil === "strittig") return { ...stand, phase: "strittig" };
  return {
    ...stand,
    phase: stand.spielzeitMs >= BUZZER_SPIELZEIT_MS ? "beendet" : "laeuft",
    antworter: null,
  };
}

export function gruppeEntscheidet(
  stand: BuzzerStand,
  richtig: boolean,
): BuzzerStand {
  if (stand.phase !== "strittig" || !stand.antworter) return stand;
  return antwortBewerten(
    { ...stand, phase: "antwort" },
    richtig ? "richtig" : "falsch",
  );
}

export function spielzeitFortschreiben(
  stand: BuzzerStand,
  vergangenMs: number,
): BuzzerStand {
  if (stand.phase !== "laeuft" || vergangenMs <= 0) return stand;
  const spielzeitMs = Math.min(
    BUZZER_SPIELZEIT_MS,
    stand.spielzeitMs + vergangenMs,
  );
  return {
    ...stand,
    spielzeitMs,
    phase: spielzeitMs === BUZZER_SPIELZEIT_MS ? "beendet" : "laeuft",
  };
}

export function loesungManuellAnzeigen(stand: BuzzerStand): BuzzerStand {
  if (stand.phase === "aufgeloest") return stand;
  return {
    ...stand,
    phase: "aufgeloest",
    antworter: null,
    gewinner: null,
  };
}

export function istBuzzerStand(wert: unknown): wert is BuzzerStand {
  const s = wert as BuzzerStand | null;
  return (
    (s?.phase === "rad" ||
      s?.phase === "laeuft" ||
      s?.phase === "antwort" ||
      s?.phase === "strittig" ||
      s?.phase === "aufgeloest" ||
      s?.phase === "beendet") &&
    typeof s.spielzeitMs === "number" &&
    (s.antworter === null || typeof s.antworter === "string") &&
    (s.gewinner === null || typeof s.gewinner === "string")
  );
}
