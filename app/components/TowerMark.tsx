"use client";

import { useEffect, useState } from "react";

type TowerMarkProps = {
  className?: string;
  burst?: boolean;
};

const RINGS = [0, 180, 360];
const GROW_MS = 1600;

export function TowerMark({ className, burst = false }: TowerMarkProps) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!burst) return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const next = Math.min(GROW_MS + RINGS[RINGS.length - 1], now - start);
      setElapsed(next);
      if (now - start < GROW_MS + RINGS[RINGS.length - 1]) {
        frame = requestAnimationFrame(tick);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [burst]);

  return (
    <svg
      className={className}
      viewBox="-8 -64 136 292"
      fill="none"
      overflow="visible"
      aria-hidden="true"
      focusable="false"
    >
      {burst
        ? RINGS.map((delay) => {
            const t = Math.max(0, Math.min(1, (elapsed - delay) / GROW_MS));
            return (
              <circle
                key={delay}
                cx="60"
                cy="8"
                r={6 + t * 50}
                fill="none"
                stroke="var(--ink)"
                strokeWidth="1.2"
                opacity={0.85 * (1 - t)}
              />
            );
          })
        : null}
      <g stroke="currentColor" strokeWidth="1.3" strokeLinejoin="miter">
        <path d="M14 214h92" />
        <path d="M32 214 54 36M88 214 66 36" />
        <path d="M36 188 84 168M36 168 82 148M38 148 80 128M42 108 76 88M46 68 72 52" />
        <path d="M82 188 38 168M78 148 42 128M74 88 48 68" />
        <path d="M50 32h20v8H50z" />
        <path d="M60 32V12" />
      </g>
      <circle className="beacon-lamp" cx="60" cy="8" r="4.2" />
    </svg>
  );
}