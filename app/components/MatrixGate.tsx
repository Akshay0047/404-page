"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { useSound } from "./SoundProvider";

const DIM = "rgba(184, 71, 76, 0.55)";
const BRIGHT = "#f0646a";
const MORPH_MS = 780;

const BOX_W = 34;
const BOX_H = 26;

const FOUR = [
  "#.....#",
  "#.....#",
  "#.....#",
  "#.....#",
  "#######",
  "......#",
  "......#",
  "......#",
  "......#",
  "......#",
  "......#",
];
const ZERO = [
  ".#####.",
  "#.....#",
  "#.....#",
  "#.....#",
  "#.....#",
  "#.....#",
  "#.....#",
  "#.....#",
  "#.....#",
  "#.....#",
  ".#####.",
];

const TOWER = [
  "....#...........#....",
  "...#..#.......#..#...",
  "..#..#..#.#.#..#..#..",
  "..#..#.#.#.#.#.#..#..",
  "..#..#.#.#.#.#.#..#..",
  "...#..#.#.#.#.#..#...",
  "....#.....#.....#....",
  "......#...#...#......",
  "..........#..........",
  "..........#..........",
  ".........#.#.........",
  "........#...#........",
  ".......#.....#.......",
  "......#########......",
  ".....#.........#.....",
  ".....#.........#.....",
  ".....#.........#.....",
];

type Cell = { x: number; y: number };

function cells(rows: string[], scale: number, ox: number, oy: number): Cell[] {
  const out: Cell[] = [];
  for (let y = 0; y < rows.length; y += 1) {
    for (let x = 0; x < rows[y].length; x += 1) {
      if (rows[y][x] !== "#") continue;
      for (let sy = 0; sy < scale; sy += 1) {
        for (let sx = 0; sx < scale; sx += 1) {
          out.push({ x: ox + x * scale + sx, y: oy + y * scale + sy });
        }
      }
    }
  }
  return out;
}

function centerInBox(raw: Cell[]): Cell[] {
  let maxX = 0;
  let maxY = 0;
  for (const cell of raw) {
    maxX = Math.max(maxX, cell.x);
    maxY = Math.max(maxY, cell.y);
  }
  const ox = (BOX_W - 1 - maxX) / 2;
  const oy = (BOX_H - 1 - maxY) / 2;
  return raw.map((cell) => ({ x: cell.x + ox, y: cell.y + oy }));
}

function figure404(): Cell[] {
  const width = FOUR[0].length;
  const gap = 2;
  return centerInBox([
    ...cells(FOUR, 1, 0, 0),
    ...cells(ZERO, 1, width + gap, 0),
    ...cells(FOUR, 1, (width + gap) * 2, 0),
  ]);
}

function figureTower(): Cell[] {
  return centerInBox(cells(TOWER, 1, 0, 0));
}

function nearest(from: Cell, cells: Cell[], skip?: Uint8Array): number {
  let best = 0;
  let bestD = Infinity;
  for (let j = 0; j < cells.length; j += 1) {
    if (skip?.[j]) continue;
    const dx = from.x - cells[j].x;
    const dy = from.y - cells[j].y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = j;
    }
  }
  return best;
}

function pairFigures(from: Cell[], to: Cell[]) {
  const pairs: Cell[] = [];
  const targets: Cell[] = [];
  const used = new Uint8Array(to.length);
  for (const cell of from) {
    const open = nearest(cell, to, used);
    const picked = used[open] ? nearest(cell, to) : open;
    if (!used[open]) used[open] = 1;
    pairs.push(cell);
    targets.push(to[picked]);
  }
  for (let j = 0; j < to.length; j += 1) {
    if (used[j]) continue;
    pairs.push(from[nearest(to[j], from)]);
    targets.push(to[j]);
  }
  const fromX = new Float32Array(pairs.length);
  const fromY = new Float32Array(pairs.length);
  const toX = new Float32Array(pairs.length);
  const toY = new Float32Array(pairs.length);
  for (let i = 0; i < pairs.length; i += 1) {
    fromX[i] = pairs[i].x;
    fromY[i] = pairs[i].y;
    toX[i] = targets[i].x;
    toY[i] = targets[i].y;
  }
  return { fromX, fromY, toX, toY, count: pairs.length };
}

