"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import Knopf from "@/app/ui/knopf";
import { antwortTonSenden } from "@/lib/raum/antwort-ton";
import type { RaumKanal } from "@/lib/raum/kanal";

export default function BuzzerTonSenden({
  kanal,
  ich,
  spieler,
  strom,
  empfaenger,
  aufnehmen = false,
  onAudio,
}: {
  kanal: RaumKanal;
  ich: string;
  spieler: string;
  strom: MediaStream;
  empfaenger: readonly string[];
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

  return (
    <div className="grid w-full max-w-sm gap-2 text-center">
      <p role="status" className="text-sm text-licht/70">
        {aktiv
          ? "Mikrofon an · die Gruppe hört mit"
          : "Antwort gesendet · KI prüft"}
      </p>
      {aktiv && <Knopf onClick={antwortBeenden}>Antwort beenden</Knopf>}
    </div>
  );
}
