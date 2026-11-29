"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useReducedMotion } from "framer-motion";
import { ReceiverAudio } from "../lib/receiver-audio";
import { type Station } from "../lib/station";
import { IDLE_LINES, suggestRoute } from "../lib/tune";
import { ButtonStatic } from "./CursorField";
import { FineTune } from "./FineTune";
import { Hunt } from "./Hunt";
import { TowerMark } from "./TowerMark";

const PAGE_TITLE = "Dead Air at 04:04";
const AWAY_TITLE = "still transmitting…";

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
  const [muted, setMuted] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);
  const [found, setFound] = useState<Station | null>(null);
  const [forceLock, setForceLock] = useState(false);
  const [idle, setIdle] = useState(0);
  const skipped = useRef(false);
  const audio = useRef<ReceiverAudio | null>(null);
  const acted = useRef(0);

  useEffect(() => {
    const bus = new ReceiverAudio();
    audio.current = bus;
    bus.setCalm(document.documentElement.dataset.calm === "1");
    const onCalm = (event: Event) => {
      bus.setCalm((event as CustomEvent<boolean>).detail === true);
    };
    window.addEventListener("deadair-calm", onCalm);
    return () => {
      window.removeEventListener("deadair-calm", onCalm);
      bus.dispose();
    };
  }, []);

  const onSweep = useCallback((proximity: number, x: number) => {
    audio.current?.setHunt(proximity, x);
  }, []);

  const onMhz = useCallback((mhz: number) => {
    audio.current?.setTune(mhz);
  }, []);

  const onReveal = useCallback((station: Station) => {
    setFound(station);
  }, []);

  const onSkip = useCallback(() => {
    setForceLock(true);
  }, []);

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
    const onVis = () => {
      const hidden = document.hidden;
      setTabHidden(hidden);
      document.title = hidden ? AWAY_TITLE : PAGE_TITLE;
    };
    onVis();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      document.title = PAGE_TITLE;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    acted.current = Date.now();
    const mark = () => {
      acted.current = Date.now();
    };
    const id = window.setInterval(() => {
      const still = Date.now() - acted.current;
      const level = still > 70000 ? 3 : still > 45000 ? 2 : still > 22000 ? 1 : 0;
      setIdle((current) => (current === level ? current : level));
      document.documentElement.dataset.idle = level ? String(level) : "";
      audio.current?.setIdle(level);
    }, 2000);
    window.addEventListener("pointerdown", mark);
    window.addEventListener("pointermove", mark);
    window.addEventListener("keydown", mark);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("pointerdown", mark);
      window.removeEventListener("pointermove", mark);
      window.removeEventListener("keydown", mark);
      delete document.documentElement.dataset.idle;
    };
  }, [ready]);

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
          <h1 id="dead-air-title" className="headline">
            Nothing is broadcasting at {pathLabel}.
          </h1>
          <p className="explain">
            That address went off air at 04:04 and has not come back. The page
            you wanted is gone, or was never here.
          </p>
          <p className="did-you-mean">
            Did you mean{" "}
            <Link href={suggestRoute(pathLabel).href}>{suggestRoute(pathLabel).name}</Link>?{" "}
            {pathLabel} is not on the air.
          </p>
          {idle > 0 ? <p className="idle-line">{IDLE_LINES[idle]}</p> : null}
          <Hunt active={showPanel} onSweep={onSweep} onReveal={onReveal} onSkip={onSkip} />
          {found ? <FineTune station={found} forceLock={forceLock} onMhz={onMhz} /> : null}
          <div className="receiver-controls" data-receiver={live ? (muted ? "muted" : "on") : "silent"}>
            <button
              className="enable"
              type="button"
              aria-pressed={live}
              disabled={live}
              onClick={() => {
                audio.current?.start();
                audio.current?.setMuted(muted);
                setLive(true);
              }}
            >
              <ButtonStatic />
              <span className="control-label">{live ? "Receiver on" : "Enable receiver"}</span>
            </button>
            <button
              className="mute"
              type="button"
              aria-pressed={muted}
              onClick={() => {
                const next = !muted;
                setMuted(next);
                audio.current?.setMuted(next);
              }}
            >
              {muted ? "Unmute" : "Mute"}
            </button>
          </div>
          {live ? (
            <p className="enable-note">
              {muted ? "The set is live. The speaker is off." : "The set is live."}
            </p>
          ) : null}
        </div>
      </section>
    </div>
  );
}