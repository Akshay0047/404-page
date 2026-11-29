"use client";

import { useEffect, useState } from "react";
import { useReducedMotion } from "framer-motion";

const LINES = 11;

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
        {Array.from({ length: LINES }, (_, index) => (
          <span
            key={index}
            className="signal-line"
            style={{ animationDelay: `${index * 1.4}s` }}
          />
        ))}
      </div>
      {reducedMotion ? null : (
        <button
          className="signal-hold"
          type="button"
          aria-pressed={held}
          onClick={() => setHeld((current) => !current)}
        >
          {held ? "Let the field drift" : "Pause the field"}
        </button>
      )}
    </>
  );
}