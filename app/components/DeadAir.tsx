"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useReducedMotion } from "framer-motion";
import { type Station } from "../lib/station";
import { IDLE_LINES, suggestRoute } from "../lib/tune";
import { useSound } from "./SoundProvider";
import { Hunt } from "./Hunt";
import { MatrixGate } from "./MatrixGate";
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

function sliceText(text: string, count: number) {
  return [...text].slice(0, Math.max(0, count)).join("");
}

function TypedBlock({
  as: Tag = "p",
  text,
  count,
  className,
  id,
}: {
  as?: "p" | "h1";
  text: string;
  count: number;
  className: string;
  id?: string;
}) {
  return (
    <Tag className={className} id={id}>
      <span aria-hidden="true">{sliceText(text, count)}</span>
      <span className="sr-only">{text}</span>
    </Tag>
  );
}

function ReceiverCopy({
  pathLabel,
  active,
  reduced,
}: {
  pathLabel: string;
  active: boolean;
  reduced: boolean;
}) {
  const headline = `Nothing is broadcasting at ${pathLabel}.`;
  const explain =
    "That address went off air at 04:04 and has not come back. The page you wanted is gone, or was never here.";
  const wonder = "I wonder if the sounds will help you find something here.";
  const before = "Did you mean ";
  const route = suggestRoute(pathLabel);
  const after = `? ${pathLabel} is not on the air.`;
  const parts = [headline, explain, wonder, before, route.name, after];
  const lengths = parts.map((part) => [...part].length);
  const total = lengths.reduce((sum, length) => sum + length, 0);
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!active) return;
    if (reduced) {
      setCount(total);
      return;
    }
    let i = 0;
    let timer = 0;
    const step = () => {
      if (document.hidden) {
        timer = window.setTimeout(step, 200);
        return;
      }
      i += 1;
      setCount(i);
      if (i < total) timer = window.setTimeout(step, 28);
    };
    setCount(0);
    timer = window.setTimeout(step, 28);
    return () => window.clearTimeout(timer);
  }, [active, reduced, total]);

  const take = (index: number) => {
    const start = lengths.slice(0, index).reduce((sum, length) => sum + length, 0);
    return Math.min(lengths[index], Math.max(0, count - start));
  };
  const linkShown = sliceText(route.name, take(4));
  const wonderDone = take(2) >= lengths[2];
  const { live, muted, enable, toggleMute } = useSound();

  function turnSounds() {
    if (!live) enable();
    toggleMute();
  }

  return (
    <>
      <TypedBlock as="h1" id="dead-air-title" className="headline" text={headline} count={take(0)} />
      <TypedBlock className="explain" text={explain} count={take(1)} />
      <TypedBlock className="sound-wonder" text={wonder} count={take(2)} />
      {wonderDone ? (
        <button
          className={muted ? "sound-on is-waiting" : "sound-on"}
          type="button"
          aria-pressed={!muted}
          onClick={turnSounds}
        >
          {muted ? "Turn sounds on" : "Turn sounds off"}
        </button>
      ) : null}
      <p className="did-you-mean">
        <span aria-hidden="true">{sliceText(before, take(3))}</span>
        {take(4) > 0 ? <Link href={route.href}>{linkShown}</Link> : null}
        <span aria-hidden="true">{sliceText(after, take(5))}</span>
        <span className="sr-only">
          Did you mean {route.name}? {pathLabel} is not on the air.
        </span>
      </p>
    </>
  );
}

