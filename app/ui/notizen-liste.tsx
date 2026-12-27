import type { Notiz } from "@/lib/raum/notizen";

// Die Notizen aller in der Auflösung (Plan 2026-12-25-notizen-in-der-aufloesung).
export default function NotizenListe({
  notizen,
}: {
  notizen: readonly Notiz[];
}) {
  return (
    <section aria-label="Notizen der Runde">
      {notizen.length === 0 ? (
        <p className="tu">Niemand hat etwas notiert.</p>
      ) : (
        <ul className="notizen">
          {notizen.map((n) => (
            <li key={n.name}>
              <span>{n.name}</span>
              <b>{n.text}</b>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
