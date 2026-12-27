// Der große Knopf am Handy: Wort und darunter, was gerade gilt.
export default function BuzzerKnopf({
  text = "Buzzern",
  hinweis,
  disabled = false,
  onClick,
}: {
  text?: string;
  hinweis: string;
  disabled?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      className="haupt haupt-knopf buzzer"
      disabled={disabled}
      onClick={onClick}
    >
      <span className={text.length > 8 ? "d lang" : "d"}>{text}</span>{" "}
      <small>{hinweis}</small>
    </button>
  );
}