export function DeadAir() {
  const pathname = usePathname();
  const reducedMotion = useReducedMotion();
  const [pathLabel, setPathLabel] = useState("this frequency");
  const [count, setCount] = useState(0);
  const [burst, setBurst] = useState(false);
  const [phase, setPhase] = useState<"lock" | "merge" | "ready">("lock");
  const [ink, setInk] = useState(0);
  const [tabHidden, setTabHidden] = useState(false);
  const [found, setFound] = useState<Station | null>(null);
  const [forceLock, setForceLock] = useState(false);
  const [idle, setIdle] = useState(0);
  const [deskOn, setDeskOn] = useState(false);
  const [deskSeen, setDeskSeen] = useState(false);
  const skipped = useRef(false);
  const skipTimer = useRef(0);
  const acted = useRef(0);
  const counterRef = useRef<HTMLParagraphElement>(null);
  const ready = phase === "ready";
  const { live, muted, enable, setHunt, hold, setTune, setIdle: setIdleGain } = useSound();

  const onSweep = useCallback((proximity: number, x: number) => {
    setHunt(proximity, x);
  }, [setHunt]);

  const onMhz = useCallback((mhz: number) => {
    setTune(mhz);
  }, [setTune]);

  const onReveal = useCallback((station: Station) => {
    setFound(station);
    hold();
  }, [hold]);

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
    if (!ready) return;
    const desk = document.getElementById("receiver-desk");
    if (!desk) return;
    const seen = () => {
      const rect = desk.getBoundingClientRect();
      return rect.top < window.innerHeight * 0.85 && rect.bottom > 0;
    };
    if (seen()) {
      setDeskSeen(true);
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) setDeskSeen(true);
    }, { threshold: 0.2 });
    observer.observe(desk);
    return () => observer.disconnect();
  }, [ready]);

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
    if (!live) {
      setDeskOn(false);
      return;
    }
    const desk = document.getElementById("receiver-desk");
    if (!desk) return;
    const update = () => {
      const rect = desk.getBoundingClientRect();
      const on = rect.top < window.innerHeight * 0.62 && rect.bottom > window.innerHeight * 0.25;
      setDeskOn((current) => (current === on ? current : on));
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [live]);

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
      setIdleGain(level);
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
  }, [ready, setIdleGain]);

  useEffect(() => {
    if (reducedMotion === true) {
      setCount(404);
      setInk(1);
      setPhase("ready");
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
          setPhase("merge");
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

  useEffect(() => {
    if (phase !== "merge") return;
    if (reducedMotion !== false) {
      setInk(1);
      setPhase("ready");
      return;
    }

    let raf = 0;
    let cancelled = false;

    const finish = () => {
      setInk(1);
      setPhase("ready");
    };

    const fly = (attempt: number) => {
      if (cancelled) return;
      const counter = counterRef.current;
      const gate = document.querySelector<HTMLElement>(".matrix-gate");
      const from = counter?.getBoundingClientRect();
      const left = Number(gate?.dataset.figLeft);
      const top = Number(gate?.dataset.figTop);
      const width = Number(gate?.dataset.figWidth);
      const height = Number(gate?.dataset.figHeight);
      if (!counter || !from || !width || !height) {
        if (attempt > 20) {
          finish();
          return;
        }
        raf = requestAnimationFrame(() => fly(attempt + 1));
        return;
      }

      const dx = left + width / 2 - (from.left + from.width / 2);
      const dy = top + height / 2 - (from.top + from.height / 2);
      const scale = Math.max(0.45, Math.min(1.35, width / from.width));
      counter.style.position = "fixed";
      counter.style.left = `${from.left}px`;
      counter.style.top = `${from.top}px`;
      counter.style.width = `${from.width}px`;
      counter.style.margin = "0";
      counter.style.zIndex = "8";
      counter.style.transformOrigin = "center center";

      const duration = 980;
      const start = performance.now();
      const step = (now: number) => {
        if (cancelled) return;
        const t = Math.min(1, (now - start) / duration);
        const e = 1 - (1 - t) ** 3;
        counter.style.transform = `translate(${dx * e}px, ${dy * e}px) scale(${1 + (scale - 1) * e})`;
        counter.style.opacity = String(t < 0.58 ? 1 : 1 - (t - 0.58) / 0.42);
        const inkT = Math.min(1, Math.max(0, (t - 0.22) / 0.7));
        setInk(1 - (1 - inkT) ** 2);
        if (t < 1) raf = requestAnimationFrame(step);
        else finish();
      };
      raf = requestAnimationFrame(step);
    };

    raf = requestAnimationFrame(() => fly(0));
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [phase, reducedMotion]);

  function skip() {
    if (skipped.current || phase !== "lock") return;
    skipped.current = true;
    setCount(404);
    setBurst(true);
    if (reducedMotion) {
      setInk(1);
      setPhase("ready");
      return;
    }
    window.clearTimeout(skipTimer.current);
    skipTimer.current = window.setTimeout(() => setPhase("merge"), 480);
  }

  useEffect(() => () => window.clearTimeout(skipTimer.current), []);

  return (
    <div className={["stage", phase === "merge" ? "is-merging" : "", phase === "ready" ? "is-ready" : ""].filter(Boolean).join(" ")}>
      <p className="sr-only" aria-live="polite">
        {ready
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
          <p ref={counterRef} className={over ? "counter is-over" : "counter"} aria-hidden="true">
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

      {phase !== "lock" ? <MatrixGate ink={ready ? 1 : ink} /> : null}

      <section id="receiver-desk" className="receiver-panel" aria-labelledby="dead-air-title">
        <div className="panel-tower">
          <TowerMark className="tower" />
        </div>
        <div className="panel-body">
          <ReceiverCopy pathLabel={pathLabel} active={deskSeen} reduced={reducedMotion === true} />
          {idle > 0 ? <p className="idle-line">{IDLE_LINES[idle]}</p> : null}
          <Hunt
            active={ready && live && deskOn}
            onSweep={onSweep}
            onReveal={onReveal}
            onSkip={onSkip}
            found={found}
            forceLock={forceLock}
            onMhz={onMhz}
            onSettle={hold}
          />
          <div className="receiver-controls" data-receiver={live ? (muted ? "muted" : "on") : "silent"}>
            {live ? null : (
              <button className="enable" type="button" onClick={enable}>
                Enable receiver
              </button>
            )}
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