"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { useReducedMotion } from "framer-motion";
import Link from "next/link";
import { FRAGMENTS, type Station } from "../lib/station";
import { useSound } from "./SoundProvider";
import { EchoGame } from "./EchoGame";
import { primeEchoAudio } from "../lib/echo-audio";
import {
  DETENT,
  DIAL_MAX,
  DIAL_MIN,
  LOCK_MHZ,
  beatHz,
  dialAngle,
  dialStart,
  isLocked,
  snapMhz,
} from "../lib/tune";

const TICKS = 25;
const GLYPHS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789#%*+/";
const RESOLVE_MS = 1320;

function useQuiet() {
  const reduced = useReducedMotion();
  const [calm, setCalm] = useState(false);

  useEffect(() => {
    const sync = () => setCalm(document.documentElement.dataset.calm === "1");
    sync();
    window.addEventListener("deadair-calm", sync);
    return () => window.removeEventListener("deadair-calm", sync);
  }, []);

  return Boolean(reduced) || calm;
}

function ResolveLine({ text }: { text: string }) {
  const quiet = useQuiet();
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (quiet) return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      setElapsed(now - start);
      if (now - start < RESOLVE_MS) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [quiet, text]);

  if (quiet) return text;

  return (
    <span className={elapsed < 460 ? "resolve is-torn" : "resolve"} data-resolve={elapsed < RESOLVE_MS ? "live" : "set"}>
      {[...text].map((char, index) => {
        const lockAt = 30 + (index / Math.max(1, text.length)) * 1000 + ((index * 47) % 110);
        const set = char === " " || elapsed >= lockAt;
        const glyph = set ? char : GLYPHS[(Math.floor(elapsed / 48) + index * 5) % GLYPHS.length];
        return (
          <span key={index} className={set ? "glyph is-set" : "glyph"}>
            {char === " " ? "\u00A0" : glyph}
          </span>
        );
      })}
    </span>
  );
}

