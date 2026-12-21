"use client";

import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import type { RaumKanal } from "@/lib/raum/kanal";
import {
  raumSichtbar,
  raumSichtbarSpeichern,
  tabSchluessel,
  tischRaumLaden,
  tischRaumLoeschen,
  tischRaumSpeichern,
} from "@/lib/raum/speicher";
import { spielerleiste, type Anwesend } from "@/lib/raum/spieler";
import type { SpielerStaende, TischStand } from "@/lib/raum/stand";
import type { SpielModus } from "@/lib/spiel";

// Farben des QR-Codes aus den Tokens licht und grund (app/globals.css): dunkel auf hell bleibt er lesbar.
// QRCodeSVG braucht Farbwerte, keine Klassen.
const QR_HELL = "#e3ece6";
const QR_DUNKEL = "#0c110f";

const SEITE: Record<SpielModus, string> = {
  normal: "Seite A, Klassisch",
  buzzer: "Seite B, Buzzer",
};

// Rillen der Platte von innen nach außen, zwischen Label (r 150) und Rand (r 218).
const RILLEN = Array.from({ length: 9 }, (_, i) => 156 + i * 7);

// Die Platte der Lobby: der Code auf dem runden Label, darunter Seite und Ort (Mock mock-final.html, Screen 4).
function Platte({
  code,
  modus,
  online,
}: {
  code: string;
  modus: SpielModus;
  online: boolean;
}) {
  const ort = online ? "Online" : "Am Tisch";
  return (
    <svg
      viewBox="0 0 440 440"
      role="img"
      aria-label={`Raum-Code ${code}, ${SEITE[modus]}, ${ort}`}
      className="block h-auto w-full"
    >
      <circle
        cx="220"
        cy="220"
        r="218"
        className="fill-flaeche stroke-akzent/50"
        strokeWidth="1.5"
      />
      {RILLEN.map((r) => (
        <circle
          key={r}
          cx="220"
          cy="220"
          r={r}
          className="fill-none stroke-licht/10"
        />
      ))}
      <circle cx="220" cy="220" r="150" className="fill-akzent" />
      <g className="fill-grund" textAnchor="middle">
        <text x="220" y="140" fontSize="27" fontWeight="500">
          Raum-Code
        </text>
        <text
          x="220"
          y="232"
          fontSize="80"
          fontWeight="600"
          letterSpacing="4"
          className="font-schild"
        >
          {code}
        </text>
        <circle cx="220" cy="264" r="6" />
        <text
          x="220"
          y="312"
          fontSize="29"
          fontWeight="500"
          className="font-ziffer"
        >
          {SEITE[modus]}
        </text>
        <text x="220" y="346" fontSize="27" fontWeight="500">
          {ort}
        </text>
      </g>
    </svg>
  );
}

