// Balken mit Text links und Wert rechts, z. B. „Jahre gesucht“ und „12 von 84“.
export default function Fortschritt({
  text,
  wert,
  stand,
}: {
  text: string;
  wert?: React.ReactNode;
  // Ohne Stand läuft der Balken hin und her: Wie lange es dauert, ist offen.
  stand?: { fertig: number; gesamt: number };
}) {
  return (
    <div className={stand ? "lied" : "lied sucht"}>
      <p>
        <span>{text}</span>
        <span>{wert ?? (stand && `${stand.fertig} von ${stand.gesamt}`)}</span>
      </p>
      <div
        className="balken"
        role="progressbar"
        aria-label={text}
        {...(stand && {
          "aria-valuenow": stand.fertig,
          "aria-valuemax": stand.gesamt,
        })}
      >
        <div
          style={
            stand && {
              transform: `scaleX(${stand.gesamt ? stand.fertig / stand.gesamt : 0})`,
            }
          }
        />
      </div>
    </div>
  );
}
