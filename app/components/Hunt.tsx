"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { tickMs } from "../lib/receiver-audio";
import { Chassis } from "./Chassis";
import {
  frequencyFor,
  proximityTo,
  stationFromPath,
  warmth,
  type Station,
} from "../lib/station";

type Point = { x: number; y: number };

const MARK_HALF_W = 84;
const MARK_HALF_H = 26;
const RADIO_GAPS = [200, 140, 88, 36, 0];

type Zone = { left: number; right: number; top: number; bottom: number };

function clampCenter(x: number, y: number, vw: number, vh: number) {
  return {
    x: Math.min(vw - MARK_HALF_W - 8, Math.max(MARK_HALF_W + 8, x)),
    y: Math.min(vh - MARK_HALF_H - 8, Math.max(MARK_HALF_H + 8, y)),
  };
}

function zoneAround(box: DOMRect, padX: number, padY: number): Zone {
  return {
    left: box.left - padX,
    right: box.right + padX,
    top: box.top - padY,
    bottom: box.bottom + padY,
  };
}

function inside(x: number, y: number, zone: Zone) {
  return x > zone.left && x < zone.right && y > zone.top && y < zone.bottom;
}

function avoidRadio(x: number, y: number, radio: DOMRect | null, bar: DOMRect | null): Point {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const goal = { x: x * vw, y: y * vh };
  const barZone = bar && bar.width > 2 ? zoneAround(bar, MARK_HALF_W + 16, MARK_HALF_H + 16) : null;
  const radioBox = radio && radio.width > 2 && radio.height > 2 ? radio : null;

  for (const gap of RADIO_GAPS) {
    const radioZone = radioBox ? zoneAround(radioBox, gap + MARK_HALF_W, gap + MARK_HALF_H) : null;
    const blocked = (px: number, py: number) =>
      (radioZone ? inside(px, py, radioZone) : false) || (barZone ? inside(px, py, barZone) : false);
    const options = [goal];
    if (radioZone) {
      options.push(
        { x: radioZone.left, y: goal.y },
        { x: radioZone.right, y: goal.y },
        { x: goal.x, y: radioZone.top },
        { x: goal.x, y: radioZone.bottom },
        { x: radioZone.left, y: radioZone.top },
        { x: radioZone.right, y: radioZone.top },
      );
    }
    options.push(
      { x: MARK_HALF_W + 8, y: (bar?.bottom ?? 0) + MARK_HALF_H + 24 },
      { x: vw - MARK_HALF_W - 8, y: (bar?.bottom ?? 0) + MARK_HALF_H + 24 },
      { x: MARK_HALF_W + 8, y: vh * 0.4 },
      { x: vw - MARK_HALF_W - 8, y: vh * 0.4 },
    );
    let best: { x: number; y: number } | null = null;
    let bestD = Infinity;
    for (const option of options) {
      const next = clampCenter(option.x, option.y, vw, vh);
      if (blocked(next.x, next.y)) continue;
      const d = (next.x - goal.x) ** 2 + (next.y - goal.y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = next;
      }
    }
    if (best) return { x: best.x / vw, y: best.y / vh };
  }

  const parked = clampCenter(vw * 0.12, (bar?.bottom ?? 0) + MARK_HALF_H + 24, vw, vh);
  return { x: parked.x / vw, y: parked.y / vh };
}

function phoneHunt() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(max-width: 720px), (hover: none) and (pointer: coarse)").matches
  );
}

function phoneSpot(nx: number, ny: number, bar: DOMRect | null): Point {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const top = (bar && bar.height > 2 ? bar.bottom : 56) + 28;
  const bottom = vh - 96;
  const left = 36;
  const right = vw - 36;
  const span = Math.max(64, bottom - top);
  const x = left + Math.min(1, Math.max(0, nx)) * (right - left);
  const y = top + Math.min(1, Math.max(0, ny)) * span;
  return { x: x / vw, y: y / vh };
}

