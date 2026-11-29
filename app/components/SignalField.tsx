"use client";

import { useEffect } from "react";

const LINES = 11;

export function SignalField() {
  useEffect(() => {
    const root = document.documentElement;
    const sync = () => root.classList.toggle("signals-paused", document.hidden);
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      root.classList.remove("signals-paused");
    };
  }, []);

  return (
    <div className="signal-field" aria-hidden="true">
      {Array.from({ length: LINES }, (_, index) => (
        <span
          key={index}
          className="signal-line"
          style={{ animationDelay: `${index * 1.4}s` }}
        />
      ))}
    </div>
  );
}