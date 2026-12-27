"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import HandySpiel from "@/app/ui/handy-spiel";
import Handy, { HandyFeld } from "@/app/ui/handy";
import Meldung from "@/app/ui/meldung";
import { raumCodeLesen } from "@/lib/raum/code";
import { supabaseRaumKanal, type KanalOeffnen } from "@/lib/raum/kanal";
import {
  handyRaumLaden,
  handyRaumLoeschen,
  handyRaumSpeichern,
  tabSchluessel,
} from "@/lib/raum/speicher";
import {
  nameLesen,
  nameVergeben,
  tischDa,
  type Anwesend,
} from "@/lib/raum/spieler";
import { supabaseKonfiguriert } from "@/lib/supabase";

type Zustand =
  | { art: "verbinde" }
  | { art: "kein-tisch" }
  | { art: "name" }
  | { art: "drin"; name: string }
  | { art: "geschlossen" }
  | { art: "verlassen" }
  | { art: "fehler"; text: string };

// Der Raum am Handy: Name eingeben, beitreten, dann spielen (HandySpiel).
export default function HandyRaum({
  code,
  kanalOeffnen = supabaseRaumKanal,
}: {
  code: string;
  kanalOeffnen?: KanalOeffnen;
}) {
  const raumCode = raumCodeLesen(code);
  const supabase = supabaseKonfiguriert();
  // Nur im Browser: Die Tab-Kennung liegt im sessionStorage, den es auf dem Server nicht gibt.
  const kanal = useMemo(
    () =>
      raumCode && supabase && typeof window !== "undefined"
        ? kanalOeffnen(raumCode, tabSchluessel())
        : null,
    [raumCode, supabase, kanalOeffnen],
  );
  const [zustand, setZustand] = useState<Zustand>({ art: "verbinde" });
  const [anwesende, setAnwesende] = useState<Anwesend[]>([]);
  const [eingabe, setEingabe] = useState("");
  // Unter dem Namensfeld: "Name schon vergeben" oder ein Fehler beim Beitreten.
  const [meldung, setMeldung] = useState<string | null>(null);

  useEffect(() => {
    if (!kanal || !raumCode) return;
    const k = kanal;
    const c = raumCode;
    // Erst mit Tisch geht es weiter, und zwar sobald er da ist, nicht nur beim ersten Abgleich.
    let weiter = false;
    function neueAnwesende(anwesende: Anwesend[]) {
      setAnwesende(anwesende);
      if (weiter) return;
      if (!tischDa(anwesende)) {
        setZustand({ art: "kein-tisch" });
        return;
      }
      weiter = true;
      // Nach dem Neuladen gleich wieder hinein, ohne Namensabfrage.
      const gemerkt = handyRaumLaden(c);
      if (!gemerkt) {
        setZustand({ art: "name" });
        return;
      }
      // Erst danach "drin": So steht das Handy in Presence, bevor HandySpiel nach dem Stand fragt.
      k.anmelden({
        schluessel: tabSchluessel(),
        rolle: "spieler",
        name: gemerkt.name,
      })
        .then(() => setZustand({ art: "drin", name: gemerkt.name }))
        .catch((e: Error) => setZustand({ art: "fehler", text: e.message }));
    }
    const anwesendeAb = kanal.beiAnwesenden(neueAnwesende);
    const nachrichtAb = kanal.beiNachricht((nachricht) => {
      if (nachricht.art !== "geschlossen") return;
      handyRaumLoeschen();
      kanal.trennen();
      setZustand({ art: "geschlossen" });
    });
    kanal
      .verbinden()
      .then(neueAnwesende)
      .catch((e: Error) => setZustand({ art: "fehler", text: e.message }));
    return () => {
      anwesendeAb();
      nachrichtAb();
    };
  }, [kanal, raumCode]);

  if (!raumCode) {
    return (
      <Hinweis titel="Hier ist kein Raum">
        <Meldung>Ungültiger Raum-Code.</Meldung>
      </Hinweis>
    );
  }
  if (!supabase) {
    return (
      <Hinweis titel="Hier ist kein Raum">
        <Meldung>Supabase ist hier nicht eingerichtet.</Meldung>
      </Hinweis>
    );
  }

  const name = nameLesen(eingabe);

  async function beitreten() {
    if (!kanal || !name) return;
    const ich = tabSchluessel();
    if (nameVergeben(anwesende, name, ich)) {
      setMeldung("Name schon vergeben");
      return;
    }
    try {
      await kanal.anmelden({ schluessel: ich, rolle: "spieler", name });
    } catch (e) {
      setMeldung((e as Error).message);
      return;
    }
    handyRaumSpeichern({ code: raumCode!, name });
    setZustand({ art: "drin", name });
  }

  function verlassen() {
    handyRaumLoeschen();
    kanal?.trennen();
    setZustand({ art: "verlassen" });
  }

  switch (zustand.art) {
    case "verbinde":
      return (
        <Handy code={raumCode}>
          <HandyFeld titel="Einen Moment" art="aus">
            Die Verbindung zum Raum wird aufgebaut.
          </HandyFeld>
        </Handy>
      );
    case "kein-tisch":
      return (
        <Hinweis
          code={raumCode}
          titel="Kein Tisch da"
          satz="Sobald der Tisch verbunden ist, geht es hier weiter."
        >
          <Meldung>Kein Tisch mit dem Code {raumCode}. Code prüfen.</Meldung>
        </Hinweis>
      );
    case "fehler":
      return (
        <Hinweis
          code={raumCode}
          titel="Keine Verbindung"
          satz="Lade die Seite neu, um es noch einmal zu versuchen."
        >
          <Meldung>{zustand.text}</Meldung>
        </Hinweis>
      );
    case "geschlossen":
      return (
        <Hinweis
          code={raumCode}
          titel="Raum geschlossen"
          satz="Der DJ hat den Raum beendet. Bis zum nächsten Mal!"
        />
      );
    case "verlassen":
      return (
        <Hinweis
          code={raumCode}
          titel="Du bist draußen"
          satz="Zum Weiterspielen lädst du die Seite neu und gibst deinen Namen ein."
        />
      );
    case "drin":
      return (
        kanal && (
          <HandySpiel
            code={raumCode}
            name={zustand.name}
            kanal={kanal}
            anwesende={anwesende}
            onVerlassen={verlassen}
          />
        )
      );
    case "name":
      return (
        <Handy code={raumCode}>
          <HandyFeld titel="Hör hin. Rate. Hak ab." art="aus">
            Gib deinen Namen ein. Die anderen sehen ihn am Tisch.
          </HandyFeld>
          <form
            className="beitritt"
            onSubmit={(e) => {
              e.preventDefault();
              void beitreten();
            }}
          >
            <div className="feld">
              <label htmlFor="name">Dein Name</label>
              <input
                id="name"
                autoComplete="off"
                value={eingabe}
                onChange={(e) => {
                  setEingabe(e.target.value);
                  setMeldung(null);
                }}
              />
            </div>
            {meldung && <Meldung>{meldung}</Meldung>}
            <button
              type="submit"
              className="haupt haupt-knopf"
              disabled={!name}
            >
              Beitreten
            </button>
            <p>
              Am Tisch läuft ein Song, ein Rad wählt die Kategorie. Wer richtig
              liegt, hakt auf diesem Handy ein Feld ab. Fünf in einer Reihe:
              Bingo.
            </p>
          </form>
        </Handy>
      );
  }
}

// Eine Ansicht ohne Spiel: was los ist und der Weg zurück.
function Hinweis({
  code,
  titel,
  satz = "Prüfe den Link oder gib den Code auf der Startseite ein.",
  children,
}: {
  code?: string;
  titel: string;
  satz?: string;
  children?: React.ReactNode;
}) {
  return (
    <Handy code={code}>
      <HandyFeld titel={titel} art="aus">
        {satz}
      </HandyFeld>
      {children}
      <div className="beitritt">
        <Link className="link" href="/">
          Zur Startseite
        </Link>
      </div>
    </Handy>
  );
}
