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

function clampCenter(x: number, y: number, vw: number, vh: number) {
  return {
    x: Math.min(vw - MARK_HALF_W - 8, Math.max(MARK_HALF_W + 8, x)),
    y: Math.min(vh - MARK_HALF_H - 8, Math.max(MARK_HALF_H + 8, y)),
  };
}

function hitsGlass(x: number, y: number, glass: DOMRect) {
  const left = glass.left - 12 - MARK_HALF_W;
  const right = glass.right + 12 + MARK_HALF_W;
  const top = glass.top - 12 - MARK_HALF_H;
  const bottom = glass.bottom + 12 + MARK_HALF_H;
  return x > left && x < right && y > top && y < bottom;
}

function avoidGlass(x: number, y: number, glass: DOMRect | null): Point {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const center = { x: x * vw, y: y * vh };
  if (!glass || glass.width < 2 || glass.height < 2 || !hitsGlass(center.x, center.y, glass)) {
    return { x, y };
  }
  const options = [
    { x: glass.left - 12 - MARK_HALF_W, y: center.y },
    { x: glass.right + 12 + MARK_HALF_W, y: center.y },
    { x: center.x, y: glass.top - 12 - MARK_HALF_H },
    { x: center.x, y: glass.bottom + 12 + MARK_HALF_H },
  ];
  let best: { x: number; y: number } | null = null;
  let bestD = Infinity;
  for (const option of options) {
    const next = clampCenter(option.x, option.y, vw, vh);
    if (hitsGlass(next.x, next.y, glass)) continue;
    const d = (next.x - center.x) ** 2 + (next.y - center.y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = next;
    }
  }
  if (!best) {
    const corners = [
      { x: MARK_HALF_W + 8, y: MARK_HALF_H + 8 },
      { x: vw - MARK_HALF_W - 8, y: MARK_HALF_H + 8 },
      { x: MARK_HALF_W + 8, y: vh - MARK_HALF_H - 8 },
      { x: vw - MARK_HALF_W - 8, y: vh - MARK_HALF_H - 8 },
    ];
    best = corners[0];
    bestD = Infinity;
    for (const corner of corners) {
      if (hitsGlass(corner.x, corner.y, glass)) continue;
      const d = (corner.x - center.x) ** 2 + (corner.y - center.y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = corner;
      }
    }
  }
  return { x: best.x / vw, y: best.y / vh };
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
  const best = useRef(0);
  const revealedRef = useRef(false);
  const [station, setStation] = useState<Station | null>(null);
  const [routerPath, setRouterPath] = useState<string | null>(null);
  const [pointer, setPointer] = useState<Point | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [frozen, setFrozen] = useState<{ readout: string; proximity: number; x: number } | null>(null);
  const [hint, setHint] = useState(false);
  const [spot, setSpot] = useState<Point | null>(null);
  const spotRef = useRef<Point>({ x: 0.5, y: 0.5 });

  const placed = spot ?? (station ? { x: station.x, y: station.y } : { x: 0.5, y: 0.5 });
  spotRef.current = placed;

  useLayoutEffect(() => {
    if (!station || !active) return;
    const place = () => {
      const glass = document.querySelector(".glass");
      const next = avoidGlass(station.x, station.y, glass instanceof HTMLElement ? glass.getBoundingClientRect() : null);
      setSpot((prev) => (prev && Math.abs(prev.x - next.x) < 0.004 && Math.abs(prev.y - next.y) < 0.004 ? prev : next));
    };
    place();
    const later = window.requestAnimationFrame(place);
    window.addEventListener("resize", place);
    document.addEventListener("scroll", place, true);
    const glass = document.querySelector(".glass");
    const observer = glass ? new ResizeObserver(place) : null;
    if (glass) observer?.observe(glass);
    return () => {
      window.cancelAnimationFrame(later);
      window.removeEventListener("resize", place);
      document.removeEventListener("scroll", place, true);
      observer?.disconnect();
    };
  }, [station, active]);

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
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" && event.buttons === 0) return;
      const target = event.target;
      if (
        target instanceof Element &&
        target.closest("a, button, input, label, .glass, .dial, .matrix-gate") &&
        !target.closest(".hidden-mark")
      ) {
        return;
      }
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
        const near = proximityTo(next.x, next.y, spotRef.current.x, spotRef.current.y);
        document.documentElement.dataset.hunt =
          revealedRef.current || near >= 0.82 ? "hot" : near >= 0.4 ? "warm" : "cold";
        setPointer(next);
      });
    };
    window.addEventListener("pointermove", onMove);
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(frame);
    };
  }, [active, station]);

  useEffect(() => {
    if (!active || !station || revealed) return;
    const id = window.setTimeout(() => {
      if (best.current < 0.4) setHint(true);
    }, 10000);
    return () => window.clearTimeout(id);
  }, [active, station, revealed]);

  const sample = pointer ?? { x: 0.5, y: station?.y ?? 0.5 };
  const proximity = station && pointer ? proximityTo(sample.x, sample.y, placed.x, placed.y) : 0;
  if (proximity > best.current) best.current = proximity;

  const band = warmth(proximity);
  const frequency = station ? frequencyFor(proximity, station.ceiling) : 0;

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.hunt = revealed || band === "hot" ? "hot" : band;
    return () => {
      delete root.dataset.hunt;
    };
  }, [band, revealed]);
  useEffect(() => {
    if (revealed) return;
    onSweep?.(proximity, sample.x);
  }, [onSweep, proximity, sample.x, revealed]);
  const readout = frozen ? frozen.readout : station && pointer ? frequency.toFixed(1) : "00.0";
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
    setHint(false);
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
      {station && active && !revealed && spot ? (
        <button
          type="button"
          className={band === "hot" ? "hidden-mark is-hot" : "hidden-mark"}
          style={{ left: `${spot.x * 100}%`, top: `${spot.y * 100}%` }}
          tabIndex={band === "hot" ? 0 : -1}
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
        hint={hint && !revealed}
        revealed={revealed}
        tuneDisabled={!station || revealed}
        onTuneAuto={tuneAutomatically}
        station={found}
        forceLock={forceLock}
        onMhz={onMhz}
        onSettle={onSettle}
      />
    </div>
  );
}