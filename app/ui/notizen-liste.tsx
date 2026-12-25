import type { Notiz } from "@/lib/raum/notizen";

// Die Notizen aller in der Auflösung (Plan 2026-12-25-notizen-in-der-aufloesung, Mock A1): eine Zeile je Person.
export default function NotizenListe({
  notizen,
}: {
  notizen: readonly Notiz[];
}) {
  return (
    <section aria-label="Notizen der Runde" className="grid gap-1 text-left">
      <h3 className="text-[15px] font-bold">Notizen der Runde</h3>
      {notizen.length === 0 ? (
        <p className="text-gedaempft">Niemand hat etwas notiert.</p>
      ) : (
        <ul>
          {notizen.map((n) => (
            <li
              key={n.name}
              className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-baseline gap-3 border-t border-linie py-1.5 first:border-t-0"
            >
              <span className="text-[15px] wrap-anywhere text-gedaempft">
                {n.name}
              </span>
              <span className="font-semibold wrap-anywhere">{n.text}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
