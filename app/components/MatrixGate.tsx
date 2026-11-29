"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { useSound } from "./SoundProvider";

const INK = "#f0646a";
const INK_RGB = "240, 100, 106";
const STEP = 1 / 120;
const K = 90;
const ZETA = 0.35;
const EASE_MS = 380;
const STAGGER_MS = 400;
const THICK = 2;

const FONT: Record<string, string[]> = {
  S: [" ####", "#    ", "#    ", " ### ", "    #", "    #", "#### "],
  T: ["#####", "  #  ", "  #  ", "  #  ", "  #  ", "  #  ", "  #  "],
  A: [" ### ", "#   #", "#   #", "#####", "#   #", "#   #", "#   #"],
  R: ["#### ", "#   #", "#   #", "#### ", "# #  ", "#  # ", "#   #"],
};

const PLAY = ["#   ", "##  ", "### ", "####", "### ", "##  ", "#   "];

const BURST = `
.gate-burst {
  position: absolute;
  z-index: 3;
  top: 1.25rem;
  left: 1.25rem;
  display: grid;
  grid-template-columns: repeat(3, 7px);
  grid-template-rows: repeat(3, 7px);
  gap: 5px;
  pointer-events: none;
}
.gate-burst i {
  display: block;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: ${INK};
  animation: gate-dot 1.1s linear infinite;
}
.gate-burst i:nth-child(1) { animation-delay: 0.28s; }
.gate-burst i:nth-child(2) { animation-delay: 0.12s; }
.gate-burst i:nth-child(3) { animation-delay: 0.28s; }
.gate-burst i:nth-child(4) { animation-delay: 0.12s; }
.gate-burst i:nth-child(5) { animation-delay: 0s; }
.gate-burst i:nth-child(6) { animation-delay: 0.12s; }
.gate-burst i:nth-child(7) { animation-delay: 0.28s; }
.gate-burst i:nth-child(8) { animation-delay: 0.12s; }
.gate-burst i:nth-child(9) { animation-delay: 0.28s; }
@keyframes gate-dot {
  0%, 18%, 100% { transform: scale(1); background: ${INK}; }
  32% { transform: scale(1.18); background: #f1e6d6; }
  70% { transform: scale(1); background: ${INK}; }
}
.matrix-gate .matrix-start,
.matrix-gate .matrix-start:hover,
.matrix-gate .matrix-start:active {
  transform: none !important;
  background: transparent !important;
  color: transparent !important;
  border: 0 !important;
  box-shadow: none !important;
  min-height: 0 !important;
  margin: 0 !important;
  padding: 0 !important;
  letter-spacing: 0 !important;
  font-size: 0 !important;
  gap: 0 !important;
}
.matrix-gate .matrix-start:focus-visible {
  outline: 2px solid ${INK};
  outline-offset: 4px;
}
`;

type Lattice = {
  cols: number;
  rows: number;
  n: number;
  pitch: number;
  padX: number;
  padY: number;
  baseX: Float32Array;
  baseY: Float32Array;
  lit: Float32Array;
  litTarget: Float32Array;
  litFrom: Float32Array;
  litAt: Float32Array;
  jitter: Float32Array;
  ox: Float32Array;
  oy: Float32Array;
  vx: Float32Array;
  vy: Float32Array;
  four: Uint8Array;
  tower: Uint8Array;
  pill: Uint8Array;
  active: Int32Array;
  inActive: Uint8Array;
  activeCount: number;
  rowShift: Int8Array;
  pillBox: { x: number; y: number; w: number; h: number };
  fig: { minX: number; minY: number; maxX: number; maxY: number };
};

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}

function clipLength(x0: number, y0: number, x1: number, y1: number, left: number, top: number, right: number, bot: number) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  let t0 = 0;
  let t1 = 1;
  const p = [-dx, dx, -dy, dy];
  const q = [x0 - left, right - x0, y0 - top, bot - y0];
  for (let i = 0; i < 4; i += 1) {
    if (p[i] === 0) {
      if (q[i] < 0) return 0;
      continue;
    }
    const t = q[i] / p[i];
    if (p[i] < 0) {
      if (t > t1) return 0;
      if (t > t0) t0 = t;
    } else {
      if (t < t0) return 0;
      if (t < t1) t1 = t;
    }
  }
  if (t0 >= t1) return 0;
  return Math.hypot(dx, dy) * (t1 - t0);
}

