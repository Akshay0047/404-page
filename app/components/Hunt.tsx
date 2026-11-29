"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useReducedMotion } from "framer-motion";
import { tickMs } from "../lib/receiver-audio";
import {
  frequencyFor,
  proximityTo,
  stationFromPath,
  warmth,
  type Station,
} from "../lib/station";

const NOISE = ["#", "%", "*", "+", ":", "."];
const TRAIL = 12;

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
}: {
  active: boolean;
  onSweep?: (proximity: number, x: number) => void;
}) {
  const pathname = usePathname();
  const reducedMotion = useReducedMotion();
  const fieldRef = useRef<HTMLDivElement>(null);
  const best = useRef(0);
  const [station, setStation] = useState<Station | null>(null);
  const [routerPath, setRouterPath] = useState<string | null>(null);
  const [pointer, setPointer] = useState<Point | null>(null);
  const [trail, setTrail] = useState<Point[]>([]);
  const [scan, setScan] = useState(0);
  const [usingScan, setUsingScan] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [hint, setHint] = useState(false);

  useEffect(() => {
    setRouterPath(pathname);
    const path = resolvedPath(pathname);
    if (!path) return;
    setStation(stationFromPath(path));
  }, [pathname]);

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
  const tickRate = 1 - (tickMs(proximity) - tickMs(1)) / (tickMs(0) - tickMs(1));

  useEffect(() => {
    onSweep?.(proximity, sample.x);
  }, [onSweep, proximity, sample.x]);
  const readout = station && (pointer || usingScan) ? frequency.toFixed(1) : "00.0";
  const valueText = revealed
    ? `Callsign ${station?.callsign ?? ""}, ${readout} megahertz`
    : `${readout} megahertz, ${band}`;

  function place(event: React.PointerEvent<HTMLDivElement>) {
    const field = fieldRef.current;
    if (!field || !station) return;
    const rect = field.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const next = {
      x: (event.clientX - rect.left) / rect.width,
      y: (event.clientY - rect.top) / rect.height,
    };
    setUsingScan(false);
    setPointer(next);
    if (reducedMotion) return;
    setTrail((current) => [...current, next].slice(-TRAIL));
  }

  function reveal() {
    if (!station) return;
    setRevealed(true);
    setHint(false);
  }

  function onPointerUp(event: React.PointerEvent<HTMLDivElement>) {
    const field = fieldRef.current;
    if (!field || !station) return;
    const rect = field.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    if (proximityTo(x, y, station.x, station.y) >= 0.82) reveal();
  }

  function tuneAutomatically() {
    if (!station) return;
    setUsingScan(true);
    setPointer(null);
    setTrail([]);
    setScan(Math.round(station.x * 1000));
    reveal();
  }

  const clean = band === "hot" || revealed;

  return (
    <div className="hunt" data-pathname={routerPath ?? ""}>
      <p className={revealed || band === "hot" ? "freq is-hot" : band === "warm" ? "freq is-warm" : "freq"}>
        {readout}
        <span>{revealed ? `Callsign ${station?.callsign}` : "MHz · sweep the cabinet"}</span>
      </p>

      <div
        ref={fieldRef}
        className="hunt-field"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          place(event);
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId) || event.pointerType === "mouse") {
            place(event);
          }
        }}
        onPointerUp={onPointerUp}
      >
        {station ? (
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
        {reducedMotion
          ? null
          : trail.map((point, index) => {
              const angle = (index / TRAIL) * Math.PI * 2;
              const ring = 0.045;
              const left = clean && pointer ? pointer.x + Math.cos(angle) * ring : point.x;
              const top = clean && pointer ? pointer.y + Math.sin(angle) * ring : point.y;
              const glyph = clean ? "o" : NOISE[(index * 3) % NOISE.length];
              return (
                <span
                  key={`${index}-${glyph}`}
                  className={clean ? "glyph is-clean" : "glyph"}
                  style={{ left: `${left * 100}%`, top: `${top * 100}%` }}
                  aria-hidden="true"
                >
                  {glyph}
                </span>
              );
            })}
      </div>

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
            setTrail([]);
          }}
        />
      </label>

      <button className="tune" type="button" onClick={tuneAutomatically} disabled={!station || revealed}>
        {revealed ? "Tuned" : "Tune automatically"}
      </button>
    </div>
  );
}