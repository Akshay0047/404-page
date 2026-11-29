"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { tickMs } from "../lib/receiver-audio";
import {
  frequencyFor,
  proximityTo,
  stationFromPath,
  warmth,
  type Station,
} from "../lib/station";

type Point = { x: number; y: number };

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
}: {
  active: boolean;
  onSweep?: (proximity: number, x: number) => void;
  onReveal?: (station: Station) => void;
  onSkip?: () => void;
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

  useEffect(() => {
    if (!station) return;
    const root = document.documentElement;
    root.dataset.tx = String(station.x);
    root.dataset.ty = String(station.y);
    return () => {
      delete root.dataset.tx;
      delete root.dataset.ty;
    };
  }, [station]);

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
        target.closest("a, button, input, label, .dial, .matrix-gate") &&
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
        const near = proximityTo(next.x, next.y, station.x, station.y);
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
  const proximity = station && pointer ? proximityTo(sample.x, sample.y, station.x, station.y) : 0;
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
    setPointer({ x: station.x, y: station.y });
    reveal();
    onSkip?.();
  }

  return (
    <div className="hunt" data-pathname={routerPath ?? ""}>
      <p className={revealed || band === "hot" ? "freq is-hot" : band === "warm" ? "freq is-warm" : "freq"}>
        {readout}
        <span>{revealed ? `Callsign ${station?.callsign}` : "MHz"}</span>
      </p>

      {station && active && !revealed ? (
        <button
          type="button"
          className={band === "hot" ? "hidden-mark is-hot" : "hidden-mark"}
          style={{ left: `${station.x * 100}%`, top: `${station.y * 100}%` }}
          tabIndex={band === "hot" ? 0 : -1}
          aria-label="Missing piece. Mark it to read the callsign."
          onClick={reveal}
        >
          {band === "hot" ? "Missing piece" : ""}
        </button>
      ) : null}

      <div className="meters" aria-hidden="true">
        <span className="meter">
          Band
          <i style={{ width: `${Math.round(shownProximity * 100)}%` }} />
        </span>
        <span className="meter">
          Tick
          <i style={{ width: `${Math.round(shownTick * 100)}%` }} />
        </span>
        <span className="meter meter-pan">
          Pan
          <i style={{ left: `${shownX * 100}%` }} />
        </span>
      </div>

      <p className="sr-only" aria-live="polite">
        {revealed ? `Callsign ${station?.callsign}.` : ""}
      </p>
      {hint && !revealed ? (
        <p className="hint" aria-live="polite">
          Move slowly. The signal is closer to the warm side.
        </p>
      ) : null}

      <button className="tune" type="button" onClick={tuneAutomatically} disabled={!station || revealed}>
        {revealed ? "Tuned" : "Tune automatically"}
      </button>
    </div>
  );
}