function smooth(t: number) {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

function cover(mask: Uint8Array, cols: number, rows: number, x: number, y: number, radius: number) {
  const r2 = radius * radius;
  const x0 = Math.max(0, Math.floor(x - radius));
  const x1 = Math.min(cols - 1, Math.ceil(x + radius));
  const y0 = Math.max(0, Math.floor(y - radius));
  const y1 = Math.min(rows - 1, Math.ceil(y + radius));
  for (let yy = y0; yy <= y1; yy += 1) {
    for (let xx = x0; xx <= x1; xx += 1) {
      const dx = xx - x;
      const dy = yy - y;
      if (dx * dx + dy * dy <= r2) mask[yy * cols + xx] = 1;
    }
  }
}

function strokePoly(mask: Uint8Array, cols: number, rows: number, pts: number[], radius: number) {
  for (let i = 0; i < pts.length - 2; i += 2) {
    const x0 = pts[i];
    const y0 = pts[i + 1];
    const x1 = pts[i + 2];
    const y1 = pts[i + 3];
    const len = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(1, Math.ceil(len / 0.4));
    for (let s = 0; s <= steps; s += 1) {
      const t = s / steps;
      cover(mask, cols, rows, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, radius);
    }
  }
}

function arcPts(cx: number, cy: number, radius: number, a0: number, a1: number, n = 12) {
  const pts: number[] = [];
  for (let i = 0; i <= n; i += 1) {
    const a = a0 + ((a1 - a0) * i) / n;
    pts.push(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
  }
  return pts;
}

function stampStadium(mask: Uint8Array, cols: number, rows: number, cx: number, cy: number, hw: number, hh: number, radius: number) {
  const cap = Math.min(hw, hh);
  const side = Math.max(0, hh - cap);
  const pts: number[] = [];
  const pushArc = (ox: number, oy: number, a0: number, a1: number) => {
    for (let i = 0; i <= 8; i += 1) {
      const a = a0 + ((a1 - a0) * i) / 8;
      pts.push(ox + Math.cos(a) * cap, oy + Math.sin(a) * cap);
    }
  };
  pushArc(cx, cy - side, Math.PI, Math.PI * 2);
  pts.push(cx + cap, cy + side);
  pushArc(cx, cy + side, 0, Math.PI);
  pts.push(cx - cap, cy - side);
  strokePoly(mask, cols, rows, pts, radius);
}

function stampFour(mask: Uint8Array, cols: number, rows: number, x: number, y: number, w: number, h: number, radius: number) {
  const left = x + radius * 0.55;
  const stem = x + w - radius * 0.55;
  const top = y + radius * 0.15;
  const bot = y + h - radius * 0.15;
  const bar = y + h * 0.58;
  strokePoly(mask, cols, rows, [stem, top, stem, bot], radius);
  strokePoly(mask, cols, rows, [left, bar, stem, bar], radius);
  strokePoly(mask, cols, rows, [left, bar, stem, top], radius);
}

function stamp404(mask: Uint8Array, cols: number, rows: number, x: number, y: number, w: number, h: number) {
  const gap = Math.max(4, Math.round(w * 0.035));
  const dw = (w - gap * 2) / 3;
  const radius = Math.min(THICK, dw * 0.22);
  stampFour(mask, cols, rows, x, y, dw, h, radius);
  stampStadium(mask, cols, rows, x + dw + gap + dw / 2, y + h / 2, dw / 2 - radius, h / 2 - radius * 0.2, radius);
  stampFour(mask, cols, rows, x + (dw + gap) * 2 - 1, y, dw, h, radius);
}

function paren(bowX: number, midY: number, chord: number, sagitta: number, dir: number) {
  const R = (sagitta * sagitta + (chord / 2) ** 2) / (2 * sagitta);
  const half = Math.asin(Math.min(1, chord / 2 / R));
  const ccx = bowX - dir * (R - sagitta);
  const mid = dir < 0 ? Math.PI : 0;
  return arcPts(ccx, midY, R, mid - half, mid + half, 12);
}

function stampTower(mask: Uint8Array, cols: number, rows: number, x: number, y: number, w: number, h: number) {
  const radius = 1.85;
  const cx = x + w / 2;
  const beaconY = y + h * 0.1;
  const ring = Math.max(3.1, h * 0.09);
  strokePoly(mask, cols, rows, arcPts(cx, beaconY, ring, 0, Math.PI * 2, 18), 1.45);
  const arcY = y + h * 0.32;
  const chord = h * 0.5;
  const arcR = 1.65;
  strokePoly(mask, cols, rows, paren(cx - w * 0.42, arcY, chord, h * 0.04, -1), arcR);
  strokePoly(mask, cols, rows, paren(cx - w * 0.26, arcY, chord * 0.78, h * 0.035, -1), arcR);
  strokePoly(mask, cols, rows, paren(cx + w * 0.42, arcY, chord, h * 0.04, 1), arcR);
  strokePoly(mask, cols, rows, paren(cx + w * 0.26, arcY, chord * 0.78, h * 0.035, 1), arcR);
  const apexY = y + h * 0.5;
  const footY = y + h * 0.96;
  const spread = w * 0.36;
  strokePoly(mask, cols, rows, [cx, beaconY + ring + 0.4, cx, apexY], 1.55);
  strokePoly(mask, cols, rows, [cx, apexY, cx - spread, footY], radius);
  strokePoly(mask, cols, rows, [cx, apexY, cx + spread, footY], radius);
  const braces = [0.42, 0.72];
  for (const t of braces) {
    const yy = apexY + (footY - apexY) * t;
    const half = spread * t;
    strokePoly(mask, cols, rows, [cx - half, yy, cx + half, yy], 1.55);
  }
  const y1 = apexY + (footY - apexY) * braces[0];
  const y2 = apexY + (footY - apexY) * braces[1];
  strokePoly(mask, cols, rows, [cx - spread * braces[0], y1, cx + spread * braces[1], y2], 1.25);
  strokePoly(mask, cols, rows, [cx + spread * braces[0], y1, cx - spread * braces[1], y2], 1.25);
}

function insideRound(px: number, py: number, x: number, y: number, w: number, h: number, r: number) {
  if (px < x || py < y || px > x + w || py > y + h) return false;
  if (px >= x + r && px <= x + w - r) return true;
  if (py >= y + r && py <= y + h - r) return true;
  const cx = px < x + r ? x + r : x + w - r;
  const cy = py < y + r ? y + r : y + h - r;
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy <= r * r;
}

function stampGlyph(mask: Uint8Array, cols: number, rows: number, glyph: string[], gx: number, gy: number) {
  for (let y = 0; y < glyph.length; y += 1) {
    for (let x = 0; x < glyph[y].length; x += 1) {
      if (glyph[y][x] !== "#") continue;
      const c = gx + x;
      const r = gy + y;
      if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
      mask[r * cols + c] = 1;
    }
  }
}

function stampPill(mask: Uint8Array, cols: number, rows: number, top: number) {
  const glyphs = ["S", "T", "A", "R", "T"].map((letter) => FONT[letter]);
  const gap = 1;
  const textW = glyphs.reduce((sum, glyph) => sum + glyph[0].length, 0) + gap * (glyphs.length - 1);
  const innerW = textW + 3 + PLAY[0].length;
  const innerH = 7;
  const pad = 1;
  const w = innerW + pad * 2 + 2;
  const h = innerH + pad * 2 + 2;
  let x = Math.round((cols - w) / 2);
  let y = top;
  x = clamp(x, 1, Math.max(1, cols - w - 1));
  y = clamp(y, 1, Math.max(1, rows - h - 1));
  const r = Math.floor(h / 2);
  for (let j = 0; j < h; j += 1) {
    for (let i = 0; i < w; i += 1) {
      const px = x + i + 0.5;
      const py = y + j + 0.5;
      const shell = insideRound(px, py, x, y, w, h, r);
      const hole = insideRound(px, py, x + 1, y + 1, w - 2, h - 2, Math.max(0, r - 1));
      if (shell && !hole) mask[(y + j) * cols + (x + i)] = 1;
    }
  }
  let cursor = x + 1 + pad;
  const gy = y + 1 + pad;
  for (const glyph of glyphs) {
    stampGlyph(mask, cols, rows, glyph, cursor, gy);
    cursor += glyph[0].length + gap;
  }
  stampGlyph(mask, cols, rows, PLAY, cursor + 2, gy);
  return { x, y, w, h };
}

function makeSprite() {
  const size = 48;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const glow = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  glow.addColorStop(0, `rgba(${INK_RGB}, 0.42)`);
  glow.addColorStop(0.2, `rgba(${INK_RGB}, 0.14)`);
  glow.addColorStop(1, `rgba(${INK_RGB}, 0)`);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);
  return canvas;
}

function makeVignette(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(w));
  canvas.height = Math.max(1, Math.ceil(h));
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const glow = ctx.createRadialGradient(w * 0.5, h * 0.46, Math.min(w, h) * 0.25, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
  glow.addColorStop(0, "rgba(16, 11, 13, 0)");
  glow.addColorStop(1, "rgba(92, 18, 24, 0.22)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  return canvas;
}

function buildLattice(cssW: number, cssH: number): Lattice {
  const pitch = clamp(Math.round(cssW / 130), 8, 14);
  const cols = Math.max(8, Math.floor(cssW / pitch));
  const rows = Math.max(8, Math.floor(cssH / pitch));
  const n = cols * rows;
  const padX = (cssW - cols * pitch) / 2 + pitch / 2;
  const padY = (cssH - rows * pitch) / 2 + pitch / 2;
  const baseX = new Float32Array(n);
  const baseY = new Float32Array(n);
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const i = row * cols + col;
      baseX[i] = padX + col * pitch;
      baseY[i] = padY + row * pitch;
    }
  }
  let fw = Math.round(cols * 0.5);
  const minFw = Math.min(cols - 2, 42);
  if (fw < minFw) fw = minFw;
  const fh = Math.max(16, Math.round(rows * 0.34));
  const ox = Math.round((cols - fw) / 2);
  const oy = Math.max(1, Math.round(rows * 0.46 - fh / 2));
  const four = new Uint8Array(n);
  stamp404(four, cols, rows, ox, oy, fw, fh);
  const towerSize = Math.round(Math.min(cols * 0.58, Math.max(30, Math.min(rows * 0.44, 44))));
  const tx = Math.round((cols - towerSize) / 2);
  const ty = Math.max(1, Math.round(oy + fh / 2 - towerSize / 2));
  const tower = new Uint8Array(n);
  stampTower(tower, cols, rows, tx, ty, towerSize, towerSize);
  let figureBottom = oy + fh;
  for (let i = 0; i < n; i += 1) {
    if (!four[i] && !tower[i]) continue;
    figureBottom = Math.max(figureBottom, Math.floor(i / cols));
  }
  const pill = new Uint8Array(n);
  const pillBox = stampPill(pill, cols, rows, figureBottom + 2);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < n; i += 1) {
    if (!four[i]) continue;
    minX = Math.min(minX, baseX[i]);
    minY = Math.min(minY, baseY[i]);
    maxX = Math.max(maxX, baseX[i]);
    maxY = Math.max(maxY, baseY[i]);
  }
  if (!Number.isFinite(minX)) {
    minX = cssW * 0.25;
    maxX = cssW * 0.75;
    minY = cssH * 0.22;
    maxY = cssH * 0.58;
  }
  const jitter = new Float32Array(n);
  for (let i = 0; i < n; i += 1) jitter[i] = Math.random();
  return {
    cols,
    rows,
    n,
    pitch,
    padX,
    padY,
    baseX,
    baseY,
    lit: new Float32Array(n),
    litTarget: new Float32Array(n),
    litFrom: new Float32Array(n),
    litAt: new Float32Array(n),
    jitter,
    ox: new Float32Array(n),
    oy: new Float32Array(n),
    vx: new Float32Array(n),
    vy: new Float32Array(n),
    four,
    tower,
    pill,
    active: new Int32Array(n),
    inActive: new Uint8Array(n),
    activeCount: 0,
    rowShift: new Int8Array(rows),
    pillBox,
    fig: { minX, minY, maxX, maxY },
  };
}

