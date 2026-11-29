"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { ReceiverAudio } from "../lib/receiver-audio";

type SoundApi = {
  live: boolean;
  muted: boolean;
  enable: () => void;
  toggleMute: () => void;
  setHunt: (proximity: number, x: number) => void;
  setTune: (mhz: number | null) => void;
  setIdle: (level: number) => void;
};

const SoundContext = createContext<SoundApi | null>(null);

export function useSound(): SoundApi {
  const value = useContext(SoundContext);
  if (!value) throw new Error("Sound is missing");
  return value;
}

export function SoundProvider({ children }: { children: React.ReactNode }) {
  const audio = useRef<ReceiverAudio | null>(null);
  const mutedRef = useRef(false);
  const [live, setLive] = useState(false);
  const [muted, setMuted] = useState(false);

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

  const setTune = useCallback((mhz: number | null) => {
    audio.current?.setTune(mhz);
  }, []);

  const setIdle = useCallback((level: number) => {
    audio.current?.setIdle(level);
  }, []);

  const api = useMemo(
    () => ({ live, muted, enable, toggleMute, setHunt, setTune, setIdle }),
    [live, muted, enable, toggleMute, setHunt, setTune, setIdle],
  );

  return (
    <SoundContext.Provider value={api}>
      {children}
      <div className="sound-dock">
        <button className="enable" type="button" aria-pressed={live} disabled={live} onClick={enable}>
          {live ? "Receiver on" : "Enable receiver"}
        </button>
        <button className="mute" type="button" aria-pressed={muted} onClick={toggleMute}>
          {muted ? "Unmute" : "Mute"}
        </button>
      </div>
    </SoundContext.Provider>
  );
}