// Der Raum am Tisch: Code und QR-Code zum Beitreten, die Spieler und "Raum schließen". In der Lobby als ganze Seite mit
// Platte, ab der Playlist als Schublade (ADR 0013). Beim Wechsel bleibt die Komponente stehen, der Kanal bleibt verbunden.
export default function RaumKopf({
  code,
  kanal,
  stand,
  onGeschlossen,
  dj,
  ansicht = "schublade",
  modus = "normal",
  aktion,
}: {
  code: string;
  kanal: RaumKanal;
  // Spielstand des Tischs, den die Handys per Nachricht bekommen (ADR 0006). null: noch kein Spiel.
  stand: TischStand | null;
  onGeschlossen: () => void;
  // Im Online-Raum der Name des DJs: Er trägt ihn in Presence, damit kein Spieler denselben nimmt.
  dj?: string;
  ansicht?: "schublade" | "lobby";
  modus?: SpielModus;
  // Hauptaktion der Lobby, z. B. "Playlist wählen".
  aktion?: React.ReactNode;
}) {
  const [liste, setListe] = useState<{
    bekannt: string[];
    anwesende: Anwesend[];
  }>(() => ({ bekannt: tischRaumLaden()?.bekannt ?? [], anwesende: [] }));
  // Je Spieler der zuletzt per Nachricht gemeldete Stand, für die Zahlen in der Leiste.
  const [staende, setStaende] = useState<SpielerStaende>({});
  const [fehler, setFehler] = useState<string | null>(null);
  const [verbunden, setVerbunden] = useState(false);
  // Ein Knopf blendet Code, QR-Code und Spieler aus, dann bleiben nur Rad und Runde. Erst nach dem Beitritt
  // gerendert, also nur im Browser: localStorage ist da.
  // Ohne gespeicherte Wahl am Handy zugeklappt, damit die Playlists oben stehen. Ohne matchMedia (Tests) offen.
  const [sichtbar, setSichtbar] = useState(() =>
    raumSichtbar(window.matchMedia?.("(min-width: 1024px)").matches ?? true),
  );

  useEffect(() => {
    // Wer einmal da war, bleibt in der Leiste, auch nach dem Neuladen des Tischs.
    function neueAnwesende(anwesende: Anwesend[]) {
      // Nach "Raum schließen" ist nichts mehr gespeichert, ein später Abgleich legt den Raum nicht neu an.
      const raum = tischRaumLaden();
      if (!raum) return;
      const bekannt = spielerleiste(raum.bekannt, anwesende, {}, null).map(
        (s) => s.name,
      );
      tischRaumSpeichern({ ...raum, bekannt });
      setListe({ bekannt, anwesende });
    }
    const anwesendeAb = kanal.beiAnwesenden(neueAnwesende);
    const nachrichtAb = kanal.beiNachricht((nachricht) => {
      if (nachricht.art !== "spieler") return;
      setStaende((alt) => ({ ...alt, [nachricht.name]: nachricht.stand }));
    });
    kanal
      .verbinden()
      .then((anwesende) => {
        neueAnwesende(anwesende);
        setVerbunden(true);
      })
      .catch((e: Error) => setFehler(e.message));
    return () => {
      anwesendeAb();
      nachrichtAb();
    };
  }, [code, kanal]);

  // Einmal per Presence anmelden, ohne Stand: Supabase erlaubt je Gerät nur 5 Änderungen in 30 Sekunden
  // (ADR 0006). Nach einem Wiederbeitritt meldet der Kanal den Tisch selbst neu an.
  useEffect(() => {
    if (!verbunden) return;
    kanal
      .anmelden({
        schluessel: tabSchluessel(),
        rolle: "tisch",
        ...(dj !== undefined && { name: dj }),
      })
      .catch((e: Error) => setFehler(e.message));
  }, [kanal, verbunden, dj]);

  // Nach dem Verbinden und jedem Wiederbeitritt die Handys nach ihrem Stand fragen.
  useEffect(() => {
    if (!verbunden) return;
    function fragen() {
      kanal
        .senden({ art: "anfrage" })
        .catch((e: Error) => setFehler(e.message));
    }
    fragen();
    return kanal.beiVerbunden(fragen);
  }, [kanal, verbunden]);

  // Jeden neuen Stand an alle schicken, auf Anfrage den aktuellen und nach einem Wiederbeitritt noch einmal:
  // Anfragen und Änderungen aus der Zeit ohne Verbindung sind verloren.
  useEffect(() => {
    if (!verbunden) return;
    function melden() {
      kanal
        .senden({ art: "tisch", stand })
        .then(() => setFehler(null))
        .catch((e: Error) => setFehler(e.message));
    }
    melden();
    const nachrichtAb = kanal.beiNachricht((nachricht) => {
      if (nachricht.art === "anfrage") melden();
    });
    const verbundenAb = kanal.beiVerbunden(melden);
    return () => {
      nachrichtAb();
      verbundenAb();
    };
  }, [kanal, verbunden, stand]);

  async function schliessen() {
    if (!window.confirm("Willst du den Raum wirklich schließen?")) return;
    // Erst wenn alle Bescheid wissen, sonst warten Handys in einem Raum ohne Tisch.
    try {
      await kanal.senden({ art: "geschlossen" });
    } catch (e) {
      setFehler((e as Error).message);
      return;
    }
    kanal.trennen();
    tischRaumLoeschen();
    onGeschlossen();
  }

  const spieler = spielerleiste(
    liste.bekannt,
    liste.anwesende,
    staende,
    stand?.spiel ?? null,
  );
  const adresse = `${window.location.origin}/raum/${code}`;
  const qrCode = (
    <QRCodeSVG
      value={adresse}
      title={`QR-Code für Raum ${code}`}
      size={160}
      marginSize={2}
      bgColor={QR_HELL}
      fgColor={QR_DUNKEL}
      className="rounded-lg"
    />
  );
  const schliessenKnopf = (
    <button
      className="text-signal underline outline-akzent focus-visible:outline-2 focus-visible:outline-offset-2"
      onClick={schliessen}
    >
      Raum schließen
    </button>
  );

  if (ansicht === "lobby") {
    const verbunden = spieler.filter((s) => s.verbunden).length;
    // Am Handy: Überschrift, Platte, Aktion, Spieler, QR-Code. Ab lg links Platte und QR-Code, rechts der Rest.
    return (
      <section
        aria-label="Lobby"
        className="grid w-full max-w-6xl gap-8 text-left [grid-template-areas:'kopf'_'platte'_'aktion'_'spieler'_'qr'] lg:grid-cols-[6fr_5fr] lg:gap-x-16 lg:[grid-template-areas:'platte_kopf'_'platte_spieler'_'platte_aktion'_'qr_.']"
      >
        <h2 className="font-schild text-[40px] leading-none font-semibold [grid-area:kopf] sm:text-[64px]">
          Der Raum ist offen
        </h2>
        <div className="w-full max-w-[200px] justify-self-center [grid-area:platte] lg:max-w-[440px] lg:justify-self-start">
          <Platte code={code} modus={modus} online={dj !== undefined} />
        </div>
        <div className="flex flex-col items-start gap-4 [grid-area:aktion]">
          {aktion}
          {fehler && <p className="text-sm text-signal">{fehler}</p>}
          {schliessenKnopf}
        </div>
        <div className="[grid-area:spieler]">
          <div className="mb-3 flex items-baseline justify-between gap-4">
            <h3
              id="lobby-spieler"
              className="font-schild text-2xl font-semibold"
            >
              Spieler
            </h3>
            {spieler.length > 0 && (
              <span className="text-licht/70">
                {verbunden} von {spieler.length} verbunden
              </span>
            )}
          </div>
          {spieler.length === 0 ? (
            <p className="text-licht/70">
              Noch niemand im Raum. Code oder QR zeigen.
            </p>
          ) : (
            <ol
              aria-labelledby="lobby-spieler"
              className="border-t border-licht/10"
            >
              {spieler.map((s, i) => (
                <li
                  key={s.name}
                  aria-disabled={s.verbunden ? undefined : true}
                  className="group flex items-baseline gap-6 border-b border-licht/10 py-3"
                >
                  <span className="w-8 font-ziffer text-xl text-licht/70">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="flex-1 text-lg font-semibold group-aria-disabled:text-licht/70 group-aria-disabled:line-through">
                    {s.name}
                  </span>
                  <span className="text-licht/70">
                    {s.verbunden ? "verbunden" : "getrennt"}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
        <div className="flex items-center gap-5 [grid-area:qr]">
          <div className="w-[120px] flex-none [&>svg]:h-auto [&>svg]:w-full">
            {qrCode}
          </div>
          <p className="max-w-[30ch] text-licht/85">
            {dj !== undefined
              ? `Link schicken: ${adresse}`
              : `QR-Code scannen oder ${window.location.host} öffnen und den Code eingeben.`}
          </p>
        </div>
      </section>
    );
  }

  function umschalten() {
    raumSichtbarSpeichern(!sichtbar);
    setSichtbar(!sichtbar);
  }

  // Der Knopf liegt immer oben links. Ab lg legt sich die Schublade über den Rand der Bühne, statt sie zu verschieben:
  // So bleiben Rad und Runde gleich groß, ob der Raum sichtbar ist oder nicht. Schmaler steht sie oben.
  return (
    <>
      <button
        aria-expanded={sichtbar}
        aria-controls={sichtbar ? "raum" : undefined}
        aria-label={sichtbar ? "Raum ausblenden" : `Raum ${code} zeigen`}
        title={sichtbar ? "Raum ausblenden" : "Raum zeigen"}
        onClick={umschalten}
        className="absolute top-0 left-0 z-20 flex h-10 min-w-10 items-center justify-center gap-2 rounded-full border border-akzent/50 bg-flaeche px-2.5 outline-akzent focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
          className="size-[18px]"
        >
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <line x1="9" y1="4" x2="9" y2="20" />
        </svg>
        {!sichtbar && (
          <span className="font-schild text-xl font-semibold tracking-wider text-akzent">
            {code}
          </span>
        )}
      </button>
      {/* Ausgeblendet steht ein Fehler unter dem Knopf, sonst bemerkte der DJ nicht, dass die Handys nichts mehr hören. */}
      {!sichtbar && fehler && (
        <p className="absolute top-12 left-0 z-20 max-w-64 text-left text-sm text-signal">
          {fehler}
        </p>
      )}
      {sichtbar && (
        <section
          id="raum"
          aria-label="Raum"
          className="flex w-full max-w-xs flex-col items-center gap-4 rounded-2xl bg-grund/95 px-4 pt-14 pb-5 shadow-[0_16px_40px_rgb(0_0_0/0.5)] ring-1 ring-akzent/25 lg:absolute lg:top-0 lg:left-0 lg:z-10 lg:w-64"
        >
          <p className="font-schild text-6xl tracking-wider text-akzent">
            {code}
          </p>
          {qrCode}
          {fehler && <p className="text-sm text-signal">{fehler}</p>}
          {/* "Anna 3" bleibt ein Text, die Browser-Tests suchen die Zeile so. */}
          <ul className="flex w-full flex-col gap-1.5">
            {spieler.map((s) => (
              <li
                key={s.name}
                aria-disabled={s.verbunden ? undefined : true}
                className="rounded-lg bg-flaeche px-4 py-2 text-lg font-semibold aria-disabled:opacity-40"
              >
                {s.abgehakt === null ? s.name : `${s.name} ${s.abgehakt}`}
              </li>
            ))}
          </ul>
          {schliessenKnopf}
        </section>
      )}
    </>
  );
}
