"use client";

import { useEffect } from "react";

const WAIT = 15000;
const BURST = 640;

export function PageGlitch() {
  useEffect(() => {
    const root = document.documentElement;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let waitTimer = 0;
    let burstTimer = 0;

    const quiet = () => reduced.matches || document.hidden || root.dataset.calm === "1";

    const stopBurst = () => {
      window.clearTimeout(burstTimer);
      root.classList.remove("is-glitching");
    };

    const arm = () => {
      window.clearTimeout(waitTimer);
      if (quiet()) return;
      waitTimer = window.setTimeout(fire, WAIT);
    };

    const fire = () => {
      if (quiet()) {
        arm();
        return;
      }
      const y = 12 + Math.random() * 70;
      root.style.setProperty("--glitch-y", `${y.toFixed(1)}%`);
      root.classList.add("is-glitching");
      burstTimer = window.setTimeout(() => {
        root.classList.remove("is-glitching");
        arm();
      }, BURST);
    };

    const pause = () => {
      window.clearTimeout(waitTimer);
      stopBurst();
      if (!quiet()) arm();
    };

    reduced.addEventListener("change", pause);
    document.addEventListener("visibilitychange", pause);
    window.addEventListener("deadair-calm", pause);
    arm();

    return () => {
      window.clearTimeout(waitTimer);
      stopBurst();
      reduced.removeEventListener("change", pause);
      document.removeEventListener("visibilitychange", pause);
      window.removeEventListener("deadair-calm", pause);
      root.style.removeProperty("--glitch-y");
    };
  }, []);

  return <div className="page-glitch" aria-hidden="true" />;
}