const PAIRS = pairFigures(figure404(), figureTower());

function spanOf(cells: Cell[]) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const cell of cells) {
    minX = Math.min(minX, cell.x);
    minY = Math.min(minY, cell.y);
    maxX = Math.max(maxX, cell.x);
    maxY = Math.max(maxY, cell.y);
  }
  return { minX, minY, maxX, maxY };
}

const DIGIT_SPAN = spanOf(figure404());

export function MatrixGate({ ink = 1 }: { ink?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const inkRef = useRef(ink);
  const wakeRef = useRef<() => void>(() => {});
  const reducedMotion = useReducedMotion();
  const { enable } = useSound();
  const [tower, setTower] = useState(false);
  inkRef.current = ink;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const gate = canvas.parentElement;
    if (!gate) return;

    let cssW = 0;
    let cssH = 0;
    let pitch = 12;
    let originX = 0;
    let originY = 0;
    let figW = 0;
    let figH = 0;
    let pointerX = -9999;
    let pointerY = -9999;
    let push = 0;
    let pushTarget = 0;
    let armed = false;
    let morph = 0;
    let morphFrom = 0;
    let morphStart = 0;
    let morphTarget = 0;
    let raf = 0;
    let running = true;
    const reduced = reducedMotion !== false;

    const layout = () => {
      cssW = gate.clientWidth;
      cssH = gate.clientHeight;
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(cssW * dpr));
      canvas.height = Math.max(1, Math.round(cssH * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const maxW = Math.max(180, Math.min(cssW * 0.7, cssW - 220));
      const maxH = Math.max(160, cssH - 160);
      pitch = Math.max(7, Math.floor(Math.min(maxW / BOX_W, maxH / BOX_H, 14)));
      figW = BOX_W * pitch;
      figH = BOX_H * pitch;
      originX = (cssW - figW) / 2;
      originY = Math.max(16, (cssH - figH - 88) * 0.42);
      gate.style.setProperty("--mark-bottom", `${originY + figH + 22}px`);
      const gateRect = gate.getBoundingClientRect();
      gate.dataset.figLeft = String(gateRect.left + originX + DIGIT_SPAN.minX * pitch);
      gate.dataset.figTop = String(gateRect.top + originY + DIGIT_SPAN.minY * pitch);
      gate.dataset.figWidth = String((DIGIT_SPAN.maxX - DIGIT_SPAN.minX + 1) * pitch);
      gate.dataset.figHeight = String((DIGIT_SPAN.maxY - DIGIT_SPAN.minY + 1) * pitch);
    };

    const overFigure = (x: number, y: number) =>
      x >= originX && x <= originX + figW && y >= originY && y <= originY + figH;

    let drawX = 0;
    let drawY = 0;
    const place = (x: number, y: number) => {
      drawX = x;
      drawY = y;
      if (push < 0.02 || reduced) return;
      const ox = x - pointerX;
      const oy = y - pointerY;
      const dist = Math.hypot(ox, oy) || 1;
      const reach = pitch * 2.6;
      if (dist >= reach) return;
      const away = ((reach - dist) / reach) * pitch * 1.35 * push;
      drawX = x + (ox / dist) * away;
      drawY = y + (oy / dist) * away;
    };

    const drawDot = (radius: number) => {
      ctx.beginPath();
      ctx.arc(drawX, drawY, radius, 0, Math.PI * 2);
      ctx.fill();
    };

    const loop = (now: number) => {
      if (!running) return;
      if (document.hidden) {
        raf = 0;
        return;
      }
      if (morphTarget !== morph && !reduced) {
        const t = Math.min(1, (now - morphStart) / MORPH_MS);
        const eased = 1 - (1 - t) * (1 - t);
        morph = morphFrom + (morphTarget - morphFrom) * eased;
      } else {
        morph = morphTarget;
      }
      push += (pushTarget - push) * (reduced ? 1 : 0.18);

      ctx.clearRect(0, 0, cssW, cssH);
      ctx.fillStyle = DIM;
      const rad = Math.max(1.1, pitch * 0.22);
      const cols = Math.ceil(cssW / pitch);
      const rows = Math.ceil(cssH / pitch);
      for (let gy = 0; gy < rows; gy += 1) {
        for (let gx = 0; gx < cols; gx += 1) {
          place(gx * pitch + pitch * 0.5, gy * pitch + pitch * 0.5);
          drawDot(rad);
        }
      }

      const shown = inkRef.current;
      ctx.save();
      ctx.globalAlpha = shown;
      ctx.fillStyle = BRIGHT;
      const bright = Math.max(1.6, pitch * 0.34);
      for (let i = 0; i < PAIRS.count; i += 1) {
        const gx = PAIRS.fromX[i] + (PAIRS.toX[i] - PAIRS.fromX[i]) * morph;
        const gy = PAIRS.fromY[i] + (PAIRS.toY[i] - PAIRS.fromY[i]) * morph;
        place(originX + gx * pitch, originY + gy * pitch);
        drawDot(bright);
      }
      ctx.restore();

      const settling =
        Math.abs(morph - morphTarget) > 0.01 ||
        Math.abs(push - pushTarget) > 0.01 ||
        shown < 0.995;
      raf = settling ? requestAnimationFrame(loop) : 0;
    };

    const ensure = () => {
      if (!raf && running && !document.hidden) raf = requestAnimationFrame(loop);
    };

    const onMove = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointerX = event.clientX - rect.left;
      pointerY = event.clientY - rect.top;
      if (inkRef.current < 0.98) {
        pushTarget = 0;
        ensure();
        return;
      }
      const over = overFigure(pointerX, pointerY);
      const onField =
        pointerX >= 0 && pointerY >= 0 && pointerX <= cssW && pointerY <= cssH;
      if (over) armed = true;
      pushTarget = onField && !reduced ? 1 : 0;
      if (armed && !over && morphTarget === 0) {
        morphTarget = 1;
        morphFrom = morph;
        morphStart = performance.now();
        if (reduced) morph = 1;
        setTower(true);
      }
      ensure();
    };

    const onLeave = () => {
      pushTarget = 0;
      if (armed && morphTarget === 0) {
        morphTarget = 1;
        morphFrom = morph;
        morphStart = performance.now();
        if (reduced) morph = 1;
        setTower(true);
      }
      ensure();
    };

    wakeRef.current = ensure;
    layout();
    ensure();
    const observer = new ResizeObserver(() => {
      layout();
      ensure();
    });
    observer.observe(gate);
    gate.addEventListener("pointermove", onMove);
    gate.addEventListener("pointerleave", onLeave);
    document.addEventListener("visibilitychange", ensure);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      observer.disconnect();
      gate.removeEventListener("pointermove", onMove);
      gate.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", ensure);
    };
  }, [reducedMotion]);

  useEffect(() => {
    wakeRef.current();
  }, [ink]);

  function start() {
    enable();
    document.getElementById("receiver-desk")?.scrollIntoView({
      behavior: reducedMotion ? "auto" : "smooth",
      block: "start",
    });
  }

  return (
    <section className="matrix-gate" aria-label="404">
      <canvas ref={canvasRef} aria-hidden="true" />
      <p className="sr-only" aria-live="polite">
        {tower ? "The mark folded into the tower." : "404."}
      </p>
      <button className="matrix-start" type="button" onClick={start}>
        START
        <svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true">
          <path d="M2 1.2 L8.2 5 L2 8.8 Z" />
        </svg>
      </button>
    </section>
  );
}
