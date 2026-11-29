"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useReducedMotion } from "framer-motion";
import { TowerMark } from "./TowerMark";

const CLIMB_MS = 1600;
const BURST_MS = 700;
const HOLD_MS = 1500;
const ARRIVE_MS = CLIMB_MS + BURST_MS;
const TOTAL_MS = ARRIVE_MS + HOLD_MS;

function valueAt(elapsed: number) {
  if (elapsed <= CLIMB_MS) {
    const t = elapsed / CLIMB_MS;
    const eased = 1 - (1 - t) * (1 - t);
    return eased * 100;
  }
  if (elapsed >= ARRIVE_MS) return 404;
  const t = (elapsed - CLIMB_MS) / BURST_MS;
  return 100 + t * 304;
}

function formatPath(pathname: string) {
  if (!pathname) return "this frequency";
  try {
    return decodeURIComponent(pathname);
  } catch {
    return pathname;
  }
}

export function DeadAir() {
  const pathname = usePathname();
  const reducedMotion = useReducedMotion();
  const [pathLabel, setPathLabel] = useState("this frequency");
  const [count, setCount] = useState(0);
  const [burst, setBurst] = useState(false);
  const [ready, setReady] = useState(false);
  const [live, setLive] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);
  const skipped = useRef(false);

  useEffect(() => {
    const fromWindow = formatPath(window.location.pathname);
    if (fromWindow && fromWindow !== "/_not-found") {
      setPathLabel(fromWindow);
      return;
    }
    if (pathname && pathname !== "/_not-found") {
      setPathLabel(formatPath(pathname));
    }
  }, [pathname]);

  useEffect(() => {
    const onVis = () => setTabHidden(document.hidden);
    onVis();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  useEffect(() => {
    if (reducedMotion === true) {
      setCount(404);
      setReady(true);
      return;
    }
    if (reducedMotion == null) return;

    let frame = 0;
    let elapsed = 0;
    let last = performance.now();

    const tick = (now: number) => {
      if (skipped.current) return;
      const delta = now - last;
      last = now;
      if (!document.hidden) {
        elapsed += Math.min(delta, 40);
        setCount(valueAt(elapsed));
        if (elapsed >= CLIMB_MS) setBurst(true);
        if (elapsed >= TOTAL_MS) {
          setCount(404);
          setReady(true);
          return;
        }
      }
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [reducedMotion]);

  const shown = Math.round(count);
  const over = shown > 100;
  const showPanel = ready;

  function skip() {
    if (skipped.current || ready) return;
    skipped.current = true;
    setCount(404);
    setBurst(true);
    window.setTimeout(() => setReady(true), HOLD_MS);
  }

  return (
    <div className={showPanel ? "stage is-ready" : "stage"}>
      <p className="sr-only" aria-live="polite">
        {showPanel
          ? "No signal. This frequency is 404."
          : "Locking onto a dead frequency."}
      </p>

      <div
        className={[
          "lock-on",
          burst ? "is-burst" : "",
          tabHidden ? "is-paused" : "",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        <div className="lock-on-tower">
          <TowerMark className="tower tower-lg" burst={burst} />
        </div>
        <div className="lock-on-read">
          <p className={over ? "counter is-over" : "counter"} aria-hidden="true">
            {shown}
          </p>
          <p className="lock-on-copy">
            Seeking {pathLabel}. Beacon up. If this frequency answers, it will
            be the last thing it says.
          </p>
          <button className="skip-lock" type="button" onClick={skip}>
            Skip lock-on
          </button>
        </div>
      </div>

      <section className="receiver-panel" aria-labelledby="dead-air-title">
        <div className="panel-tower">
          <TowerMark className="tower" />
        </div>
        <div className="panel-body">
          <p className="freq">
            00.0
            <span>MHz · carrier silent</span>
          </p>
          <h1 id="dead-air-title" className="headline">
            Nothing is broadcasting at {pathLabel}.
          </h1>
          <p className="explain">
            That address went off air at 04:04 and has not come back. The page
            you wanted is gone, or was never here.
          </p>
          <button
            className="enable"
            type="button"
            aria-pressed={live}
            disabled={live}
            onClick={() => setLive(true)}
          >
            {live ? "Receiver on" : "Enable receiver"}
          </button>
          {live ? (
            <p className="enable-note">
              The set is live. The speaker is dark.
            </p>
          ) : null}
        </div>
      </section>
    </div>
  );
}