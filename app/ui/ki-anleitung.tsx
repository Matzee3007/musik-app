"use client";

import { useState } from "react";
import Fortschritt from "@/app/ui/fortschritt";
import Fuss, { HauptAktion } from "@/app/ui/fuss";
import Haken from "@/app/ui/haken";
import Meldung, { Warndreieck } from "@/app/ui/meldung";
import {
  kiPruefen,
  modellMerken,
  modellWaehlen,
  type KiStand,
} from "@/lib/themenliste/ki";

// Beim ersten Mal fragt Chrome nach dem lokalen Netz, der DJ braucht Zeit zum Lesen.
const FRIST_MS = 60_000;

const PRUEFUNG = {
  offen: "Noch nicht geprüft",
  prueft: "Wird gerade geprüft",
  "keine-verbindung": "Keine Verbindung",
  "modell-fehlt": "Verbunden, ein Modell fehlt",
  bereit: "Verbunden",
};

// Was die Prüfung über die vier Schritte verrät.
const LAGE = {
  offen: ["", "", "", ""],
  prueft: ["", "", "", ""],
  "keine-verbindung": ["warn", "", "warn", "warn"],
  "modell-fehlt": ["ok", "warn", "ok", ""],
  bereit: ["ok", "ok", "ok", "ok"],
};

