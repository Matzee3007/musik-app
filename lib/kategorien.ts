import type { Song } from "@/lib/song";

export type KategorieId =
  "titel" | "interpret" | "jahrzehnt" | "jahr" | "jahrPlusMinus3";

export type Kategorie = {
  id: KategorieId;
  name: string;
  farbe: string;
  // Steht beim Raten auf der Tafel, hinweis darunter.
  frage: string;
  hinweis?: string;
  // Was die Auflösung zur gedrehten Kategorie groß zeigt.
  loesung: (song: Song) => string;
};

export const KATEGORIEN: readonly Kategorie[] = [
  {
    id: "titel",
    name: "Titel",
    farbe: "#27c882",
    frage: "Wie heißt der Song?",
    loesung: (s) => s.titel,
  },
  {
    id: "interpret",
    name: "Interpret",
    farbe: "#ff5fa8",
    frage: "Wer singt oder spielt das?",
    loesung: (s) => s.interpret,
  },
  {
    id: "jahrzehnt",
    name: "Jahrzehnt",
    farbe: "#ffda3a",
    frage: "Aus welchem Jahrzehnt ist der Song?",
    loesung: (s) => `${Math.floor(s.jahr / 10) * 10}er`,
  },
  {
    id: "jahr",
    name: "Jahr",
    farbe: "#4aa3ff",
    frage: "In welchem Jahr erschien der Song?",
    loesung: (s) => `${s.jahr}`,
  },
  {
    id: "jahrPlusMinus3",
    name: "Jahr ±3",
    farbe: "#ff5a4a",
    frage: "In welchem Jahr erschien der Song?",
    hinweis: "Drei Jahre daneben zählen noch.",
    loesung: (s) => `${s.jahr - 3} bis ${s.jahr + 3}`,
  },
];
