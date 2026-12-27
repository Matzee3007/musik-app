"use client";

import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import Meldung from "@/app/ui/meldung";
import Studio from "@/app/ui/studio";
import type { TischRaumStand } from "@/app/ui/use-tisch-raum";

// Raum-Seite (ADR 0019): links Code und Spieler, rechts die Regie (Playlist oder Themenliste), unten Stand und
// Hauptaktion. Ohne raum (kein Supabase) bleibt links nur ein Hinweis.
export default function RaumSeite({
  raum,
  regie,
  tafel,
  themaseite = false,
  fuss,
  menue,
}: {
  raum?: { code: string; dj?: string } & Pick<
    TischRaumStand,
    "spieler" | "fehler"
  >;
  regie?: React.ReactNode;
  // Statt Raum und Regie über die ganze Breite.
  tafel?: React.ReactNode;
  // Größere Schrift und Abstände für die Themenliste.
  themaseite?: boolean;
  fuss: React.ReactNode;
  menue?: React.ReactNode;
}) {
  return (
    <Studio licht="neutral">
      <div className="seite an">
        <header className="kopf raster">
          <div className="marke d">Musik-Bingo</div>
          <div className="runde">Neues Spiel</div>
          {menue}
        </header>
        <main className="raster">
          {tafel ? (
            <section className="buehne ganz">
              <div className="schirm" />
              {tafel}
              {raum?.fehler && (
                <div className="raum-fehler">
                  <Meldung>{raum.fehler}</Meldung>
                </div>
              )}
            </section>
          ) : (
            <>
              <section className="buehne" aria-label="Raum">
                <div className="schirm" />
                {raum ? (
                  <Raum {...raum} />
                ) : (
                  <div className="lade">
                    <p className="wie">
                      Supabase ist hier nicht eingerichtet, gespielt wird ohne
                      Raum.
                    </p>
                  </div>
                )}
              </section>
              <div className={themaseite ? "regie themaseite" : "regie"}>
                {regie}
              </div>
            </>
          )}
        </main>
        <footer className="fuss raster">{fuss}</footer>
      </div>
    </Studio>
  );
}

function Raum({
  code,
  dj,
  spieler,
  fehler,
}: NonNullable<Parameters<typeof RaumSeite>[0]["raum"]>) {
  const [kopiert, setKopiert] = useState(false);
  const online = dj !== undefined;
  const alle = [...(online ? [{ name: dj, verbunden: true }] : []), ...spieler];
  const da = alle.filter((s) => s.verbunden).length;
  const adresse = `${window.location.origin}/raum/${code}`;

  async function kopieren() {
    try {
      await navigator.clipboard.writeText(adresse);
      setKopiert(true);
    } catch {
      // Ohne Erlaubnis kopiert der DJ die Adresse daneben von Hand.
    }
  }

  return (
    <div className={alle.length > 5 ? "lade acht-da" : "lade"}>
      <div>
        <div className="oben">
          <div>
            <div className="was">Raum-Code</div>
            <div className="code d">{code}</div>
          </div>
          {!online && (
            <QRCodeSVG
              value={adresse}
              title={`QR-Code für Raum ${code}`}
              marginSize={2}
              className="qr"
            />
          )}
        </div>
        {online ? (
          <>
            <p className="wie">Schick den Link an alle, die mitspielen.</p>
            <div className="adresse">
              <span>{adresse.replace(/^https?:\/\//, "")}</span>
              <button type="button" className="neben" onClick={kopieren}>
                {kopiert ? "Kopiert" : "Link kopieren"}
              </button>
            </div>
          </>
        ) : (
          <p className="wie">
            QR-Code mit dem Handy scannen oder auf {window.location.host} den
            Code eingeben.
          </p>
        )}
        {fehler && <Meldung>{fehler}</Meldung>}
      </div>
      <div className="da" aria-live="polite">
        <h2>
          {da === 0
            ? "Noch niemand da"
            : da === 1
              ? "Einer ist da"
              : `${da} sind da`}
        </h2>
        <ul>
          {alle.map((s) => (
            <li
              key={s.name}
              className="neu"
              aria-disabled={s.verbunden ? undefined : true}
            >
              {s.name}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
