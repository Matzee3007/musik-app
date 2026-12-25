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
import { Inhalt, NebenKnopf, Satz, Spalte } from "@/app/ui/aktionsspalte";

// Farben des QR-Codes aus den Tokens licht und grund (app/globals.css): dunkel auf hell bleibt er lesbar.
// QRCodeSVG braucht Farbwerte, keine Klassen.
const QR_HELL = "#ffffff";
const QR_DUNKEL = "#131313";

// Der Raum am Tisch: Code und QR-Code zum Beitreten, die Spieler und "Raum schließen". In der Lobby als ganzer Screen
// mit Spalte und Inhalt (Plan 2026-12-22-redesign-aktionsspalte), ab der Playlist als Schublade unter der Spalte (ADR 0013). Beim Wechsel bleibt die Komponente stehen, der Kanal bleibt verbunden.
export default function RaumKopf({
  code,
  kanal,
  stand,
  onGeschlossen,
  dj,
  ansicht = "schublade",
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
      const bekannt = spielerleiste(
        raum.bekannt,
        anwesende,
        {},
        null,
        null,
      ).map((s) => s.name);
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
    stand?.runde?.nummer ?? null,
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
      className="inline-flex min-h-11 items-center text-signal underline outline-fokus focus-visible:outline-3 focus-visible:outline-offset-3"
      onClick={schliessen}
    >
      Raum schließen
    </button>
  );

  if (ansicht === "lobby") {
    const verbunden = spieler.filter((s) => s.verbunden).length;
    return (
      <>
        <Spalte>
          <Satz>
            Zeig den Code deinen Freunden. Wenn alle da sind, wähle die
            Playlist.
          </Satz>
          {aktion}
          {fehler && <p className="text-signal">{fehler}</p>}
          <NebenKnopf onClick={schliessen}>Raum schließen</NebenKnopf>
          <p className="border-t border-linie pt-3.5 text-[15px] text-gedaempft">
            {spieler.length === 0
              ? "Noch niemand verbunden"
              : `${verbunden} von ${spieler.length} Spielern verbunden`}
          </p>
        </Spalte>
        <Inhalt>
          <section
            aria-label="Lobby"
            className="grid gap-7 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-12"
          >
            <div className="grid content-start gap-5">
              <p
                aria-label={`Raum-Code ${code}`}
                className="font-schild text-[120px] leading-[0.9] tracking-[4px] md:text-[180px]"
              >
                {code}
              </p>
              <div className="flex items-center gap-5">
                <div className="w-[132px] flex-none [&>svg]:h-auto [&>svg]:w-full">
                  {qrCode}
                </div>
                <p className="max-w-[30ch] text-licht/85">
                  {dj !== undefined
                    ? `Link schicken: ${adresse}`
                    : `QR-Code scannen oder ${window.location.host} öffnen und den Code eingeben.`}
                </p>
              </div>
            </div>
            <div>
              <h3 id="lobby-spieler" className="mb-3 text-xl font-bold">
                Spieler
              </h3>
              {spieler.length === 0 ? (
                <p className="text-gedaempft">
                  Noch niemand im Raum. Code oder QR zeigen.
                </p>
              ) : (
                <ul aria-labelledby="lobby-spieler" className="grid gap-2">
                  {spieler.map((s) => (
                    <li
                      key={s.name}
                      aria-disabled={s.verbunden ? undefined : true}
                      className="group flex items-center justify-between gap-4 rounded-xl border border-linie px-4 py-3"
                    >
                      <span className="text-xl font-bold group-aria-disabled:text-gedaempft group-aria-disabled:line-through">
                        {s.name}
                      </span>
                      <span
                        className={
                          s.verbunden ? "text-verbunden" : "text-gedaempft"
                        }
                      >
                        {s.verbunden ? "● verbunden" : "○ getrennt"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </Inhalt>
      </>
    );
  }

  function umschalten() {
    raumSichtbarSpeichern(!sichtbar);
    setSichtbar(!sichtbar);
  }

  // Ab md unter der Spalte „Was jetzt?“, schmaler unter dem Inhalt.
  return (
    <div className="grid content-start justify-items-start gap-3 px-5 pb-6 md:col-start-1 md:row-start-2 md:px-7">
      <button
        aria-expanded={sichtbar}
        aria-controls={sichtbar ? "raum" : undefined}
        aria-label={sichtbar ? "Raum ausblenden" : `Raum ${code} zeigen`}
        title={sichtbar ? "Raum ausblenden" : "Raum zeigen"}
        onClick={umschalten}
        className="flex h-11 min-w-11 items-center justify-center gap-2 rounded-[10px] border-2 border-rand px-2.5 outline-fokus focus-visible:outline-3 focus-visible:outline-offset-3"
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
          <span className="font-schild text-xl tracking-wider">{code}</span>
        )}
      </button>
      {/* Ausgeblendet steht ein Fehler unter dem Knopf, sonst bemerkte der DJ nicht, dass die Handys nichts mehr hören. */}
      {!sichtbar && fehler && (
        <p className="text-left text-sm text-signal">{fehler}</p>
      )}
      {sichtbar && (
        <section
          id="raum"
          aria-label="Raum"
          className="grid w-full gap-3 rounded-xl border border-linie bg-grund p-4"
        >
          {/* Kompakt, damit Spalte und Raum zusammen im Spiel auf einen Laptop passen. */}
          <div className="flex items-center justify-between gap-3">
            <p className="font-schild text-5xl tracking-wider">{code}</p>
            <div className="w-20 flex-none [&>svg]:h-auto [&>svg]:w-full">
              {qrCode}
            </div>
          </div>
          {fehler && <p className="text-sm text-signal">{fehler}</p>}
          {/* "Anna 3" bleibt ein Text, die Browser-Tests suchen die Zeile so. */}
          <ul className="flex flex-wrap gap-1.5">
            {spieler.map((s) => (
              <li
                key={s.name}
                aria-disabled={s.verbunden ? undefined : true}
                className="inline-flex items-center gap-1.5 rounded-lg border border-linie px-2.5 py-1 font-medium aria-disabled:text-gedaempft aria-disabled:line-through"
              >
                {s.abgehakt === null ? s.name : `${s.name} ${s.abgehakt}`}
                {/* Online vor der Auflösung: hat etwas notiert, ohne den Text (Mock C). */}
                {s.notiert && (
                  <svg
                    role="img"
                    aria-label={`${s.name} hat notiert`}
                    viewBox="0 0 24 24"
                    className="size-[15px] flex-none"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M4 20l1-5L16.5 3.5a2.1 2.1 0 0 1 3 0l1 1a2.1 2.1 0 0 1 0 3L9 19z" />
                    <path d="M14 6l4 4" />
                  </svg>
                )}
              </li>
            ))}
          </ul>
          {schliessenKnopf}
        </section>
      )}
    </div>
  );
}
