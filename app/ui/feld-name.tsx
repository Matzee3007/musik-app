import { KATEGORIEN, type KategorieId } from "@/lib/kategorien";

// In schmalen Feldern der Karte bricht das Wort nur hier um, mit Trennstrich.
const TRENNSTELLEN: Partial<Record<KategorieId, string>> = {
  interpret: "Inter\u00adpret",
  jahrzehnt: "Jahr\u00adzehnt",
};

export function kategorieVon(id: KategorieId) {
  return KATEGORIEN.find((k) => k.id === id)!;
}

export default function FeldName({ id }: { id: KategorieId }) {
  return <span>{TRENNSTELLEN[id] ?? kategorieVon(id).name}</span>;
}
