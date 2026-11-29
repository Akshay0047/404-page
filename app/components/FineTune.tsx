"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import Link from "next/link";
import { useReducedMotion } from "framer-motion";
import { ButtonStatic } from "./CursorField";
import { FRAGMENTS, type Station } from "../lib/station";
import {
  DETENT,
  DIAL_MAX,
  DIAL_MIN,
  LOCK_MHZ,
  beatHz,
  dialAngle,
  dialStart,
  isLocked,
  letterCount,
  resolveText,
  snapMhz,
} from "../lib/tune";

const TICKS = 25;

export function FineTune({
  station,
  forceLock,
  onMhz,
}: {
  station: Station;
  forceLock: boolean;
  onMhz: (mhz: number) => void;
}) {
  const reducedMotion = useReducedMotion();
  const fragment = FRAGMENTS[station.fragmentIndex] ?? FRAGMENTS[0];
  const total = letterCount(fragment);
  const knobRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ angle: number; mhz: number } | null>(null);
  const [mhz, setMhz] = useState(() => (forceLock ? LOCK_MHZ : dialStart(station.x)));
  const [settled, setSettled] = useState(() => (forceLock ? total : 0));

  const locked = isLocked(mhz);
  const done = locked && settled >= total;
  const shown = locked ? resolveText(fragment, settled) : "";
  const gap = beatHz(mhz) * 7;

  useEffect(() => {
    onMhz(mhz);
  }, [mhz, onMhz]);

  useEffect(() => {
    if (!forceLock) return;
    setMhz(LOCK_MHZ);
    setSettled(total);
  }, [forceLock, total]);

  useEffect(() => {
    if (!locked || forceLock) return;
    if (reducedMotion !== false) {
      if (reducedMotion === true) setSettled(total);
      return;
    }
    let count = 0;
    const id = window.setInterval(() => {
      count += 1;
      setSettled(count);
      if (count >= total) window.clearInterval(id);
    }, 45);
    return () => window.clearInterval(id);
  }, [locked, forceLock, reducedMotion, total]);

  function step(steps: number) {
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
      setMhz(DIAL_MIN);
    } else if (key === "End") {
      event.preventDefault();
      setMhz(DIAL_MAX);
    }
  }

  return (
    <div className={locked ? "dial is-locked" : "dial"}>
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
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { angle: pointerAngle(event), mhz };
        }}
        onPointerMove={(event) => {
          if (!drag.current || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
          let delta = pointerAngle(event) - drag.current.angle;
          if (delta > Math.PI) delta -= Math.PI * 2;
          if (delta < -Math.PI) delta += Math.PI * 2;
          const steps = Math.round(delta / (Math.PI / 24));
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
        <p className="dial-help">
          {locked
            ? "Locked at 40.4."
            : "Turn to 40.4. The two tones agree when the beat stops."}
        </p>
        {locked ? null : (
          <button className="tune" type="button" onClick={() => setMhz(LOCK_MHZ)}>
            Lock 40.4
          </button>
        )}
        {locked ? (
          <p className={done ? "transmission" : "transmission is-resolving"}>{shown}</p>
        ) : null}
        {done ? (
          <div className="final">
            <p>That was the last thing on this frequency.</p>
            <Link className="home-button" href="/" data-cursor="calm">
              <ButtonStatic />
              <span className="control-label">Back to the main broadcast</span>
            </Link>
          </div>
        ) : null}
        <p className="sr-only" aria-live="polite">
          {done ? `Locked at 40.4 megahertz. ${fragment}` : ""}
        </p>
      </div>
    </div>
  );
}