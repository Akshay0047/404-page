"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ButtonStatic } from "./CursorField";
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
  const [scan, setScan] = useState(0);
  const [usingScan, setUsingScan] = useState(false);
  const [revealed, setRevealed] = useState(false);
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
      if (target instanceof Element && target.closest("a, button, input, label, .dial")) return;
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
        setUsingScan(false);
        setPointer(next);
      });
    };
    const onUp = (event: PointerEvent) => {
      if (revealedRef.current) return;
      const x = event.clientX / window.innerWidth;
      const y = event.clientY / window.innerHeight;
      if (proximityTo(x, y, station.x, station.y) >= 0.82) reveal();
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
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

  const sample = usingScan || !pointer ? { x: scan / 1000, y: station?.y ?? 0.5 } : pointer;
  const proximity =
    station && (pointer || usingScan)
      ? proximityTo(sample.x, sample.y, station.x, station.y)
      : 0;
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
  const tickRate = 1 - (tickMs(proximity) - tickMs(1)) / (tickMs(0) - tickMs(1));

  useEffect(() => {
    onSweep?.(proximity, sample.x);
  }, [onSweep, proximity, sample.x]);
  const readout = station && (pointer || usingScan) ? frequency.toFixed(1) : "00.0";
  const valueText = revealed
    ? `Callsign ${station?.callsign ?? ""}, ${readout} megahertz`
    : `${readout} megahertz, ${band}`;

  function reveal() {
    if (!station || revealedRef.current) return;
    revealedRef.current = true;
    setRevealed(true);
    setHint(false);
    onReveal?.(station);
  }

  function tuneAutomatically() {
    if (!station) return;
    setUsingScan(true);
    setPointer(null);
    setScan(Math.round(station.x * 1000));
    reveal();
    onSkip?.();
  }

  const clean = band === "hot" || revealed;

  return (
    <div className="hunt" data-pathname={routerPath ?? ""}>
      <p className={revealed || band === "hot" ? "freq is-hot" : band === "warm" ? "freq is-warm" : "freq"}>
        {readout}
        <span>{revealed ? `Callsign ${station?.callsign}` : "MHz"}</span>
      </p>

      {station && active ? (
        <button
          type="button"
          className={clean ? "hidden-mark is-hot" : "hidden-mark"}
          style={{ left: `${station.x * 100}%`, top: `${station.y * 100}%` }}
          tabIndex={clean ? 0 : -1}
          aria-label={
            revealed
              ? `Callsign ${station.callsign}`
              : "Hidden carrier. Mark it to read the callsign."
          }
          onClick={reveal}
        />
      ) : null}

      <div className="meters" aria-hidden="true">
        <span className="meter">
          Band
          <i style={{ width: `${Math.round(proximity * 100)}%` }} />
        </span>
        <span className="meter">
          Tick
          <i style={{ width: `${Math.round(tickRate * 100)}%` }} />
        </span>
        <span className="meter meter-pan">
          Pan
          <i style={{ left: `${sample.x * 100}%` }} />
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

      <label className="scan">
        Scan the band
        <input
          type="range"
          min={0}
          max={1000}
          step={1}
          value={scan}
          aria-valuetext={valueText}
          disabled={!station}
          onChange={(event) => {
            setScan(Number(event.target.value));
            setUsingScan(true);
            setPointer(null);
          }}
        />
      </label>

      <button className="tune" type="button" onClick={tuneAutomatically} disabled={!station || revealed}>
        <ButtonStatic />
        <span className="control-label">{revealed ? "Tuned" : "Tune automatically"}</span>
      </button>
    </div>
  );
}