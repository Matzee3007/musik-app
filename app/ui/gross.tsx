"use client";

import { useLayoutEffect, useRef } from "react";

// So groß, wie die Tafel es zulässt: die Kategorie beim Raten, die Lösung danach (aus dem Mock, einpassen()).
function einpassen(e: HTMLElement, frage: boolean, zeilen: number) {
  const tafel = e.closest<HTMLElement>(".buehne");
  const lage = e.closest<HTMLElement>(".lage");
  if (!tafel || !lage) return;
  const abstand = getComputedStyle(lage);
  const breite = tafel.clientWidth - 2 * parseFloat(abstand.paddingLeft);
  const hoehe = tafel.clientHeight;
  // Die Lösung mit allem darunter bleibt unter dem Farbband.
  const platz = hoehe * 0.79 - parseFloat(abstand.paddingBottom) - 16;
  const em =
    parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
  e.style.whiteSpace = zeilen === 1 ? "nowrap" : "normal";
  e.style.width = zeilen === 1 ? "max-content" : `${breite}px`;
  e.style.lineHeight = zeilen === 1 ? "" : "1.02";
  const passt = (groesse: number) => {
    e.style.fontSize = `${groesse}px`;
    return (
      e.offsetWidth <= breite + 1 &&
      e.scrollWidth <= breite + 1 &&
      e.offsetHeight <= groesse * zeilen * 1.2 + 4 &&
      (zeilen === 1 || e.offsetHeight <= hoehe * 0.4) &&
      (frage || e.parentElement!.offsetHeight <= platz)
    );
  };
  // Größte passende Schrift, durch Halbieren gesucht.
  let klein = 24;
  let gross = Math.floor(
    Math.min((frage ? 280 : 190) * em, hoehe * (frage ? 0.46 : 0.34)),
  );
  while (klein < gross) {
    const mitte = Math.ceil((klein + gross) / 2);
    if (passt(mitte)) klein = mitte;
    else gross = mitte - 1;
  }
  e.style.fontSize = `${klein}px`;
}

export function useEinpassen<T extends HTMLElement>(
  text: string,
  { frage = false, zeilen = 1 }: { frage?: boolean; zeilen?: number } = {},
) {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const e = ref.current;
    if (!e) return;
    const los = () => einpassen(e, frage, zeilen);
    los();
    // Erst mit der richtigen Schrift stimmt die Breite.
    let da = true;
    document.fonts?.ready.then(() => da && los());
    if (typeof ResizeObserver === "undefined") return () => void (da = false);
    const beobachter = new ResizeObserver(los);
    const tafel = e.closest(".buehne");
    if (tafel) beobachter.observe(tafel);
    // Auch was darunter steht, nimmt Platz weg: Notizen kommen nach und nach an.
    if (e.nextElementSibling) beobachter.observe(e.nextElementSibling);
    return () => {
      da = false;
      beobachter.disconnect();
    };
  }, [text, frage, zeilen]);
  return ref;
}

// Jahre rollen wie ein Zählwerk ein, alles andere kommt Wort für Wort hoch.
function Teile({ text }: { text: string }) {
  if (!/^\d{4}(er| bis \d{4})?$/.test(text)) {
    return text.split(" ").map((wort, i) => (
      <span key={i}>
        {i > 0 && " "}
        <span className="wort">
          <span style={{ "--i": i } as React.CSSProperties}>{wort}</span>
        </span>
      </span>
    ));
  }
  return (
    <span className="wert">
      {text.split("").map((zeichen, i) => {
        if (zeichen === " ") return " ";
        if (!/\d/.test(zeichen)) {
          return (
            <span key={i} className="z">
              <span>{zeichen}</span>
            </span>
          );
        }
        const n = 5 + (i % 4);
        return (
          <span key={i} className="z">
            <span
              className="spalte"
              style={{ "--n": n, "--i": i } as React.CSSProperties}
            >
              {Array.from({ length: n + 1 }, (_, j) => (
                <span key={j}>{(Number(zeichen) + 20 - n + j) % 10}</span>
              ))}
            </span>
          </span>
        );
      })}
    </span>
  );
}

export function GrosseLoesung({ text }: { text: string }) {
  const ref = useEinpassen<HTMLHeadingElement>(text, {
    zeilen: text.length > 14 ? 2 : 1,
  });
  return (
    <h2 ref={ref} className="gross d" aria-label={text}>
      <span aria-hidden>
        <Teile text={text} />
      </span>
    </h2>
  );
}

export function GrosseFrage({ text }: { text: string }) {
  const ref = useEinpassen<HTMLParagraphElement>(text, { frage: true });
  return (
    <p ref={ref} className="gross d" role="status">
      {text}
    </p>
  );
}

export function GrosserName({ text }: { text: string }) {
  const ref = useEinpassen<HTMLHeadingElement>(text);
  return (
    <h2 ref={ref} className="gross d">
      {text}
    </h2>
  );
}