export function MatrixGate({ ink = 1 }: { ink?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const inkRef = useRef(ink);
  const wakeRef = useRef<() => void>(() => {});
  const reducedMotion = useReducedMotion();
  const { enable } = useSound();
  const [tower, setTower] = useState(false);
  const [booting, setBooting] = useState(ink < 0.98);
  inkRef.current = ink;

  useEffect(() => {
    setBooting(ink < 0.98);
  }, [ink]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const button = buttonRef.current;
    if (!canvas || !button) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const gate = canvas.parentElement;
    if (!(gate instanceof HTMLElement)) return;

    let lattice = buildLattice(8, 8);
    let sprite = makeSprite();
    let vignette = makeVignette(1, 1);
    let viewScale = 1;
    const dimLayer = document.createElement("canvas");
    let cssW = 0;
    let cssH = 0;
    let pointerX = -9999;
    let pointerY = -9999;
    let downX = 0;
    let downY = 0;
    let pointerStamp = 0;
    let swipe = 0;
    let frameAt = 0;
    let showTower = false;
    let pillHot = false;
    let pillCx = 0;
    let pillCy = 0;
    let calm = document.documentElement.dataset.calm === "1";
    let introDone = false;
    let accumulator = 0;
    let raf = 0;
    let running = true;
    let glitchUntil = 0;
    let nextGlitch = performance.now() + 3200;
    let glitchTimer = 0;
    let fpsStamp = 0;
    let fpsFrames = 0;
    const reduced = reducedMotion === true;
    const quiet = () => reduced || calm;
    const waves: { x: number; y: number; born: number; seen: Uint8Array }[] = [];

    const wake = (index: number) => {
      if (lattice.inActive[index]) return;
      lattice.inActive[index] = 1;
      lattice.active[lattice.activeCount] = index;
      lattice.activeCount += 1;
    };

    const goalFor = (index: number, wave: number) => {
      const figure = (showTower ? lattice.tower[index] : lattice.four[index]) ? 1 : 0;
      const pill = lattice.pill[index] ? (pillHot ? 0.3 : 0.86) : 0;
      return Math.max(figure, pill) * wave;
    };

    const retarget = (fromX: number, fromY: number, instant: boolean) => {
      const now = performance.now();
      const reach = Math.hypot(cssW, cssH) || 1;
      for (let i = 0; i < lattice.n; i += 1) {
        const goal = goalFor(i, introDone || quiet() ? 1 : 0);
        if (Math.abs(goal - lattice.litTarget[i]) < 0.02 && Math.abs(lattice.lit[i] - goal) < 0.02) continue;
        if (instant || quiet()) {
          lattice.lit[i] = goal;
          lattice.litTarget[i] = goal;
          lattice.litFrom[i] = goal;
          continue;
        }
        const dist = Math.hypot(lattice.baseX[i] - fromX, lattice.baseY[i] - fromY);
        lattice.litFrom[i] = lattice.lit[i];
        lattice.litTarget[i] = goal;
        lattice.litAt[i] = now + (dist / reach) * STAGGER_MS + lattice.jitter[i] * 120;
        wake(i);
      }
    };

    const layout = () => {
      cssW = gate.clientWidth;
      cssH = gate.clientHeight;
      if (cssW < 8 || cssH < 8) return;
      viewScale = Math.min(1.5, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(cssW * viewScale));
      canvas.height = Math.max(1, Math.round(cssH * viewScale));
      ctx.setTransform(viewScale, 0, 0, viewScale, 0, 0);
      lattice = buildLattice(cssW, cssH);
      vignette = makeVignette(cssW, cssH);
      sprite = makeSprite();
      waves.length = 0;
      introDone = inkRef.current >= 0.995 || quiet();
      const wave = introDone ? 1 : 0;
      for (let i = 0; i < lattice.n; i += 1) {
        const goal = goalFor(i, wave);
        lattice.lit[i] = goal;
        lattice.litTarget[i] = goal;
        lattice.litFrom[i] = goal;
      }
      const box = lattice.pillBox;
      const left = lattice.padX + box.x * lattice.pitch - lattice.pitch * 0.5;
      const top = lattice.padY + box.y * lattice.pitch - lattice.pitch * 0.5;
      button.style.left = `${left}px`;
      button.style.top = `${top}px`;
      button.style.width = `${box.w * lattice.pitch}px`;
      button.style.height = `${box.h * lattice.pitch}px`;
      const gateRect = gate.getBoundingClientRect();
      const half = lattice.pitch / 2;
      gate.dataset.figLeft = String(gateRect.left + lattice.fig.minX - half);
      gate.dataset.figTop = String(gateRect.top + lattice.fig.minY - half);
      gate.dataset.figWidth = String(lattice.fig.maxX - lattice.fig.minX + lattice.pitch);
      gate.dataset.figHeight = String(lattice.fig.maxY - lattice.fig.minY + lattice.pitch);
      gate.dataset.dots = String(lattice.n);
      gate.dataset.pitch = String(lattice.pitch);
      gate.style.setProperty("--mark-bottom", `${top}px`);
      paintDim();
    };

    const paintDim = () => {
      dimLayer.width = Math.max(1, Math.round(cssW * viewScale));
      dimLayer.height = Math.max(1, Math.round(cssH * viewScale));
      const dctx = dimLayer.getContext("2d");
      if (!dctx) return;
      dctx.setTransform(viewScale, 0, 0, viewScale, 0, 0);
      dctx.clearRect(0, 0, cssW, cssH);
      dctx.drawImage(vignette, 0, 0, cssW, cssH);
      const radius = lattice.pitch * 0.16;
      dctx.beginPath();
      for (let i = 0; i < lattice.n; i += 1) {
        const x = lattice.baseX[i];
        const y = lattice.baseY[i];
        dctx.moveTo(x + radius, y);
        dctx.arc(x, y, radius, 0, Math.PI * 2);
      }
      dctx.fillStyle = `rgba(${INK_RGB}, 0.25)`;
      dctx.fill();
    };

    const integrate = (dt: number) => {
      const { pitch, ox, oy, vx, vy, lit, active, inActive, litAt, litTarget } = lattice;
      const maxOff = pitch * 2.5;
      const now = performance.now();
      let write = 0;
      for (let a = 0; a < lattice.activeCount; a += 1) {
        const i = active[a];
        const mass = lit[i] > 0.45 ? 1.6 : 1;
        const damp = 2 * ZETA * Math.sqrt(K * mass);
        let rx = 0;
        let ry = 0;
        if (pillHot && lattice.pill[i]) {
          const dx = lattice.baseX[i] - pillCx;
          const dy = lattice.baseY[i] - pillCy;
          const dist = Math.hypot(dx, dy) || 1;
          const reach = pitch * (1.25 + lattice.jitter[i] * 0.55);
          const jx = lattice.jitter[i] - 0.5;
          const jy = ((lattice.jitter[i] * 17) % 1) - 0.5;
          rx = (dx / dist) * reach + jx * pitch * 1.15;
          ry = (dy / dist) * reach + jy * pitch * 1.15;
        }
        const ax = (-K * (ox[i] - rx) - damp * vx[i]) / mass;
        const ay = (-K * (oy[i] - ry) - damp * vy[i]) / mass;
        vx[i] += ax * dt;
        vy[i] += ay * dt;
        ox[i] += vx[i] * dt;
        oy[i] += vy[i] * dt;
        const mag = Math.hypot(ox[i], oy[i]);
        if (mag > maxOff) {
          ox[i] = (ox[i] / mag) * maxOff;
          oy[i] = (oy[i] / mag) * maxOff;
          const nx = ox[i] / maxOff;
          const ny = oy[i] / maxOff;
          const outward = vx[i] * nx + vy[i] * ny;
          if (outward > 0) {
            vx[i] -= nx * outward;
            vy[i] -= ny * outward;
          }
        }
        const easing = now < litAt[i] + EASE_MS && Math.abs(lit[i] - litTarget[i]) > 0.01;
        const resting = Math.abs(ox[i] - rx) < 0.08 && Math.abs(oy[i] - ry) < 0.08 && Math.abs(vx[i]) < 0.8 && Math.abs(vy[i]) < 0.8;
        if (resting) {
          ox[i] = rx;
          oy[i] = ry;
          vx[i] = 0;
          vy[i] = 0;
        }
        if (resting && !easing) {
          inActive[i] = 0;
          continue;
        }
        active[write] = i;
        write += 1;
      }
      lattice.activeCount = write;
    };

    const nudge = (x: number, y: number, speed: number) => {
      if (quiet() || speed < 20) return;
      const { cols, rows, pitch, padX, padY, baseX, baseY, vx, vy, lit } = lattice;
      const reach = pitch * 5;
      const col = Math.floor((x - padX) / pitch);
      const row = Math.floor((y - padY) / pitch);
      const kick = clamp(speed / 1800, 0, 1) * 980;
      for (let dy = -6; dy <= 6; dy += 1) {
        for (let dx = -6; dx <= 6; dx += 1) {
          const c = col + dx;
          const r = row + dy;
          if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
          const i = r * cols + c;
          const ddx = baseX[i] - x;
          const ddy = baseY[i] - y;
          const dist = Math.hypot(ddx, ddy);
          if (dist < 0.001 || dist > reach) continue;
          const fall = (1 - dist / reach) ** 2;
          const mass = lit[i] > 0.45 ? 1.6 : 1;
          vx[i] += ((ddx / dist) * fall * kick) / mass;
          vy[i] += ((ddy / dist) * fall * kick) / mass;
          wake(i);
        }
      }
    };

    const shock = (x: number, y: number) => {
      if (quiet()) return;
      waves.push({ x, y, born: performance.now(), seen: new Uint8Array(lattice.n) });
      if (waves.length > 3) waves.shift();
    };

    const stepWaves = (now: number) => {
      if (!waves.length || quiet()) {
        waves.length = 0;
        return;
      }
      const { n, pitch, baseX, baseY, vx, vy, lit } = lattice;
      const band = pitch * 2;
      for (let w = waves.length - 1; w >= 0; w -= 1) {
        const wave = waves[w];
        const radius = ((now - wave.born) / 1000) * 900;
        let pending = false;
        for (let i = 0; i < n; i += 1) {
          if (wave.seen[i]) continue;
          const dx = baseX[i] - wave.x;
          const dy = baseY[i] - wave.y;
          const dist = Math.hypot(dx, dy);
          if (dist > radius + band) {
            pending = true;
            continue;
          }
          if (dist < radius - band) continue;
          wave.seen[i] = 1;
          if (dist < 0.001) continue;
          const mass = lit[i] > 0.45 ? 1.6 : 1;
          const mag = 680 / mass;
          vx[i] += (dx / dist) * mag;
          vy[i] += (dy / dist) * mag;
          wake(i);
        }
        if (!pending || radius > Math.hypot(cssW, cssH) + band) waves.splice(w, 1);
      }
    };

    const easeLit = (now: number) => {
      const { lit, litFrom, litTarget, litAt, active, activeCount } = lattice;
      for (let a = 0; a < activeCount; a += 1) {
        const i = active[a];
        if (now < litAt[i]) continue;
        const t = clamp((now - litAt[i]) / EASE_MS, 0, 1);
        const e = 1 - (1 - t) * (1 - t);
        lit[i] = litFrom[i] + (litTarget[i] - litFrom[i]) * e;
      }
    };

    const ignite = () => {
      if (introDone) return;
      const inkNow = inkRef.current;
      if (quiet()) {
        introDone = true;
        retarget(cssW / 2, cssH / 2, true);
        return;
      }
      const cx = cssW / 2;
      const cy = cssH * 0.46;
      const reach = Math.hypot(cssW, cssH) || 1;
      let pending = false;
      for (let i = 0; i < lattice.n; i += 1) {
        const dist = Math.hypot(lattice.baseX[i] - cx, lattice.baseY[i] - cy) / reach;
        const wave = smooth((inkNow - dist * 0.72) / 0.28);
        const goal = goalFor(i, wave);
        lattice.lit[i] = goal;
        lattice.litTarget[i] = goal;
        lattice.litFrom[i] = goal;
        if (wave < 0.98) pending = true;
      }
      if (inkNow >= 0.995 && !pending) introDone = true;
    };

    const draw = (now: number) => {
      ctx.setTransform(viewScale, 0, 0, viewScale, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, cssW, cssH);
      ctx.drawImage(dimLayer, 0, 0, cssW, cssH);
      const { n, pitch, baseX, baseY, ox, oy, lit, rowShift, cols, active, activeCount } = lattice;
      const dimR = pitch * 0.16;
      ctx.globalCompositeOperation = "destination-out";
      ctx.beginPath();
      for (let i = 0; i < n; i += 1) {
        const moved = ox[i] * ox[i] + oy[i] * oy[i] > 0.2;
        if (lit[i] <= 0.04 && !moved) continue;
        const x = baseX[i];
        const y = baseY[i];
        ctx.moveTo(x + dimR + 0.7, y);
        ctx.arc(x, y, dimR + 0.7, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = `rgba(${INK_RGB}, 0.25)`;
      ctx.beginPath();
      for (let a = 0; a < activeCount; a += 1) {
        const i = active[a];
        if (lit[i] > 0.04) continue;
        const x = baseX[i] + ox[i];
        const y = baseY[i] + oy[i];
        ctx.moveTo(x + dimR, y);
        ctx.arc(x, y, dimR, 0, Math.PI * 2);
      }
      ctx.fill();

      for (let bucket = 1; bucket <= 4; bucket += 1) {
        const lo = (bucket - 1) / 4;
        const hi = bucket / 4;
        const level = (lo + hi) * 0.5;
        const alpha = 0.25 + 0.75 * hi;
        const radius = pitch * (0.16 + 0.1 * level);
        const glow = pitch * (0.62 + level * 0.22);
        if (hi > 0.5) {
          ctx.globalAlpha = alpha * 0.55;
          for (let i = 0; i < n; i += 1) {
            if (lit[i] <= lo || lit[i] > hi) continue;
            const row = (i / cols) | 0;
            const shift = lit[i] > 0.45 ? rowShift[row] * pitch : 0;
            const x = baseX[i] + ox[i] + shift;
            const y = baseY[i] + oy[i];
            ctx.drawImage(sprite, x - glow / 2, y - glow / 2, glow, glow);
          }
        }
        ctx.globalAlpha = alpha;
        ctx.fillStyle = INK;
        ctx.beginPath();
        for (let i = 0; i < n; i += 1) {
          if (lit[i] <= 0.04 || lit[i] <= lo || lit[i] > hi) continue;
          const row = (i / cols) | 0;
          const shift = lit[i] > 0.45 ? rowShift[row] * pitch : 0;
          const x = baseX[i] + ox[i] + shift;
          const y = baseY[i] + oy[i];
          ctx.moveTo(x + radius, y);
          ctx.arc(x, y, radius, 0, Math.PI * 2);
        }
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (!fpsStamp) fpsStamp = now;
      fpsFrames += 1;
      if (fpsFrames >= 6 || now - fpsStamp > 400) {
        gate.dataset.fps = String(Math.round((fpsFrames * 1000) / Math.max(1, now - fpsStamp)));
        fpsStamp = now;
        fpsFrames = 0;
      }
    };

    const tickGlitch = (now: number) => {
      if (quiet()) {
        lattice.rowShift.fill(0);
        return;
      }
      if (glitchUntil && now > glitchUntil) {
        lattice.rowShift.fill(0);
        glitchUntil = 0;
      }
      if (!glitchUntil && introDone && now > nextGlitch) {
        lattice.rowShift.fill(0);
        const { rows, cols, four, tower: towerMask, pill } = lattice;
        let seeded = 0;
        for (let attempt = 0; attempt < 14 && seeded < 3; attempt += 1) {
          const row = (Math.random() * rows) | 0;
          let lit = false;
          for (let col = 0; col < cols; col += 1) {
            const i = row * cols + col;
            if (four[i] || towerMask[i] || pill[i]) lit = true;
          }
          if (!lit) continue;
          lattice.rowShift[row] = Math.random() < 0.5 ? -(1 + (Math.random() < 0.45 ? 1 : 0)) : 1 + (Math.random() < 0.45 ? 1 : 0);
          seeded += 1;
        }
        glitchUntil = now + 80;
        nextGlitch = now + 4200 + Math.random() * 1600;
      }
    };

    const armGlitch = () => {
      window.clearTimeout(glitchTimer);
      if (!running || quiet()) return;
      const wait = Math.max(40, nextGlitch - performance.now());
      glitchTimer = window.setTimeout(() => {
        if (running) ensure();
      }, wait);
    };

    const frame = (now: number) => {
      if (!running) return;
      if (document.hidden) {
        raf = 0;
        return;
      }
      const dt = frameAt ? clamp((now - frameAt) / 1000, 0, 0.05) : 0;
      frameAt = now;
      ignite();
      if (!quiet()) {
        accumulator += dt;
        let steps = 0;
        while (accumulator >= STEP && steps < 6) {
          integrate(STEP);
          accumulator -= STEP;
          steps += 1;
        }
        stepWaves(now);
      } else {
        lattice.ox.fill(0);
        lattice.oy.fill(0);
        lattice.vx.fill(0);
        lattice.vy.fill(0);
        lattice.activeCount = 0;
        lattice.inActive.fill(0);
      }
      easeLit(now);
      tickGlitch(now);
      draw(now);
      const live = !introDone || lattice.activeCount > 0 || waves.length > 0 || now < glitchUntil;
      if (live) raf = requestAnimationFrame(frame);
      else {
        raf = 0;
        armGlitch();
      }
    };

    const ensure = () => {
      if (!raf && running && !document.hidden) raf = requestAnimationFrame(frame);
    };
    wakeRef.current = ensure;

    const onMove = (event: PointerEvent) => {
      const rect = gate.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      const now = performance.now();
      const elapsed = pointerStamp ? Math.max(0.008, (now - pointerStamp) / 1000) : 0;
      const speed = elapsed ? Math.hypot(x - pointerX, y - pointerY) / elapsed : 0;
      pointerStamp = now;
      const dragged = Math.hypot(x - downX, y - downY) > 8;
      if (event.pointerType !== "touch" || dragged) nudge(x, y, speed);
      if (pointerX > -100) {
        const fig = lattice.fig;
        const pad = lattice.pitch * 0.8;
        swipe += clipLength(pointerX, pointerY, x, y, fig.minX - pad, fig.minY - pad, fig.maxX + pad, fig.maxY + pad);
        const need = Math.max(48, (fig.maxX - fig.minX) * 0.42);
        if (!showTower && swipe >= need) {
          showTower = true;
          setTower(true);
          retarget(x, y, quiet());
          swipe = 0;
        } else if (
          swipe < need &&
          (x < fig.minX - pad * 4 || x > fig.maxX + pad * 4 || y < fig.minY - pad * 4 || y > fig.maxY + pad * 4)
        ) {
          swipe = 0;
        }
      }
      pointerX = x;
      pointerY = y;
      ensure();
    };

    const onLeave = (event: PointerEvent) => {
      const wasHot = pillHot;
      pillHot = false;
      swipe = 0;
      if (wasHot) {
        wakePill();
        retarget(pointerX, pointerY, quiet());
      }
      if (event.pointerType === "touch" || !showTower) {
        ensure();
        return;
      }
      showTower = false;
      setTower(false);
      retarget(pointerX, pointerY, quiet());
      ensure();
    };

    const onDown = (event: PointerEvent) => {
      const rect = gate.getBoundingClientRect();
      pointerX = event.clientX - rect.left;
      pointerY = event.clientY - rect.top;
      downX = pointerX;
      downY = pointerY;
      shock(pointerX, pointerY);
      ensure();
    };

    const onCalm = (event: Event) => {
      calm = (event as CustomEvent<boolean>).detail === true;
      lattice.rowShift.fill(0);
      retarget(cssW / 2, cssH / 2, true);
      ensure();
    };

    const wakePill = () => {
      if (quiet()) return;
      for (let i = 0; i < lattice.n; i += 1) {
        if (lattice.pill[i]) wake(i);
      }
    };
    const onHot = () => {
      const box = lattice.pillBox;
      pillCx = lattice.padX + (box.x + box.w * 0.5 - 0.5) * lattice.pitch;
      pillCy = lattice.padY + (box.y + box.h * 0.5 - 0.5) * lattice.pitch;
      pillHot = true;
      wakePill();
      retarget(pointerX > -100 ? pointerX : pillCx, pointerY > -100 ? pointerY : pillCy, quiet());
      ensure();
    };
    const onCold = () => {
      if (!pillHot) return;
      pillHot = false;
      wakePill();
      retarget(pointerX > -100 ? pointerX : pillCx, pointerY > -100 ? pointerY : pillCy, quiet());
      ensure();
    };

    layout();
    ensure();
    const observer = new ResizeObserver(() => {
      layout();
      ensure();
    });
    observer.observe(gate);
    gate.addEventListener("pointermove", onMove);
    gate.addEventListener("pointerleave", onLeave);
    gate.addEventListener("pointerdown", onDown);
    button.addEventListener("pointerenter", onHot);
    button.addEventListener("pointerleave", onCold);
    document.addEventListener("visibilitychange", ensure);
    window.addEventListener("deadair-calm", onCalm);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      window.clearTimeout(glitchTimer);
      observer.disconnect();
      gate.removeEventListener("pointermove", onMove);
      gate.removeEventListener("pointerleave", onLeave);
      gate.removeEventListener("pointerdown", onDown);
      button.removeEventListener("pointerenter", onHot);
      button.removeEventListener("pointerleave", onCold);
      document.removeEventListener("visibilitychange", ensure);
      window.removeEventListener("deadair-calm", onCalm);
    };
  }, [reducedMotion]);

  useEffect(() => {
    wakeRef.current();
  }, [ink]);

  function start() {
    enable();
    const desk = document.getElementById("receiver-desk");
    if (!desk) return;
    const behavior = reducedMotion ? "auto" : "smooth";
    const bar = document.querySelector(".receiver-bar");
    const barH = bar instanceof HTMLElement ? bar.getBoundingClientRect().height : 0;
    const top = desk.getBoundingClientRect().top + window.scrollY - barH;
    window.scrollTo({ top: Math.max(0, top), behavior });
  }

  return (
    <section className="matrix-gate" aria-label="404">
      <style>{BURST}</style>
      <canvas ref={canvasRef} role="img" aria-label="404" />
      {booting && reducedMotion === false ? (
        <div className="gate-burst" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
          <i />
          <i />
          <i />
          <i />
          <i />
        </div>
      ) : null}
      <p className="sr-only" aria-live="polite">
        {tower ? "The mark folded into the tower." : "404."}
      </p>
      <button
        ref={buttonRef}
        className="matrix-start"
        type="button"
        aria-label="Start"
        onClick={start}
      >
        Start
      </button>
    </section>
  );
}
