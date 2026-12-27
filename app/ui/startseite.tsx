"use client";

import { useState } from "react";
import RadAnsicht from "@/app/ui/rad-ansicht";
import Studio from "@/app/ui/studio";
import { raumCodeLesen } from "@/lib/raum/code";
import type { Spielart } from "@/lib/raum/spielart";

const ORTE: { online: boolean; name: string; text: string }[] = [
  {
    online: false,
    name: "Lokaler Modus",
    text: "Der Laptop spielt die Musik, jeder hat seine Karte auf dem Handy.",
  },
  {
    online: true,
    name: "Online-Modus",
    text: "Jeder spielt am eigenen Rechner und hört den Ton vom DJ.",
  },
];

const MODI: { modus: Spielart["modus"]; name: string; text: string }[] = [
  {
    modus: "normal",
    name: "Klassisches Bingo",
    text: "Alle raten. Wer richtig liegt, hakt ein Feld ab.",
  },
  {
    modus: "buzzer",
    name: "Buzzer-Modus",
    text: "Wer zuerst buzzert, antwortet laut. Nur wer richtig liegt, hakt ab.",
  },
];

// Startseite (ADR 0019): Modus und Ort stehen gleich hier zur Wahl, der Raum entsteht erst beim Eröffnen.
export default function Startseite({
  spielart,
  onSpielart,
  offenerRaum,
  angemeldet,
  anmeldenAus,
  themenlisteGeht,
  onEroeffnen,
  onZurueckInRaum,
  onDemo,
  onBeitreten,
  hinweis,
}: {
  // null: ohne Supabase gibt es keinen Raum, also weder Wahl noch Beitreten.
  spielart: Spielart | null;
  onSpielart: (spielart: Spielart) => void;
  // Der Raum bleibt im Hintergrund offen, da zählt, wer verbunden ist.
  offenerRaum?: { code: string; da: number };
  angemeldet: boolean;
  anmeldenAus: boolean;
  themenlisteGeht: boolean;
  onEroeffnen: () => void;
  onZurueckInRaum: () => void;
  onDemo: () => void;
  onBeitreten: (code: string) => void;
  hinweis?: React.ReactNode;
}) {
  const [codeEingabe, setCodeEingabe] = useState("");
  const code = raumCodeLesen(codeEingabe);

  return (
    <Studio licht="start">
      <div className="start s2">
        <header className="kopf raster">
          <div className="marke d">Musik-Bingo</div>
        </header>
        <div className="szene" aria-hidden>
          <RadAnsicht runde={null} links />
        </div>
        <main>
          <div className="einstieg">
            <div>
              <h1 className="d">Bingo mit euren Songs</h1>
              <p>
                Das Rad wählt die Kategorie, ein Song läuft, alle raten mit. Wer
                zuerst eine Reihe voll hat, gewinnt.
              </p>
            </div>
            <section className="eroeffnen" aria-label="Spiel eröffnen">
              {spielart && (
                <>
                  <fieldset>
                    <legend>Wo spielt ihr?</legend>
                    <div className="schalter">
                      {ORTE.map((o) => (
                        <label key={o.name}>
                          <input
                            type="radio"
                            name="ort"
                            checked={spielart.online === o.online}
                            onChange={() =>
                              onSpielart({ ...spielart, online: o.online })
                            }
                          />
                          <b className="d">{o.name}</b> <span>{o.text}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <fieldset>
                    <legend>Was spielt ihr?</legend>
                    <div className="schalter">
                      {MODI.map((m) => (
                        <label key={m.name}>
                          <input
                            type="radio"
                            name="modus"
                            checked={spielart.modus === m.modus}
                            onChange={() =>
                              onSpielart({ ...spielart, modus: m.modus })
                            }
                          />
                          <b className="d">{m.name}</b> <span>{m.text}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                </>
              )}
              <p className="songs">
                <b>Songs:</b>{" "}
                {themenlisteGeht
                  ? "eigene Spotify-Playlists oder eine Themenliste zu einem Thema wie „Rock der 80er“."
                  : "eigene Spotify-Playlists."}
              </p>
              {hinweis}
              <div className="los">
                {offenerRaum ? (
                  <>
                    <button
                      className="haupt haupt-knopf"
                      onClick={onZurueckInRaum}
                    >
                      Zurück in den Raum
                    </button>
                    <p>
                      Raum {offenerRaum.code} bleibt offen
                      {offenerRaum.da > 0 &&
                        (offenerRaum.da === 1
                          ? ", einer ist da"
                          : `, ${offenerRaum.da} sind da`)}
                      .
                    </p>
                  </>
                ) : (
                  <>
                    <button
                      className="haupt haupt-knopf"
                      disabled={anmeldenAus}
                      onClick={onEroeffnen}
                    >
                      {!spielart
                        ? "Mit Spotify anmelden"
                        : angemeldet
                          ? "Raum eröffnen"
                          : "Mit Spotify eröffnen"}
                    </button>
                    <div>
                      <button className="link" onClick={onDemo}>
                        Demo ohne Spotify
                      </button>
                      <p>Nur der DJ braucht Spotify Premium.</p>
                    </div>
                  </>
                )}
              </div>
            </section>
            {spielart ? (
              <form
                className="mit"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (code) onBeitreten(code);
                }}
              >
                <h2>Mitspielen</h2>
                {/* Kein maxLength: raumCodeLesen nimmt auch "EH MF" mit Leerzeichen. */}
                <input
                  aria-label="Raum-Code"
                  placeholder="Raum-Code"
                  autoComplete="off"
                  spellCheck={false}
                  value={codeEingabe}
                  onChange={(e) => setCodeEingabe(e.target.value)}
                />
                <button className="neben" disabled={!code}>
                  Beitreten
                </button>
              </form>
            ) : (
              <p>
                Supabase ist hier nicht eingerichtet, gespielt wird ohne Raum.
              </p>
            )}
          </div>
        </main>
      </div>
    </Studio>
  );
}