export function FineTune({
  station,
  forceLock,
  onMhz,
  onSettle,
}: {
  station: Station;
  forceLock: boolean;
  onMhz: (mhz: number) => void;
  onSettle: () => void;
}) {
  const fragment = FRAGMENTS[station.fragmentIndex] ?? FRAGMENTS[0];
  const knobRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ angle: number; mhz: number } | null>(null);
  const heard = useRef(forceLock);
  const [mhz, setMhz] = useState(() => (forceLock ? LOCK_MHZ : dialStart(station.x)));
  const [down, setDown] = useState(false);
  const [over, setOver] = useState(false);
  const [keyed, setKeyed] = useState(false);
  const [pointered, setPointered] = useState(false);
  const [released, setReleased] = useState(forceLock);
  const [visible, setVisible] = useState(forceLock);
  const [echo, setEcho] = useState(false);
  const { muted } = useSound();

  const locked = isLocked(mhz);
  const engaged = down || over || (keyed && !pointered);
  const gap = beatHz(mhz) * 7;

  useEffect(() => {
    if (!forceLock) return;
    heard.current = true;
    setMhz(LOCK_MHZ);
  }, [forceLock]);

  useEffect(() => {
    setVisible(Boolean(forceLock || locked));
  }, [forceLock, locked]);

  useEffect(() => {
    if (forceLock) {
      setReleased(true);
      return;
    }
    if (released || !locked || engaged) return;
    const id = window.setTimeout(() => setReleased(true), 200);
    return () => window.clearTimeout(id);
  }, [forceLock, released, locked, engaged]);

  useEffect(() => {
    if (!heard.current) return;
    if (released && !forceLock) return;
    onMhz(mhz);
  }, [mhz, onMhz, released, forceLock]);

  useEffect(() => {
    if (!released) return;
    onSettle();
  }, [released, onSettle]);

  function step(steps: number) {
    if (released) return;
    heard.current = true;
    setMhz((current) => snapMhz(current + steps * DETENT));
  }

  function pointerAngle(event: PointerEvent) {
    const rect = knobRef.current?.getBoundingClientRect();
    if (!rect) return 0;
    return Math.atan2(event.clientY - (rect.top + rect.height / 2), event.clientX - (rect.left + rect.width / 2));
  }

  function onKey(event: KeyboardEvent) {
    const key = event.key;
    if (key === "ArrowRight" || key === "ArrowUp") {
      event.preventDefault();
      step(1);
    } else if (key === "ArrowLeft" || key === "ArrowDown") {
      event.preventDefault();
      step(-1);
    } else if (key === "PageUp") {
      event.preventDefault();
      step(10);
    } else if (key === "PageDown") {
      event.preventDefault();
      step(-10);
    } else if (key === "Home") {
      event.preventDefault();
      if (released) return;
      heard.current = true;
      setMhz(DIAL_MIN);
    } else if (key === "End") {
      event.preventDefault();
      if (released) return;
      heard.current = true;
      setMhz(DIAL_MAX);
    }
  }

  return (
    <div
      className={released ? "dial is-locked" : "dial"}
      onPointerEnter={() => setOver(true)}
      onPointerLeave={() => setOver(false)}
      onPointerDown={() => {
        setPointered(true);
        setDown(true);
      }}
      onPointerUp={() => setDown(false)}
    >
      <div
        ref={knobRef}
        className="dial-knob"
        role="slider"
        tabIndex={0}
        aria-label="Fine tune"
        aria-valuemin={Math.round(DIAL_MIN * 10)}
        aria-valuemax={Math.round(DIAL_MAX * 10)}
        aria-valuenow={Math.round(mhz * 10)}
        aria-valuetext={
          locked ? `${mhz.toFixed(1)} megahertz, locked` : `${mhz.toFixed(1)} megahertz, target 40.4`
        }
        onKeyDown={onKey}
        onFocus={() => setKeyed(true)}
        onBlur={() => setKeyed(false)}
        onPointerDown={(event) => {
          if (released) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { angle: pointerAngle(event), mhz };
        }}
        onPointerMove={(event) => {
          if (released || !drag.current || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
          let delta = pointerAngle(event) - drag.current.angle;
          if (delta > Math.PI) delta -= Math.PI * 2;
          if (delta < -Math.PI) delta += Math.PI * 2;
          const steps = Math.round(delta / (Math.PI / 24));
          heard.current = true;
          setMhz(snapMhz(drag.current.mhz + steps * DETENT));
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
      >
        <svg className="dial-ticks" viewBox="0 0 100 100" aria-hidden="true">
          {Array.from({ length: TICKS }, (_, index) => {
            const deg = -135 + (index / (TICKS - 1)) * 270;
            const rad = (deg * Math.PI) / 180;
            const inner = index % 6 === 0 ? 32 : 38;
            const mark = Math.abs(deg) < 1;
            return (
              <line
                key={deg}
                x1={50 + Math.sin(rad) * inner}
                y1={50 - Math.cos(rad) * inner}
                x2={50 + Math.sin(rad) * 46}
                y2={50 - Math.cos(rad) * 46}
                stroke={mark ? "var(--phosphor)" : "var(--ink-dim)"}
                strokeWidth={mark ? 1.6 : 1}
              />
            );
          })}
        </svg>
        <span className="dial-rotor" style={{ transform: `rotate(${dialAngle(mhz)}deg)` }}>
          <span className="dial-needle" />
        </span>
      </div>

      <div className="dial-read">
        <p className="dial-mhz">
          {mhz.toFixed(1)}
          <span>MHz · target 40.4</span>
        </p>
        <div className="beat-pair" aria-hidden="true">
          <i style={{ transform: `translateX(${-gap}px)` }} />
          <i style={{ transform: `translateX(${gap}px)` }} />
        </div>
        <p className="beat-label">{locked ? "Beat 0" : `Beat ${beatHz(mhz).toFixed(1)}`}</p>
        <p className="dial-help">Fix the tower to the right frequency.</p>
        <div className="dial-after">
          <p className="transmission dial-sizer" aria-hidden="true">
          {[...fragment].map((char, index) => (
            <span key={index} className="glyph is-set">{char === " " ? "\u00A0" : char}</span>
          ))}
        </p>
          <p className={visible ? "transmission is-live" : "transmission is-resolving"} aria-hidden="true">
            {visible ? <ResolveLine text={fragment} /> : null}
          </p>
        </div>
        <div className="dial-after">
          <div className="final dial-sizer" aria-hidden="true">
            <p>That was the last thing on this frequency.</p>
            <div className="final-row">
              <span className="home-button">Go ahead</span>
              <span className="home-button">Back to the main broadcast</span>
            </div>
          </div>
          {visible ? (
            <div className="final">
              <p className="is-arriving">That was the last thing on this frequency.</p>
              <div className="final-row">
                <button
                  type="button"
                  className="home-button"
                  onClick={() => {
                    primeEchoAudio(muted);
                    setEcho(true);
                  }}
                >
                  Go ahead
                </button>
                <Link className="home-button" href="/">
                  Back to the main broadcast
                </Link>
              </div>
            </div>
          ) : null}
        </div>
        <p className="sr-only" aria-live="polite">
          {visible ? `Locked at 40.4 megahertz. ${fragment}` : ""}
        </p>
      </div>
      {echo ? <EchoGame muted={muted} onExit={() => setEcho(false)} /> : null}
    </div>
  );
}