export default function BuzzerKnopf({
  onClick,
  disabled = false,
  hinweis,
}: {
  onClick: () => void;
  disabled?: boolean;
  hinweis?: string;
}) {
  return (
    <button
      type="button"
      className="w-full rounded-full border-4 border-[#f1d38b] bg-[#caa253] px-8 py-7 text-center font-schild text-3xl font-bold tracking-widest text-grund shadow-[0_8px_24px_rgb(0_0_0/0.28)] outline-akzent transition enabled:active:scale-[0.98] focus-visible:outline-4 disabled:cursor-not-allowed disabled:opacity-45"
      disabled={disabled}
      onClick={onClick}
    >
      BUZZERN
      {hinweis && (
        <span className="mt-1 block font-sans text-sm font-semibold tracking-normal">
          {hinweis}
        </span>
      )}
    </button>
  );
}