// So richtet der DJ eine lokale KI für Themenlisten ein (ADR 0017, Mock 2026-12-27-themenliste-online, Variante B).
export default function KiAnleitung({
  start,
  onWeiter,
  onZurueck,
  zeigen,
  pruefen = () => kiPruefen(FRIST_MS),
}: {
  // Was die App schon weiß, wenn der DJ vom Eintrag kommt.
  start?: KiStand;
  onWeiter: (modell: string) => void;
  onZurueck: () => void;
  // Setzt Bühne und Fußleiste in die Raum-Seite.
  zeigen: (teile: {
    tafel: React.ReactNode;
    fuss: React.ReactNode;
  }) => React.ReactNode;
  // Tests setzen eine nachgebaute Prüfung ein.
  pruefen?: () => Promise<KiStand>;
}) {
  const [stand, setStand] = useState<
    KiStand | { art: "offen" } | { art: "prueft" }
  >(start ?? { art: "offen" });
  const [modell, setModell] = useState("");
  const [windows, setWindows] = useState(() =>
    navigator.userAgent.includes("Windows"),
  );
  const { art } = stand;
  const lage = LAGE[art];
  // Lokal darf jeder Browser zu Ollama. Von https aus geht es sicher nur mit Chrome und Verwandten, nur sie kennen
  // userAgentData.
  const andererBrowser =
    window.location.protocol === "https:" && !("userAgentData" in navigator);

  async function los() {
    setStand({ art: "prueft" });
    const neu = await pruefen();
    if (neu.art === "bereit") {
      const wahl = modellWaehlen(neu.modelle);
      setModell(wahl);
      modellMerken(wahl);
    }
    setStand(neu);
  }

  const programm = windows
    ? "in der Eingabeaufforderung (Windows-Taste, „cmd“ tippen, Enter)"
    : "im Terminal (Cmd und Leertaste, „Terminal“ tippen, Enter)";
  const freigabe = [
    windows ? "setx OLLAMA_ORIGINS" : "launchctl setenv OLLAMA_ORIGINS",
    `"${window.location.origin}"`,
  ];

  const schritte = [
    {
      titel: "Ollama installieren",
      frage: "Läuft Ollama?",
      text: "Ollama ist das Programm, in dem die KI läuft. Lade es herunter, installiere und öffne es.",
      tun: (
        <a
          className="neben"
          href="https://ollama.com/download"
          target="_blank"
          rel="noreferrer"
        >
          ollama.com öffnen
        </a>
      ),
    },
    stand.art === "bereit"
      ? {
          titel: "KI-Modell wählen",
          text: "Diese Modelle auf deinem Rechner passen. Du kannst jederzeit wechseln.",
          tun: (
            <select
              aria-label="KI-Modell"
              value={modell}
              onChange={(e) => {
                setModell(e.target.value);
                modellMerken(e.target.value);
              }}
            >
              {stand.modelle.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          ),
        }
      : {
          titel: "KI-Modell laden",
          frage: "Es fehlt ein passendes Modell.",
          text: `Such dir ein Modell mit dem Kennzeichen „tools“ aus und lade es ${programm}. Getestet ist zum Beispiel qwen3.5:9b.`,
          tun: (
            <div className="befehl">
              <code>
                ollama pull <i>modellname</i>
              </code>
              <a
                className="neben"
                href="https://ollama.com/search?c=tools"
                target="_blank"
                rel="noreferrer"
              >
                Modelle
              </a>
            </div>
          ),
        },
    {
      titel: "Diese Seite freigeben",
      frage: "Ist diese Seite freigegeben?",
      text: windows
        ? "Gib diese Zeile in der Eingabeaufforderung ein, einmal genügt. Beende dann Ollama (Symbol unten rechts in der Taskleiste, „Quit Ollama“) und öffne es neu."
        : "Gib diese Zeile im Terminal ein. Beende dann Ollama (Symbol oben in der Menüleiste, „Quit Ollama“) und öffne es neu. Nach jedem Neustart des Macs wiederholen.",
      tun: <Befehl key={freigabe[0]} teile={freigabe} />,
    },
    {
      titel: "Verbindung prüfen",
      frage: "Hast du in Chrome „Zulassen“ gewählt?",
      text:
        art === "keine-verbindung"
          ? "Abgelehnt? Klick links neben der Adresse auf das Symbol und erlaube den Zugriff."
          : "Klick unten auf den Knopf. Fragt Chrome nach Zugriff auf lokale Programme oder das lokale Netzwerk, wähl „Zulassen“.",
      tun: <p className="stand-ki">{PRUEFUNG[art]}</p>,
    },
  ];

  const links = {
    offen: andererBrowser ? (
      <Meldung>
        Andere Browser als Chrome sperren den Zugriff auf Ollama oft. Öffne die
        Seite am besten in Chrome.
      </Meldung>
    ) : (
      <p>Schritte 1 bis 3 erledigt? Dann prüf die Verbindung.</p>
    ),
    prueft: (
      <>
        <Fortschritt text="Verbindung wird geprüft" />
        <p>Fragt Chrome? Wähl „Zulassen“.</p>
      </>
    ),
    "keine-verbindung": (
      <Meldung>
        Keine Verbindung. Läuft Ollama (Schritt 1)? Ist die Seite freigegeben
        (Schritt 3)? Darf Chrome zugreifen?
      </Meldung>
    ),
    "modell-fehlt": (
      <Meldung>
        Ollama antwortet, aber kein Modell mit „tools“ ist geladen. Hol Schritt
        2 nach.
      </Meldung>
    ),
    bereit: (
      <p>Alles bereit. Als Nächstes nennst du das Thema für deine Liste.</p>
    ),
  };

  return zeigen({
    tafel: (
      <div className="lade anleitung">
        <header>
          <div>
            <h1 className="d">Playlists mit lokaler KI</h1>
            <p>
              Eine KI auf deinem Rechner stellt die Liste zusammen, kostenlos
              und ohne KI-Abo.
            </p>
            <p>
              Nötig: Mac oder Windows-PC, Chrome und einige GB freier
              Speicherplatz.
            </p>
          </div>
          <div className="schalter" role="radiogroup" aria-label="Dein Rechner">
            {["Mac", "Windows"].map((name) => (
              <label key={name}>
                <input
                  type="radio"
                  name="rechner"
                  checked={windows === (name === "Windows")}
                  onChange={() => setWindows(name === "Windows")}
                />
                {name}
              </label>
            ))}
          </div>
        </header>
        <ol>
          {schritte.map((s, i) => (
            <li key={i} className={lage[i]}>
              <span className="nr d">
                {lage[i] === "ok" ? (
                  <Haken />
                ) : lage[i] === "warn" ? (
                  <Warndreieck />
                ) : (
                  i + 1
                )}
              </span>
              <div>
                <h2>{lage[i] === "warn" ? s.frage : s.titel}</h2>
                <p>{s.text}</p>
              </div>
              <div>{s.tun}</div>
            </li>
          ))}
        </ol>
      </div>
    ),
    fuss: (
      <Fuss
        links={
          <>
            <button type="button" className="link" onClick={onZurueck}>
              Zurück zu den Playlists
            </button>
            {links[art]}
          </>
        }
        aktion={
          art === "bereit" ? (
            <HauptAktion onClick={() => onWeiter(modell)}>
              Thema eingeben
            </HauptAktion>
          ) : (
            <HauptAktion disabled={art === "prueft"} onClick={los}>
              {art === "keine-verbindung" || art === "modell-fehlt"
                ? "Nochmal prüfen"
                : art === "offen" && andererBrowser
                  ? "Trotzdem prüfen"
                  : "Verbindung prüfen"}
            </HauptAktion>
          )
        }
      />
    ),
  });
}

// Zeile fürs Terminal. Die Teile brechen nur zwischeneinander um.
function Befehl({ teile }: { teile: string[] }) {
  const [kopiert, setKopiert] = useState(false);

  async function kopieren() {
    try {
      await navigator.clipboard.writeText(teile.join(" "));
      setKopiert(true);
    } catch {
      // Ohne Erlaubnis kopiert der DJ die Zeile daneben von Hand.
    }
  }

  return (
    <div className="befehl">
      <code>
        <span>{teile[0]}</span> <span>{teile[1]}</span>
      </code>
      <button type="button" className="neben" onClick={kopieren}>
        {kopiert ? "Kopiert" : "Kopieren"}
      </button>
    </div>
  );
}
