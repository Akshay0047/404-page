"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { FRAGMENTS, type Station } from "../lib/station";
import { LOCK_MHZ, dialStart, isLocked } from "../lib/tune";
import { FineTune } from "./FineTune";
import { useSound } from "./SoundProvider";

const CELL = 5;
const INK = "#f0646a";
const BONE = "#ece3d3";
const PHOS = "#8fd68a";
const CAB = "#100b0d";
const DIM = "#b8474c";

type Band = "cold" | "warm" | "hot";

export function Chassis({
  readout,
  callsign,
  band,
  proximity,
  tick,
  pan,
  hint,
  revealed,
  tuneDisabled,
  onTuneAuto,
  station,
  forceLock,
  onMhz,
  onSettle,
  onGlass,
}: {
  readout: string;
  callsign: string;
  band: Band;
  proximity: number;
  tick: number;
  pan: number;
  hint: boolean;
  revealed: boolean;
  tuneDisabled: boolean;
  onTuneAuto: () => void;
  station: Station | null;
  forceLock: boolean;
  onMhz?: (mhz: number) => void;
  onSettle?: () => void;
  onGlass?: () => void;
}) {
  const { muted, toggleMute, live, waveform } = useSound();
  const rootRef = useRef<HTMLElement>(null);
  const glassRef = useRef<HTMLDivElement>(null);
  const blurRef = useRef<HTMLCanvasElement>(null);
  const sharpRef = useRef<HTMLCanvasElement>(null);
  const wireRef = useRef<SVGSVGElement>(null);
  const bandRef = useRef<HTMLElement>(null);
  const tickRef = useRef<HTMLElement>(null);
  const panRef = useRef<HTMLElement>(null);
  const mhzRef = useRef(0);
  const releasedRef = useRef(false);
  const onMhzRef = useRef(onMhz);
  const onSettleRef = useRef(onSettle);
  const liveRef = useRef(live);
  const mutedRef = useRef(muted);
  const waveRef = useRef(waveform);
  const bandName = useRef(band);
  const proxRef = useRef(proximity);
  const tickVal = useRef(tick);
  const panVal = useRef(pan);
  const readRef = useRef(readout);
  const signRef = useRef(callsign);
  const [settled, setSettled] = useState(false);
  const [spoken, setSpoken] = useState("");
  const [dialOpen, setDialOpen] = useState(false);
  const revealedRef = useRef(revealed);
  const stationRef = useRef(station);
  const onGlassRef = useRef(onGlass);
  onGlassRef.current = onGlass;

  releasedRef.current = settled;
  onMhzRef.current = onMhz;
  onSettleRef.current = onSettle;
  liveRef.current = live;
  mutedRef.current = muted;
  waveRef.current = waveform;
  bandName.current = band;
  proxRef.current = proximity;
  tickVal.current = tick;
  panVal.current = pan;
  revealedRef.current = revealed;
  stationRef.current = station;
  readRef.current = readout;
  signRef.current = callsign;

  const fragment = station ? (FRAGMENTS[station.fragmentIndex] ?? FRAGMENTS[0]) : "";

  const onDialMhz = useCallback((value: number) => {
    mhzRef.current = value;
    onMhzRef.current?.(value);
  }, []);

  const onDialSettle = useCallback(() => {
    setSettled(true);
    onSettleRef.current?.();
  }, []);

  useEffect(() => {
    if (!station) {
      mhzRef.current = 0;
      setSettled(false);
      return;
    }
    mhzRef.current = forceLock ? LOCK_MHZ : dialStart(station.x);
    setSettled(forceLock);
  }, [station, forceLock]);

  useEffect(() => {
    if (!station) {
      setDialOpen(false);
      return;
    }
    const bay = rootRef.current?.querySelector(".dial-bay");
    const dial = bay?.querySelector(".dial");
    if (!(bay instanceof HTMLElement) || !(dial instanceof HTMLElement)) return;
    const reduced =
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      document.documentElement.dataset.calm === "1";
    const full = Math.ceil(dial.getBoundingClientRect().height + 2);
    if (reduced || full < 8) {
      setDialOpen(true);
      const frame = requestAnimationFrame(() => {
        bay.scrollIntoView({ behavior: "auto", block: "center" });
      });
      return () => cancelAnimationFrame(frame);
    }

    const easing = "cubic-bezier(0.16, 0.84, 0.32, 1)";
    const reveal = bay.animate(
      [
        { height: "0px", opacity: 0 },
        { height: `${full}px`, opacity: 1 },
      ],
      { duration: 900, easing, fill: "forwards" },
    );
    const rise = dial.animate(
      [{ transform: "translateY(1rem)" }, { transform: "translateY(0px)" }],
      { duration: 900, easing, fill: "forwards" },
    );

    const anchor = bay.getBoundingClientRect().top + window.scrollY;
    const desired = Math.max(0, anchor + full - (window.innerHeight - 28));
    const from = window.scrollY;
    let frame = 0;
    let stopped = false;
    const started = performance.now();
    const follow = (now: number) => {
      const t = Math.min(1, (now - started) / 900);
      const eased = 1 - (1 - t) ** 3;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const y = Math.min(from + (desired - from) * eased, Math.max(0, max));
      window.scrollTo(0, y);
      if (!stopped && t < 1) frame = requestAnimationFrame(follow);
    };
    frame = requestAnimationFrame(follow);

    reveal.finished.then(() => {
      if (stopped) return;
      setDialOpen(true);
    }).catch(() => {});

    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      reveal.cancel();
      rise.cancel();
    };
  }, [station]);

  useEffect(() => {
    if (!revealed) return;
    rootRef.current?.dispatchEvent(new Event("deadair-clear"));
  }, [revealed]);

  useEffect(() => {
    const id = window.setInterval(() => {
      const line = `${readRef.current} megahertz. ${signRef.current}`.trim();
      const extra = releasedRef.current && fragment ? ` ${fragment}` : "";
      setSpoken(line + extra);
    }, 1000);
    return () => window.clearInterval(id);
  }, [fragment]);

  useEffect(() => {
    const glass = glassRef.current;
    const blur = blurRef.current;
    const sharp = sharpRef.current;
    const root = rootRef.current;
    if (!glass || !blur || !sharp || !root) return;
    const btx = blur.getContext("2d");
    const stx = sharp.getContext("2d");
    if (!btx || !stx) return;

    const maskCanvas = document.createElement("canvas");
    const maskCtx = maskCanvas.getContext("2d");
    const wordCanvas = document.createElement("canvas");
    const wordCtx = wordCanvas.getContext("2d");
    const fullMask = document.createElement("canvas");
    const fullCtx = fullMask.getContext("2d");
    const scopeCanvas = document.createElement("canvas");
    const scopeCtx = scopeCanvas.getContext("2d");
    const grain = document.createElement("canvas");
    grain.width = 64;
    grain.height = 64;
    const grainCtx = grain.getContext("2d");
    if (!maskCtx || !wordCtx || !fullCtx || !scopeCtx || !grainCtx) return;
    const grit = grainCtx.createImageData(64, 64);
    for (let i = 0; i < grit.data.length; i += 4) {
      const v = (i * 13) % 255;
      grit.data[i] = grit.data[i + 1] = grit.data[i + 2] = v;
      grit.data[i + 3] = 32;
    }
    grainCtx.putImageData(grit, 0, 0);

    let cols = 0;
    let rows = 0;
    let mask = new Float32Array(0);
    let writing = new Float32Array(0);
    let maskImg: ImageData | null = null;
    const drops = Array.from({ length: 24 }, () => ({
      x: 0, y: 0, r: 2, v: 0, wait: 0, stick: 0, seed: 0, trail: 0, alive: false,
    }));
    const trail = Array.from({ length: 48 }, () => ({ x: 0, y: 0, r: 1, life: 0, max: 1 }));
    const beads = Array.from({ length: 42 }, (_, i) => ({
      x: ((i * 47) % 100) / 100,
      y: ((i * 29) % 100) / 100,
      r: 1.4 + (i % 4) * 0.7,
    }));
    const angle = [0, 0, 0];
    const vel = [0, 0, 0];
    const writeBox = { x0: 0, x1: 1 };
    const lastPtr = { x: 0, y: 0, on: false };
    let writeP = 0;
    let wrote = false;
    let clock = 0;
    let nextRain = 1.4;
    let wipeAcc = 0;
    let wave = -1;
    let wireA = 2;
    let wireV = 0;
    let phase = 0;
    let last = performance.now();
    let frames = 0;
    let fpsStamp = last;
    let raf = 0;
    let running = true;
    let visible = true;
    let quiet = false;
    let narrow = false;
    let cssW = 0;
    let cssH = 0;
    let pointerDown = false;
    let traceOn = false;
    let smearLevel = 0;

    const quietNow = () =>
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      document.documentElement.dataset.calm === "1";

    const shownAt = (i: number) => {
      let v = mask[i] || 0;
      if (writeP > 0 && writing.length === mask.length) {
        const w = writing[i];
        if (w > 0) {
          const x = i % cols;
          const span = Math.max(1, writeBox.x1 - writeBox.x0);
          const head = writeBox.x0 + span * writeP;
          const edge = (head - x) / 4;
          const reveal = edge <= 0 ? 0 : edge >= 1 ? 1 : edge;
          v = Math.max(v, w * reveal);
        }
      }
      return v > 1 ? 1 : v;
    };

    const paintMask = () => {
      if (!maskImg) return;
      const data = maskImg.data;
      for (let i = 0; i < mask.length; i += 1) {
        const a = (shownAt(i) * 255) | 0;
        const p = i * 4;
        data[p] = 255;
        data[p + 1] = 255;
        data[p + 2] = 255;
        data[p + 3] = a;
      }
      maskCtx.putImageData(maskImg, 0, 0);
    };

    const stamp = (px: number, py: number, radius: number, strength: number) => {
      const gx = px / CELL;
      const gy = py / CELL;
      const reach = radius / CELL;
      if (reach <= 0) return;
      const x0 = Math.max(0, Math.floor(gx - reach));
      const x1 = Math.min(cols - 1, Math.ceil(gx + reach));
      const y0 = Math.max(0, Math.floor(gy - reach));
      const y1 = Math.min(rows - 1, Math.ceil(gy + reach));
      for (let j = y0; j <= y1; j += 1) {
        for (let i = x0; i <= x1; i += 1) {
          const d = Math.hypot(i + 0.5 - gx, j + 0.5 - gy) / reach;
          if (d >= 1) continue;
          const f = d < 0.5 ? 1 : 1 - (d - 0.5) / 0.5;
          const soft = f * f * (3 - 2 * f);
          const k = j * cols + i;
          const val = soft * strength;
          if (val > mask[k]) mask[k] = val;
        }
      }
    };

    const spawnDrop = (x: number, y: number, r: number, wait: number) => {
      for (let i = 0; i < drops.length; i += 1) {
        if (drops[i].alive) continue;
        const drop = drops[i];
        drop.alive = true;
        drop.x = x;
        drop.y = y;
        drop.r = r;
        drop.v = 0;
        drop.wait = wait;
        drop.stick = 0;
        drop.seed = Math.random() * 100;
        drop.trail = 0;
        return;
      }
    };

    let awoke = false;
    const awake = () => {
      if (awoke) return;
      awoke = true;
      onGlassRef.current?.();
    };

    const wipePath = (x: number, y: number, radius: number) => {
      if (!lastPtr.on) {
        stamp(x, y, radius, 1.35);
        lastPtr.x = x;
        lastPtr.y = y;
        lastPtr.on = true;
        return;
      }
      const dist = Math.hypot(x - lastPtr.x, y - lastPtr.y);
      if (dist > 220) {
        stamp(x, y, radius, 1.35);
        lastPtr.x = x;
        lastPtr.y = y;
        return;
      }
      const steps = Math.max(1, Math.ceil(dist / (radius * 0.25)));
      for (let s = 1; s <= steps; s += 1) {
        stamp(
          lastPtr.x + ((x - lastPtr.x) * s) / steps,
          lastPtr.y + ((y - lastPtr.y) * s) / steps,
          radius,
          1.35,
        );
      }
      wipeAcc += dist;
      if (wipeAcc > 130 && !quiet) {
        wipeAcc = 0;
        spawnDrop(x + (Math.random() - 0.5) * radius, y + radius * 0.75, 3.5 + Math.random() * 3, 0.15);
      }
      lastPtr.x = x;
      lastPtr.y = y;
    };

    const rainFromLetters = () => {
      const bottoms: number[] = [];
      for (let j = 1; j < rows - 1; j += 1) {
        for (let i = 0; i < cols; i += 1) {
          const k = j * cols + i;
          if (writing[k] > 0.55 && writing[k + cols] < 0.12) bottoms.push(k);
        }
      }
      let spawned = 0;
      while (spawned < 5 && bottoms.length) {
        const pick = (Math.random() * bottoms.length) | 0;
        const k = bottoms[pick];
        bottoms[pick] = bottoms[bottoms.length - 1];
        bottoms.pop();
        const i = k % cols;
        const j = (k - i) / cols;
        spawnDrop((i + 0.5) * CELL, (j + 1) * CELL, 2.2 + Math.random() * 1.5, spawned * 0.55 + Math.random() * 0.5);
        spawned += 1;
      }
    };

    const smear = () => {
      const cx = Math.round(cols * 0.84);
      const cy = Math.round(rows * 0.68);
      for (let y = -4; y <= 4; y += 1) {
        for (let x = -3; x <= 10; x += 1) {
          const px = cx + x;
          const py = cy + y;
          if (px < 0 || py < 0 || px >= cols || py >= rows) continue;
          const e = (x * x) / 40 + (y * y) / 12;
          if (e < 1) mask[py * cols + px] = Math.max(mask[py * cols + px], 0.9);
        }
      }
    };

    const rasterWord = () => {
      wordCanvas.width = cols;
      wordCanvas.height = rows;
      wordCtx.setTransform(1, 0, 0, 1, 0, 0);
      wordCtx.clearRect(0, 0, cols, rows);
      const fontPx = Math.max(10, Math.round(rows * 0.34));
      wordCtx.font = `italic ${fontPx}px "Arial Narrow", sans-serif`;
      wordCtx.textBaseline = "middle";
      wordCtx.fillStyle = "#fff";
      wordCtx.fillText("try finding me", Math.round(cols * 0.08), Math.round(rows * (narrow ? 0.72 : 0.62)));
      const img = wordCtx.getImageData(0, 0, cols, rows);
      writing = new Float32Array(cols * rows);
      let minX = cols;
      let maxX = 0;
      for (let i = 0; i < writing.length; i += 1) {
        const a = img.data[i * 4 + 3] / 255;
        writing[i] = a;
        if (a > 0.2) {
          const x = i % cols;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
        }
      }
      writeBox.x0 = minX === cols ? 0 : minX;
      writeBox.x1 = Math.max(writeBox.x0 + 1, maxX);
    };

    const resize = () => {
      const rect = glass.getBoundingClientRect();
      cssW = Math.max(1, rect.width);
      cssH = Math.max(1, rect.height);
      narrow = cssW < 520;
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      for (const canvas of [blur, sharp]) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
        const ctx = canvas.getContext("2d");
        ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      cols = Math.max(8, Math.round(cssW / CELL));
      rows = Math.max(8, Math.round(cssH / CELL));
      maskCanvas.width = cols;
      maskCanvas.height = rows;
      fullMask.width = Math.round(cssW * dpr);
      fullMask.height = Math.round(cssH * dpr);
      mask = new Float32Array(cols * rows);
      maskImg = maskCtx.createImageData(cols, rows);
      scopeCanvas.width = 180;
      scopeCanvas.height = 96;
      writeP = 0;
      wrote = false;
      clock = 0;
      nextRain = 1.4;
      wipeAcc = 0;
      lastPtr.on = false;
      for (let i = 0; i < drops.length; i += 1) drops[i].alive = false;
      for (let i = 0; i < trail.length; i += 1) trail[i].life = 0;
      wave = releasedRef.current ? 2 : -1;
      rasterWord();
      if (quiet || releasedRef.current) {
        mask.fill(1);
        writeP = 1;
        traceOn = true;
        awake();
      } else {
        smear();
        let smearSum = 0;
        for (let i = 0; i < mask.length; i += 1) smearSum += mask[i] > 1 ? 1 : mask[i];
        smearLevel = mask.length ? smearSum / mask.length : 0;
      }
    };

    const color = () => {
      if (releasedRef.current || (stationRef.current && isLocked(mhzRef.current))) return PHOS;
      if (bandName.current === "hot") return PHOS;
      if (bandName.current === "warm") return INK;
      return BONE;
    };

    const drawPlate = (ctx: CanvasRenderingContext2D, foggy: boolean) => {
      ctx.clearRect(0, 0, cssW, cssH);
      ctx.fillStyle = CAB;
      ctx.fillRect(0, 0, cssW, cssH);
      const scopeX = narrow ? 12 : cssW * 0.56;
      const scopeY = narrow ? cssH * 0.5 : 16;
      const scopeW = narrow ? cssW - 24 : cssW * 0.4;
      const scopeH = narrow ? cssH * 0.36 : cssH - 32;
      ctx.save();
      if (foggy) ctx.filter = "blur(5px)";
      ctx.fillStyle = color();
      ctx.font = `${Math.max(42, Math.round(cssW * (narrow ? 0.16 : 0.11)))}px "Lucida Console", monospace`;
      ctx.textBaseline = "middle";
      ctx.fillText(readRef.current, narrow ? 16 : 18, narrow ? cssH * 0.28 : cssH * 0.42);
      ctx.filter = "none";
      ctx.fillStyle = "#a39a8d";
      ctx.font = `600 ${Math.max(11, Math.round(cssW * 0.02))}px "Arial Narrow", sans-serif`;
      ctx.fillText(signRef.current ? `CALL ${signRef.current}` : "MHz", narrow ? 16 : 18, narrow ? cssH * 0.4 : cssH * 0.58);
      ctx.drawImage(scopeCanvas, scopeX, scopeY, scopeW, scopeH);
      if (foggy) {
        ctx.fillStyle = "rgba(236, 227, 211, 0.5)";
        ctx.fillRect(0, 0, cssW, cssH);
        ctx.globalAlpha = 0.35;
        ctx.drawImage(grain, 0, 0, cssW, cssH);
        ctx.globalAlpha = 1;
        for (let i = 0; i < beads.length; i += 1) {
          const bead = beads[i];
          const cx = (bead.x * cols) | 0;
          const cy = (bead.y * rows) | 0;
          if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) continue;
          if (shownAt(cy * cols + cx) > 0.4) continue;
          if (writing.length === cols * rows && writing[cy * cols + cx] > 0.35) continue;
          const bx = bead.x * cssW;
          const by = bead.y * cssH;
          ctx.beginPath();
          ctx.fillStyle = "rgba(236, 227, 211, 0.42)";
          ctx.arc(bx, by, bead.r + 1.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.fillStyle = "rgba(255, 250, 240, 0.7)";
          ctx.arc(bx - bead.r * 0.28, by - bead.r * 0.34, Math.max(0.6, bead.r * 0.36), 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.strokeStyle = "rgba(16, 11, 13, 0.35)";
          ctx.lineWidth = 0.7;
          ctx.arc(bx, by, bead.r + 0.6, 0.2 * Math.PI, 0.85 * Math.PI);
          ctx.stroke();
        }
      }
      ctx.restore();
    };

    const drawScope = (dt: number) => {
      const g = scopeCtx;
      const w = scopeCanvas.width;
      const h = scopeCanvas.height;
      if (quiet) g.clearRect(0, 0, w, h);
      else {
        g.fillStyle = "rgba(16, 11, 13, 0.22)";
        g.fillRect(0, 0, w, h);
      }
      g.strokeStyle = "rgba(184, 71, 76, 0.28)";
      g.lineWidth = 1;
      g.strokeRect(1, 1, w - 2, h - 2);
      const lockedNow = releasedRef.current || (stationRef.current !== null && isLocked(mhzRef.current));
      const held = revealedRef.current;
      const warm = bandName.current !== "cold";
      g.strokeStyle = lockedNow ? PHOS : warm ? BONE : INK;
      g.lineWidth = 1.35;
      g.beginPath();
      if (!traceOn) {
        g.moveTo(2, h / 2);
        g.lineTo(w - 2, h / 2);
        g.stroke();
        root.dataset.trace = "off";
        return;
      }
      const breathe = quiet || held ? 0.62 : 0.16 + 0.84 * (0.5 + 0.5 * Math.sin(clock * 1.35));
      const amp = (lockedNow ? 0.4 : warm ? 0.34 : 0.28) * breathe;
      if (!quiet && !held) phase += dt * 1.15;
      const cycles = 8;
      for (let i = 0; i < w; i += 1) {
        const t = i / Math.max(1, w - 1);
        const y = h / 2 - Math.sin(t * Math.PI * 2 * cycles + phase) * (h * 0.5 - 3) * amp;
        if (i === 0) g.moveTo(i, y);
        else g.lineTo(i, y);
      }
      g.stroke();
      root.dataset.trace = "on";
      root.dataset.amp = breathe.toFixed(2);
    };

    const tickFrame = (now: number) => {
      raf = 0;
      if (!running || document.hidden || !visible) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      frames += 1;
      if (now - fpsStamp > 500) {
        root.dataset.fps = String(Math.round((frames * 1000) / (now - fpsStamp)));
        frames = 0;
        fpsStamp = now;
      }

      if (!quiet) {
        clock += dt;
        const elapsed = clock - 0.5;
        writeP = elapsed <= 0 ? 0 : Math.min(1, elapsed / 2.4);
        if (!wrote && writeP >= 1 && writing.length) {
          wrote = true;
          rainFromLetters();
        }
        if (clock > nextRain) {
          nextRain = clock + 0.9 + Math.random() * 1.6;
          const x = Math.random() * cssW;
          const y = Math.random() * cssH * 0.72;
          const i = Math.min(cols - 1, Math.max(0, (x / CELL) | 0));
          const j = Math.min(rows - 1, Math.max(0, (y / CELL) | 0));
          if (shownAt(j * cols + i) < 0.2) spawnDrop(x, y, 2.4 + Math.random() * 2.4, 0.25 + Math.random() * 1.4);
        }
        for (let i = 0; i < drops.length; i += 1) {
          const drop = drops[i];
          if (!drop.alive) continue;
          if (drop.wait > 0) {
            drop.wait -= dt;
            continue;
          }
          if (drop.stick > 0) {
            drop.stick -= dt;
            drop.v *= Math.exp(-dt * 20);
          } else {
            drop.v = Math.min(35 + drop.r * 32, drop.v + 700 * dt);
            if (Math.random() < dt * 1.1) drop.stick = 0.06 + Math.random() * 0.4;
          }
          const px = drop.x;
          const py = drop.y;
          drop.y += drop.v * dt;
          drop.x += Math.sin(drop.y * 0.045 + drop.seed) * drop.v * dt * 0.12;
          const fall = drop.y - py;
          const steps = Math.max(1, Math.ceil(Math.abs(fall) / 3));
          for (let s = 1; s <= steps; s += 1) {
            stamp(px + ((drop.x - px) * s) / steps, py + (fall * s) / steps, drop.r * 1.25, 1.25);
          }
          drop.trail += fall;
          if (drop.trail > 14) {
            drop.trail = 0;
            for (let b = 0; b < trail.length; b += 1) {
              if (trail[b].life > 0) continue;
              trail[b].x = drop.x;
              trail[b].y = drop.y - drop.r;
              trail[b].r = drop.r * 0.34;
              trail[b].life = 2.6 + Math.random() * 2;
              trail[b].max = trail[b].life;
              break;
            }
            drop.r *= 0.985;
          }
          if (drop.y > cssH + 24 || drop.r < 1.15) drop.alive = false;
        }
        for (let i = 0; i < trail.length; i += 1) {
          if (trail[i].life > 0) trail[i].life -= dt;
        }
      }

      if (releasedRef.current && wave < 0) wave = 0;
      if (wave >= 0 && wave < 1.2) {
        wave += dt * 1.6;
        const edge = wave * cols;
        for (let x = 0; x < cols; x += 1) {
          if (x > edge) continue;
          for (let y = 0; y < rows; y += 1) mask[y * cols + x] = 1;
        }
      }

      if (!traceOn && !quiet && mask.length) {
        let open = 0;
        for (let i = 0; i < mask.length; i += 1) open += mask[i] > 1 ? 1 : mask[i];
        if (open / mask.length > smearLevel + 0.045) {
          traceOn = true;
          awake();
        }
      }

      const holdClear = revealedRef.current || (releasedRef.current && wave >= 1);
      if (!quiet && !holdClear) {
        const loss = 0.13 * dt;
        for (let i = 0; i < mask.length; i += 1) {
          if (mask[i] > 0) mask[i] = Math.max(0, mask[i] - loss);
        }
      }

      let sum = 0;
      for (let i = 0; i < mask.length; i += 1) sum += shownAt(i);
      const mean = mask.length ? sum / mask.length : 0;
      root.dataset.glass = mean > 0.9 ? "clear" : mean > 0.08 ? "wipe" : "fog";

      paintMask();
      drawScope(dt);
      drawPlate(btx, true);
      drawPlate(stx, false);
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      fullCtx.setTransform(1, 0, 0, 1, 0, 0);
      fullCtx.clearRect(0, 0, fullMask.width, fullMask.height);
      fullCtx.imageSmoothingEnabled = true;
      fullCtx.drawImage(maskCanvas, 0, 0, fullMask.width, fullMask.height);
      stx.save();
      stx.setTransform(1, 0, 0, 1, 0, 0);
      stx.globalCompositeOperation = "destination-in";
      stx.imageSmoothingEnabled = false;
      stx.drawImage(fullMask, 0, 0);
      stx.restore();
      stx.setTransform(dpr, 0, 0, dpr, 0, 0);
      stx.globalCompositeOperation = "source-over";
      for (let i = 0; i < trail.length; i += 1) {
        const bead = trail[i];
        if (bead.life <= 0) continue;
        stx.beginPath();
        stx.fillStyle = `rgba(236, 227, 211, ${0.45 * (bead.life / bead.max)})`;
        stx.arc(bead.x, bead.y, bead.r, 0, Math.PI * 2);
        stx.fill();
      }
      for (let i = 0; i < drops.length; i += 1) {
        const drop = drops[i];
        if (!drop.alive || drop.wait > 0) continue;
        const stretch = 1 + Math.min(0.7, drop.v / 220);
        stx.beginPath();
        stx.strokeStyle = "rgba(236, 227, 211, 0.55)";
        stx.lineWidth = Math.max(1.2, drop.r * 0.45);
        stx.moveTo(drop.x, drop.y - drop.r * 0.15);
        stx.lineTo(drop.x, drop.y - drop.r * (2.1 + stretch));
        stx.stroke();
        stx.save();
        stx.translate(drop.x, drop.y);
        stx.scale(0.7, stretch);
        stx.beginPath();
        stx.fillStyle = "rgba(16, 11, 13, 0.45)";
        stx.arc(0, drop.r * 0.15, drop.r, 0, Math.PI * 2);
        stx.fill();
        stx.beginPath();
        stx.fillStyle = "rgba(236, 227, 211, 0.55)";
        stx.arc(0, -drop.r * 0.05, drop.r * 0.82, 0, Math.PI * 2);
        stx.fill();
        stx.beginPath();
        stx.fillStyle = "rgba(255, 250, 240, 0.9)";
        stx.arc(-drop.r * 0.26, -drop.r * 0.38, Math.max(0.7, drop.r * 0.3), 0, Math.PI * 2);
        stx.fill();
        stx.restore();
      }

      const goals = [proxRef.current, tickVal.current, (panVal.current - 0.5) * 2 * 0.5 + 0.5];
      const twitchOn = !revealedRef.current;
      for (let i = 0; i < 3; i += 1) {
        const twitch = twitchOn ? Math.sin(now / 170 + i * 1.7) * (1 - proxRef.current) * 7 : 0;
        const goal = -42 + goals[i] * 84 + twitch;
        vel[i] += ((goal - angle[i]) * 34 - vel[i] * 8) * dt;
        angle[i] += vel[i] * dt;
      }
      if (bandRef.current) bandRef.current.style.transform = `rotate(${angle[0]}deg)`;
      if (tickRef.current) tickRef.current.style.transform = `rotate(${angle[1]}deg)`;
      if (panRef.current) panRef.current.style.transform = `rotate(${angle[2]}deg)`;

      if (!quiet && wireRef.current) {
        const target = Math.sin(now / 680) * 6;
        wireV += ((target - wireA) * 18 - wireV * 3.2) * dt;
        wireA += wireV * dt;
        wireRef.current.style.transform = `rotate(${wireA}deg)`;
      }

      raf = requestAnimationFrame(tickFrame);
    };

    const arm = () => {
      if (!running || raf || document.hidden || !visible) return;
      last = performance.now();
      raf = requestAnimationFrame(tickFrame);
    };

    const onGlassMove = (event: PointerEvent) => {
      if (quiet) return;
      if (event.target instanceof Element && event.target.closest("button, a")) return;
      const rect = glass.getBoundingClientRect();
      const radius = event.pointerType === "touch" ? 56 : pointerDown || event.buttons > 0 ? 58 : 38;
      wipePath(event.clientX - rect.left, event.clientY - rect.top, radius);
      arm();
    };
    const onGlassDown = (event: PointerEvent) => {
      if (event.pointerType !== "touch") pointerDown = true;
      onGlassMove(event);
    };
    const onGlassUp = (event: Event) => {
      pointerDown = false;
      if (event instanceof PointerEvent && event.pointerType === "touch") lastPtr.on = false;
    };
    const onGlassLeave = (event: Event) => {
      if (event instanceof PointerEvent && event.pointerType === "touch") return;
      pointerDown = false;
      lastPtr.on = false;
    };

    glass.addEventListener("pointermove", onGlassMove as unknown as EventListener);
    glass.addEventListener("pointerdown", onGlassDown as unknown as EventListener);
    glass.addEventListener("pointerup", onGlassUp);
    glass.addEventListener("pointerleave", onGlassLeave);

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible) {
        cancelAnimationFrame(raf);
        raf = 0;
        return;
      }
      arm();
    });
    observer.observe(root);

    const onVis = () => {
      if (document.hidden) {
        cancelAnimationFrame(raf);
        raf = 0;
        return;
      }
      arm();
    };

    const onCalm = () => {
      quiet = quietNow();
      if (quiet) {
        mask.fill(1);
        traceOn = true;
        root.dataset.glass = "clear";
        awake();
      }
      arm();
    };

    quiet = quietNow();
    resize();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("deadair-calm", onCalm);
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    mq.addEventListener("change", onCalm);
    const resizeObserver = new ResizeObserver(() => resize());
    resizeObserver.observe(glass);
    arm();

    const clearGlass = () => {
      mask.fill(1);
      traceOn = true;
      root.dataset.glass = "clear";
      awake();
    };
    root.addEventListener("deadair-clear", clearGlass);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      observer.disconnect();
      resizeObserver.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("deadair-calm", onCalm);
      mq.removeEventListener("change", onCalm);
      glass.removeEventListener("pointermove", onGlassMove as unknown as EventListener);
      glass.removeEventListener("pointerdown", onGlassDown as unknown as EventListener);
      glass.removeEventListener("pointerup", onGlassUp);
      glass.removeEventListener("pointerleave", onGlassLeave);
      root.removeEventListener("deadair-clear", clearGlass);
    };
  }, []);

  return (
    <section className="chassis" ref={rootRef} aria-label="Receiver chassis">
      <span className="screw screw-a" aria-hidden="true" />
      <span className="screw screw-b" aria-hidden="true" />
      <span className="screw-hole" aria-hidden="true" />
      <p className="tape-label">do not touch. 04:04.</p>
      <svg className="loose-wire" viewBox="0 0 40 140" aria-hidden="true" ref={wireRef}>
        <path d="M20 0 C 24 28, 8 46, 18 78 C 26 104, 12 120, 16 140" fill="none" stroke={DIM} strokeWidth="2" />
        <circle cx="16" cy="138" r="3" fill="#a39a8d" />
      </svg>
      <span className={settled ? "lamp is-locked" : "lamp is-weak"} aria-hidden="true" />
      <div className="bay">
        <div className="glass" ref={glassRef}>
          <canvas ref={blurRef} className="glass-layer" aria-hidden="true" />
          <canvas ref={sharpRef} className="glass-layer glass-sharp" aria-hidden="true" />
          <span className="glass-glare" aria-hidden="true" />
          <svg className="glass-crack" viewBox="0 0 80 80" aria-hidden="true">
            <path d="M10 8 L30 26 L20 28 L44 52" fill="none" stroke={BONE} strokeWidth="0.7" />
            <path d="M30 26 L48 18" fill="none" stroke={BONE} strokeWidth="0.45" />
          </svg>
          <p className="sr-only" aria-live="polite">
            {spoken}
          </p>
        </div>
        <div className="meter-row" aria-hidden="true">
          <div className="gauge">
            <span>Band</span>
            <i ref={bandRef} />
          </div>
          <div className="gauge">
            <span>Tick</span>
            <i ref={tickRef} />
          </div>
          <div className="gauge">
            <span>Pan</span>
            <i ref={panRef} />
          </div>
        </div>
      </div>
      {station ? (
        <div className={dialOpen ? "dial-bay is-open" : "dial-bay"}>
          <div className="dial-clip">
            <FineTune station={station} forceLock={forceLock} onMhz={onDialMhz} onSettle={onDialSettle} />
          </div>
        </div>
      ) : null}
      {hint ? (
        <p className="hint">
          <span className="hint-fine">Move slowly. The signal is closer to the warm side.</span>
          <span className="hint-coarse">Drag a finger. A small mark shows where the piece is.</span>
        </p>
      ) : null}
      <div className="chassis-foot">
        <button className="tune" type="button" onClick={onTuneAuto} disabled={tuneDisabled}>
          {revealed ? "Tuned" : "Tune automatically"}
        </button>
        <button className="clear-glass" type="button" onClick={() => rootRef.current?.dispatchEvent(new Event("deadair-clear"))}>
          Clear the glass
        </button>
        <button className="mute" type="button" aria-pressed={muted} onClick={toggleMute}>
          {muted ? "Unmute" : "Mute"}
        </button>
      </div>
    </section>
  );
}
