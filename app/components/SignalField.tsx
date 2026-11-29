"use client";

import { useEffect, useState } from "react";
import { useReducedMotion } from "framer-motion";

const SPOTS: Array<[number, number]> = [
  [7, 14],
  [24, 28],
  [46, 10],
  [68, 20],
  [86, 34],
  [14, 62],
  [38, 74],
  [72, 68],
];

export function SignalField() {
  const reducedMotion = useReducedMotion();
  const [held, setHeld] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    const sync = () => root.classList.toggle("signals-paused", document.hidden || held);
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      root.classList.remove("signals-paused");
    };
  }, [held]);

  return (
    <>
      <div className="signal-field" aria-hidden="true">
        {SPOTS.map(([left, top], index) => (
          <div
            key={`${left}-${top}`}
            className="dot-matrix-burst"
            style={{ left: `${left}%`, top: `${top}%`, ["--burst-delay" as string]: `${index * 0.18}s` }}
          >
            <i /><i /><i />
            <i /><i /><i />
            <i /><i /><i />
          </div>
        ))}
      </div>
      {reducedMotion ? null : (
        <button
          className="signal-hold"
          type="button"
          aria-pressed={held}
          onClick={() => setHeld((current) => !current)}
        >
          {held ? "Field is still" : "Pause the field"}
        </button>
      )}
    </>
  );
}