function huntProximity(sample: Point, spot: Point) {
  if (!phoneHunt()) return proximityTo(sample.x, sample.y, spot.x, spot.y);
  const dx = (sample.x - spot.x) * window.innerWidth;
  const dy = (sample.y - spot.y) * window.innerHeight;
  const reach = Math.max(200, Math.min(window.innerWidth, window.innerHeight) * 0.62);
  return Math.max(0, Math.min(1, 1 - Math.hypot(dx, dy) / reach));
}

function huntWarmth(proximity: number) {
  if (!phoneHunt()) return warmth(proximity);
  if (proximity >= 0.7) return "hot" as const;
  if (proximity >= 0.28) return "warm" as const;
  return "cold" as const;
}

function resolvedPath(pathname: string | null): string {
  if (pathname && pathname !== "/_not-found") return pathname;
  if (typeof window === "undefined") return "";
  const fromWindow = window.location.pathname;
  return fromWindow && fromWindow !== "/_not-found" ? fromWindow : "";
}

export function Hunt({
  active,
  onSweep,
  onReveal,
  onSkip,
  found,
  forceLock,
  onMhz,
  onSettle,
}: {
  active: boolean;
  onSweep?: (proximity: number, x: number) => void;
  onReveal?: (station: Station) => void;
  onSkip?: () => void;
  found: Station | null;
  forceLock: boolean;
  onMhz: (mhz: number) => void;
  onSettle: () => void;
}) {
  const pathname = usePathname();
  const revealedRef = useRef(false);
  const [station, setStation] = useState<Station | null>(null);
  const [routerPath, setRouterPath] = useState<string | null>(null);
  const [pointer, setPointer] = useState<Point | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [frozen, setFrozen] = useState<{ readout: string; proximity: number; x: number } | null>(null);
  const [spot, setSpot] = useState<Point | null>(null);
  const [glassReady, setGlassReady] = useState(false);
  const [coarse, setCoarse] = useState(false);
  const spotRef = useRef<Point>({ x: 0.5, y: 0.5 });
  const glassReadyRef = useRef(false);
  glassReadyRef.current = glassReady;

  const placed = spot ?? (station ? { x: station.x, y: station.y } : { x: 0.5, y: 0.5 });
  spotRef.current = placed;

  useLayoutEffect(() => {
    if (!station || !active) return;
    const place = () => {
      const radio = document.querySelector(".chassis");
      const bar = document.querySelector(".receiver-bar");
      const barRect = bar instanceof HTMLElement ? bar.getBoundingClientRect() : null;
      const next = coarse
        ? phoneSpot(station.x, station.y, barRect)
        : avoidRadio(
            station.x,
            station.y,
            radio instanceof HTMLElement ? radio.getBoundingClientRect() : null,
            barRect,
          );
      setSpot((prev) => (prev && Math.abs(prev.x - next.x) < 0.004 && Math.abs(prev.y - next.y) < 0.004 ? prev : next));
    };
    place();
    const later = window.requestAnimationFrame(place);
    window.addEventListener("resize", place);
    if (!coarse) document.addEventListener("scroll", place, true);
    const radio = document.querySelector(".chassis");
    const desk = document.querySelector("#receiver-desk");
    const observer = new ResizeObserver(place);
    if (radio) observer.observe(radio);
    if (desk) observer.observe(desk);
    return () => {
      window.cancelAnimationFrame(later);
      window.removeEventListener("resize", place);
      document.removeEventListener("scroll", place, true);
      observer?.disconnect();
    };
  }, [station, active, coarse]);

  useEffect(() => {
    const query = window.matchMedia("(max-width: 720px), (hover: none) and (pointer: coarse)");
    const apply = () => setCoarse(query.matches);
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    setRouterPath(pathname);
    const path = resolvedPath(pathname);
    if (!path) return;
    setStation(stationFromPath(path));
  }, [pathname]);

  useEffect(() => {
    revealedRef.current = revealed;
  }, [revealed]);

  useEffect(() => {
    if (!active || !station) return;
    let frame = 0;
    let pending: Point | null = null;
    const onPoint = (event: PointerEvent) => {
      const pressed = event.type === "pointerdown" || event.buttons > 0;
      if (event.pointerType !== "mouse" && !pressed) return;
      const target = event.target;
      if (
        target instanceof Element &&
        target.closest("a, button, input, label, .glass, .dial, .matrix-gate") &&
        !target.closest(".hidden-mark")
      ) {
        return;
      }
      if (!glassReadyRef.current) return;
      pending = {
        x: event.clientX / window.innerWidth,
        y: event.clientY / window.innerHeight,
      };
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (!pending) return;
        const next = pending;
        pending = null;
        const near = huntProximity(next, spotRef.current);
        const feel = huntWarmth(near);
        document.documentElement.dataset.hunt = revealedRef.current || feel === "hot" ? "hot" : feel;
        setPointer(next);
      });
    };
    window.addEventListener("pointerdown", onPoint);
    window.addEventListener("pointermove", onPoint);
    return () => {
      window.removeEventListener("pointerdown", onPoint);
      window.removeEventListener("pointermove", onPoint);
      cancelAnimationFrame(frame);
    };
  }, [active, station]);

  const sample = pointer ?? { x: 0.5, y: station?.y ?? 0.5 };
  const hunting = glassReady && Boolean(station && pointer);
  const proximity = hunting ? huntProximity(sample, placed) : 0;

  const band = huntWarmth(proximity);
  const frequency = station ? frequencyFor(proximity, station.ceiling) : 0;

  useEffect(() => {
    const root = document.documentElement;
    if (!glassReady) {
      root.dataset.hunt = "cold";
      return () => {
        delete root.dataset.hunt;
      };
    }
    root.dataset.hunt = revealed || band === "hot" ? "hot" : band;
    return () => {
      delete root.dataset.hunt;
    };
  }, [band, revealed, glassReady]);
  useEffect(() => {
    if (revealed || !glassReady) return;
    onSweep?.(proximity, sample.x);
  }, [onSweep, proximity, sample.x, revealed, glassReady]);
  const readout = frozen ? frozen.readout : hunting ? frequency.toFixed(1) : "00.0";
  const shownProximity = frozen ? frozen.proximity : proximity;
  const shownX = frozen ? frozen.x : sample.x;
  const shownTick = 1 - (tickMs(shownProximity) - tickMs(1)) / (tickMs(0) - tickMs(1));

  function reveal() {
    if (!station || revealedRef.current) return;
    revealedRef.current = true;
    setFrozen({
      readout: (pointer ? frequency : 0).toFixed(1),
      proximity,
      x: sample.x,
    });
    setRevealed(true);
    onReveal?.(station);
  }

  function tuneAutomatically() {
    if (!station) return;
    setPointer({ x: spotRef.current.x, y: spotRef.current.y });
    reveal();
    onSkip?.();
  }

  return (
    <div className="hunt" data-pathname={routerPath ?? ""}>
      {station && active && glassReady && !revealed && spot ? (
        <button
          type="button"
          className={["hidden-mark", coarse ? "is-coarse" : "", band === "hot" ? "is-hot" : "", band === "warm" ? "is-warm" : ""].filter(Boolean).join(" ")}
          style={{ left: `${spot.x * 100}%`, top: `${spot.y * 100}%` }}
          tabIndex={coarse || band === "hot" ? 0 : -1}
          aria-label="Missing piece. Mark it to read the callsign."
          onClick={reveal}
        >
          {band === "hot" ? "Missing piece" : ""}
        </button>
      ) : null}
      <Chassis
        readout={readout}
        callsign={revealed ? station?.callsign ?? "" : ""}
        band={band}
        proximity={shownProximity}
        tick={shownTick}
        pan={shownX}
        hint={Boolean(station) && glassReady}
        revealed={revealed}
        tuneDisabled={!station || revealed || !glassReady}
        onTuneAuto={tuneAutomatically}
        station={found}
        forceLock={forceLock}
        onMhz={onMhz}
        onSettle={onSettle}
        onGlass={() => setGlassReady(true)}
      />
    </div>
  );
}