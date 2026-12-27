"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import BuzzerKnopf from "@/app/ui/buzzer-knopf";
import { HauptAktion } from "@/app/ui/fuss";
import { antwortTonSenden } from "@/lib/raum/antwort-ton";
import type { RaumKanal } from "@/lib/raum/kanal";

export default function BuzzerTonSenden({
  kanal,
  ich,
  spieler,
  strom,
  empfaenger,
  art,
  aufnehmen = false,
  onAudio,
}: {
  kanal: RaumKanal;
  ich: string;
  spieler: string;
  strom: MediaStream;
  empfaenger: readonly string[];
  // Wo der Knopf steht: großer Buzzer am Handy, Hauptaktion beim Online-Spieler, beim DJ neben seinen anderen Knöpfen.
  art: "handy" | "haupt" | "neben";
  aufnehmen?: boolean;
  onAudio?: (audio: Blob) => void;
}) {
  const [aktiv, setAktiv] = useState(true);
  const recorder = useRef<MediaRecorder | null>(null);
  // Nur die Empfänger vom Beginn der Antwort: Tritt jemand bei, bräche ein Neustart die Aufnahme ab.
  const [empfaengerBeimStart] = useState(empfaenger);
  const sendenBeenden = useRef<(() => void) | null>(null);
  const audioGesendet = useEffectEvent((audio: Blob) => onAudio?.(audio));

  useEffect(() => {
    const ende = antwortTonSenden(
      kanal,
      ich,
      spieler,
      strom,
      empfaengerBeimStart,
    );
    sendenBeenden.current = ende;
    if (!aufnehmen || typeof MediaRecorder === "undefined") return ende;
    const aufnahmeStrom = strom.clone();
    const aufnahme = new MediaRecorder(aufnahmeStrom);
    recorder.current = aufnahme;
    const teile: Blob[] = [];
    aufnahme.ondataavailable = (event) => {
      if (event.data.size > 0) teile.push(event.data);
    };
    aufnahme.onstop = () => {
      const audio = new Blob(teile, { type: aufnahme.mimeType });
      if (audio.size > 0) audioGesendet(audio);
    };
    aufnahme.start();
    return () => {
      ende();
      if (aufnahme.state !== "inactive") aufnahme.stop();
      aufnahmeStrom.getTracks().forEach((spur) => spur.stop());
      if (recorder.current === aufnahme) recorder.current = null;
    };
  }, [kanal, ich, spieler, strom, empfaengerBeimStart, aufnehmen]);

  function antwortBeenden() {
    setAktiv(false);
    if (recorder.current?.state !== "inactive") recorder.current?.stop();
    recorder.current?.stream.getTracks().forEach((spur) => spur.stop());
    strom.getTracks().forEach((spur) => spur.stop());
    // Der Empfänger merkt am gestoppten Mikrofon nichts, erst "ende" beendet seine Aufnahme.
    sendenBeenden.current?.();
  }

  if (art === "handy") {
    return aktiv ? (
      <BuzzerKnopf
        text="Antwort beenden"
        hinweis="Mikrofon an, die Gruppe hört mit"
        onClick={antwortBeenden}
      />
    ) : (
      <BuzzerKnopf hinweis={GESENDET} disabled />
    );
  }
  if (!aktiv) return <p className="stand-text">{GESENDET}</p>;
  return art === "haupt" ? (
    <HauptAktion onClick={antwortBeenden}>Antwort beenden</HauptAktion>
  ) : (
    <>
      <button type="button" className="neben" onClick={antwortBeenden}>
        Antwort beenden
      </button>
      <p>Mikrofon an, die Gruppe hört mit.</p>
    </>
  );
}

const GESENDET = "Antwort gesendet, die KI prüft";
