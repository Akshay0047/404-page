"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";

const COUNT = 28;
const GRID = 6;
const ANGLES = new Float32Array(COUNT);
const JX = new Float32Array(COUNT);
const JY = new Float32Array(COUNT);
const ALPHAS = new Float32Array(COUNT);

let noiseSeed = 0xdecafbad;
function nextNoise(): number {
  noiseSeed = (Math.imul(noiseSeed, 1664525) + 1013904223) >>> 0;
  return noiseSeed / 4294967296;
}

for (let i = 0; i < COUNT; i += 1) {
  ANGLES[i] = (i / COUNT) * Math.PI * 2;
  JX[i] = nextNoise() * 2 - 1;
  JY[i] = nextNoise() * 2 - 1;
  ALPHAS[i] = 0.45;
}

export function ButtonStatic() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const draw = () => {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const width = canvas.clientWidth || 1;
      const height = canvas.clientHeight || 1;
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = "#ece3d3";
      for (let i = 0; i < 10; i += 1) {
        ctx.globalAlpha = 0.2 + (i % 3) * 0.15;
        ctx.fillRect((i * 13) % width, (i * 9) % height, i % 2 === 0 ? 4 : 6, i % 2 === 0 ? 4 : 6);
      }
      ctx.globalAlpha = 1;
    };
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  return <canvas ref={ref} className="button-static" aria-hidden="true" />;
}

export function CursorField() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reducedMotion = useReducedMotion();
  const [calm, setCalm] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const fineQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
    let cssW = 0;
    let cssH = 0;
    let aimX = 0;
    let aimY = 0;
    let drawX = 0;
    let drawY = 0;
    let seen = false;
    let down = false;
    let touch = false;
    let fine = fineQuery.matches;
    let calmHover = false;
    let lastRoll = 0;
    let raf = 0;
    let running = true;
    let targetX = -1;
    let targetY = -1;
    let lastTx = "";
    let lastTy = "";
    let mode = "";

    const resize = () => {
      cssW = window.innerWidth;
      cssH = window.innerHeight;
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(cssW * dpr));
      canvas.height = Math.max(1, Math.round(cssH * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const syncTarget = () => {
      const root = document.documentElement;
      const tx = root.dataset.tx || "";
      const ty = root.dataset.ty || "";
      if (tx === lastTx && ty === lastTy) return;
      lastTx = tx;
      lastTy = ty;
      targetX = tx ? Number(tx) : -1;
      targetY = ty ? Number(ty) : -1;
    };

    const paintGrain = () => {
      const tile = document.createElement("canvas");
      tile.width = 64;
      tile.height = 64;
      const grain = tile.getContext("2d");
      const layer = document.querySelector(".pixel-grain");
      if (!grain || !(layer instanceof HTMLElement)) return;
      grain.fillStyle = "#ece3d3";
      for (let i = 0; i < 36; i += 1) {
        grain.globalAlpha = 0.35 + (i % 4) * 0.12;
        grain.fillRect((i * 17) % 64, (i * 29) % 64, 2, 2);
      }
      layer.style.backgroundImage = `url("${tile.toDataURL()}")`;
    };

    const loop = (now: number) => {
      if (!running) return;
      if (document.hidden || document.documentElement.dataset.calm === "1") {
        raf = 0;
        ctx.clearRect(0, 0, cssW, cssH);
        return;
      }
      raf = requestAnimationFrame(loop);
      const reduced = reducedMotion !== false;
      const show = fine && !touch ? seen : down;
      if (!show) {
        ctx.clearRect(0, 0, cssW, cssH);
        return;
      }
      if (reduced) {
        drawX = aimX;
        drawY = aimY;
      } else {
        drawX += (aimX - drawX) * 0.2;
        drawY += (aimY - drawY) * 0.2;
      }
      syncTarget();
      let proximity = 0;
      if (targetX >= 0 && cssW > 0 && cssH > 0) {
        const dx = aimX / cssW - targetX;
        const dy = aimY / cssH - targetY;
        proximity = Math.max(0, Math.min(1, 1 - Math.hypot(dx, dy) / 0.48));
      }
      const ring = calmHover || reduced || proximity >= 0.82;
      const nextMode = ring ? "ring" : "noise";
      if (nextMode !== mode) {
        mode = nextMode;
        canvas.dataset.mode = mode;
      }
      if (!ring && !reduced && now - lastRoll > 50) {
        lastRoll = now;
        for (let i = 0; i < COUNT; i += 1) {
          noiseSeed = (Math.imul(noiseSeed, 1664525) + 1013904223) >>> 0;
          ALPHAS[i] = 0.25 + (noiseSeed % 190) / 255;
        }
      }
      const radius = ring ? 16 : 24 + (1 - proximity) * 52;
      ctx.clearRect(0, 0, cssW, cssH);
      ctx.fillStyle = ring ? "#8fd68a" : "#ece3d3";
      const limit = ring ? 16 : COUNT;
      for (let i = 0; i < limit; i += 1) {
        const angle = ANGLES[i];
        const ox = ring ? Math.cos(angle) * radius : JX[i] * radius;
        const oy = ring ? Math.sin(angle) * radius : JY[i] * radius;
        const gx = Math.round((drawX + ox) / GRID) * GRID;
        const gy = Math.round((drawY + oy) / GRID) * GRID;
        const size = (i & 1) === 0 ? 4 : 6;
        ctx.globalAlpha = ring ? 0.9 : ALPHAS[i];
        ctx.fillRect(gx, gy, size, size);
      }
      ctx.globalAlpha = 1;
    };

    const onMove = (event: PointerEvent) => {
      aimX = event.clientX;
      aimY = event.clientY;
      seen = true;
      touch = event.pointerType !== "mouse";
      down = event.buttons > 0;
      const hit = document.elementFromPoint(event.clientX, event.clientY);
      let calmTarget = false;
      let node: Element | null = hit;
      while (node) {
        if (node.getAttribute("data-cursor") === "calm") {
          calmTarget = true;
          break;
        }
        node = node.parentElement;
      }
      calmHover = calmTarget;
    };
    const onDown = (event: PointerEvent) => {
      aimX = event.clientX;
      aimY = event.clientY;
      touch = event.pointerType !== "mouse";
      down = true;
      seen = true;
    };
    const onUp = () => {
      down = false;
    };

    const onFine = () => {
      fine = fineQuery.matches;
    };
    const onVis = () => {
      if (document.hidden || document.documentElement.dataset.calm === "1") {
        cancelAnimationFrame(raf);
        raf = 0;
        return;
      }
      if (running && !raf) raf = requestAnimationFrame(loop);
    };

    resize();
    paintGrain();
    raf = requestAnimationFrame(loop);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("deadair-calm", onVis);
    fineQuery.addEventListener("change", onFine);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("deadair-calm", onVis);
      fineQuery.removeEventListener("change", onFine);
    };
  }, [reducedMotion]);

  function toggleCalm() {
    const next = !calm;
    setCalm(next);
    if (next) document.documentElement.dataset.calm = "1";
    else delete document.documentElement.dataset.calm;
    window.dispatchEvent(new CustomEvent("deadair-calm", { detail: next }));
  }

  return (
    <>
      <canvas ref={canvasRef} className="cursor-static" aria-hidden="true" />
      <div className="pixel-grain" aria-hidden="true" />
      <button className="calm-toggle" type="button" aria-pressed={calm} onClick={toggleCalm}>
        {calm ? "Calm mode on" : "Calm mode"}
      </button>
    </>
  );
}