"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { ReceiverAudio } from "../lib/receiver-audio";

type SoundApi = {
  live: boolean;
  muted: boolean;
  enable: () => void;
  toggleMute: () => void;
  setHunt: (proximity: number, x: number) => void;
  hold: () => void;
  setTune: (mhz: number | null) => void;
  setIdle: (level: number) => void;
  waveform: () => AnalyserNode | null;
  clack: () => void;
};

const SoundContext = createContext<SoundApi | null>(null);

export function useSound(): SoundApi {
  const value = useContext(SoundContext);
  if (!value) throw new Error("Sound is missing");
  return value;
}

export function SoundProvider({ children }: { children: React.ReactNode }) {
  const audio = useRef<ReceiverAudio | null>(null);
  const mutedRef = useRef(true);
  const [live, setLive] = useState(false);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    const bus = new ReceiverAudio();
    audio.current = bus;
    bus.setCalm(document.documentElement.dataset.calm === "1");
    bus.setMuted(mutedRef.current);
    const onCalm = (event: Event) => {
      bus.setCalm((event as CustomEvent<boolean>).detail === true);
    };
    const onPing = () => bus.ping();
    window.addEventListener("deadair-calm", onCalm);
    window.addEventListener("deadair-ping", onPing);
    return () => {
      window.removeEventListener("deadair-calm", onCalm);
      window.removeEventListener("deadair-ping", onPing);
      bus.dispose();
    };
  }, []);

  const enable = useCallback(() => {
    const bus = audio.current;
    if (!bus) return;
    bus.start();
    bus.setMuted(mutedRef.current);
    setLive(true);
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((current) => {
      const next = !current;
      mutedRef.current = next;
      audio.current?.setMuted(next);
      return next;
    });
  }, []);

  const setHunt = useCallback((proximity: number, x: number) => {
    audio.current?.setHunt(proximity, x);
  }, []);

  const hold = useCallback(() => {
    audio.current?.hold();
  }, []);

  const setTune = useCallback((mhz: number | null) => {
    audio.current?.setTune(mhz);
  }, []);

  const setIdle = useCallback((level: number) => {
    audio.current?.setIdle(level);
  }, []);

  const waveform = useCallback(() => audio.current?.waveform() ?? null, []);

  const clack = useCallback(() => {
    audio.current?.clack();
  }, []);

  const api = useMemo(
    () => ({ live, muted, enable, toggleMute, setHunt, hold, setTune, setIdle, waveform, clack }),
    [live, muted, enable, toggleMute, setHunt, hold, setTune, setIdle, waveform, clack],
  );

  return (
    <SoundContext.Provider value={api}>
      {children}
    </SoundContext.Provider>
  );
}
