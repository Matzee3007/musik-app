"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { RaumKanal } from "@/lib/raum/kanal";
import { antwortTonEmpfangen } from "@/lib/raum/antwort-ton";

// So lange darf es dauern, bis der Ton des Antworters ankommt, samt Frage nach dem Mikrofon.
const TON_FRIST_MS = 10_000;

export default function BuzzerTonEmpfang({
  kanal,
  ich,
  antworter,
  aufnehmen = false,
  onAudio,
  onKeinTon,
}: {
  kanal: RaumKanal;
  ich: string;
  antworter: string;
  aufnehmen?: boolean;
  onAudio?: (audio: Blob) => void;
  // Es kommt kein Ton an: Mikrofon verweigert oder keine Verbindung.
  onKeinTon?: () => void;
}) {
  const [strom, setStrom] = useState<MediaStream | null>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const audioEmpfangen = useEffectEvent((audio: Blob) => onAudio?.(audio));
  const keinTon = useEffectEvent(() => onKeinTon?.());

  useEffect(() => {
    const frist = setTimeout(() => keinTon(), TON_FRIST_MS);
    const ende = antwortTonEmpfangen(
      kanal,
      ich,
      () => antworter,
      (_name, neu) => {
        setStrom(neu);
      },
      undefined,
      undefined,
      (zustand) => {
        if (zustand !== "connected" && zustand !== "failed") return;
        clearTimeout(frist);
        if (zustand === "failed") keinTon();
      },
    );
    return () => {
      clearTimeout(frist);
      ende();
    };
  }, [kanal, ich, antworter]);

  useEffect(() => {
    const element = audio.current;
    if (!element) return;
    element.srcObject = strom;
    if (strom) element.play().catch(() => {});
  }, [strom]);

  useEffect(() => {
    if (!strom || !aufnehmen) return;
    if (typeof MediaRecorder === "undefined") return;
    const recorder = new MediaRecorder(strom);
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: recorder.mimeType });
      if (blob.size > 0) audioEmpfangen(blob);
    };
    const spur = strom.getAudioTracks()[0];
    const stoppen = () => {
      if (recorder.state !== "inactive") recorder.stop();
    };
    spur?.addEventListener("ended", stoppen);
    recorder.start();
    return () => {
      spur?.removeEventListener("ended", stoppen);
      stoppen();
    };
  }, [strom, aufnehmen]);

  return <audio ref={audio} autoPlay aria-label="Antwort des Spielers" />;
}
