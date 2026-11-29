"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";

const LIFE = 2000;
const SAMPLES = 56;
const MAX_RINGS = 4;
const MATTER = "p, h1, h2, a, button, label, input, textarea, span, .hunt, .dial, .freq";

type Ring = { x: number; y: number; born: number; alive: boolean };

export function AntennaPing() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (reducedMotion !== false) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rings: Ring[] = [];
    for (let i = 0; i < MAX_RINGS; i += 1) rings.push({ x: 0, y: 0, born: 0, alive: false });

    let cssW = 0;
    let cssH = 0;
    let raf = 0;
    let timer = 0;
    let running = true;
    let cursorX = -9999;
    let cursorY = -9999;

    const resize = () => {
      cssW = window.innerWidth;
      cssH = window.innerHeight;
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(cssW * dpr));
      canvas.height = Math.max(1, Math.round(cssH * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const blocked = (x: number, y: number) => {
      const dx = x - cursorX;
      const dy = y - cursorY;
      if (dx * dx + dy * dy < 26 * 26) return true;
      if (x < 0 || y < 0 || x > cssW || y > cssH) return true;
      const el = document.elementFromPoint(x, y);
      return !!el?.closest(MATTER);
    };

    const loop = (now: number) => {
      if (!running) return;
      if (document.hidden || document.documentElement.dataset.calm === "1") {
        raf = 0;
        ctx.clearRect(0, 0, cssW, cssH);
        return;
      }
      let alive = false;
      ctx.clearRect(0, 0, cssW, cssH);
      ctx.lineWidth = 1.25;
      ctx.lineCap = "round";
      const reach = Math.min(cssW, cssH) * 0.62;
      for (let r = 0; r < MAX_RINGS; r += 1) {
        const ring = rings[r];
        if (!ring.alive) continue;
        const age = now - ring.born;
        if (age >= LIFE) {
          ring.alive = false;
          continue;
        }
        alive = true;
        const t = age / LIFE;
        const radius = 8 + t * reach;
        const fade = 1 - t;
        ctx.strokeStyle = `rgba(240, 100, 106, ${0.55 * fade})`;
        let drawing = false;
        for (let i = 0; i <= SAMPLES; i += 1) {
          const angle = (i / SAMPLES) * Math.PI * 2;
          const x = ring.x + Math.cos(angle) * radius;
          const y = ring.y + Math.sin(angle) * radius;
          if (blocked(x, y)) {
            if (drawing) {
              ctx.stroke();
              drawing = false;
            }
            continue;
          }
          if (!drawing) {
            ctx.beginPath();
            ctx.moveTo(x, y);
            drawing = true;
          } else {
            ctx.lineTo(x, y);
          }
        }
        if (drawing) ctx.stroke();
      }
      if (alive) raf = requestAnimationFrame(loop);
      else raf = 0;
    };

    const ensure = () => {
      if (!raf && running && !document.hidden && document.documentElement.dataset.calm !== "1") {
        raf = requestAnimationFrame(loop);
      }
    };

    const spawn = () => {
      if (document.hidden || document.documentElement.dataset.calm === "1") return;
      const now = performance.now();
      const lamps = document.querySelectorAll(".beacon-lamp");
      let sent = false;
      for (let i = 0; i < lamps.length; i += 1) {
        const rect = lamps[i].getBoundingClientRect();
        if (rect.width < 1 || rect.height < 1) continue;
        let slot: Ring | null = null;
        for (let r = 0; r < MAX_RINGS; r += 1) {
          if (!rings[r].alive) {
            slot = rings[r];
            break;
          }
        }
        if (!slot) break;
        slot.x = rect.left + rect.width / 2;
        slot.y = rect.top + rect.height / 2;
        slot.born = now;
        slot.alive = true;
        sent = true;
      }
      if (sent) window.dispatchEvent(new Event("deadair-ping"));
      ensure();
    };

    const onMove = (event: PointerEvent) => {
      cursorX = event.clientX;
      cursorY = event.clientY;
    };
    const onVis = () => {
      if (document.hidden || document.documentElement.dataset.calm === "1") {
        cancelAnimationFrame(raf);
        raf = 0;
        ctx.clearRect(0, 0, cssW, cssH);
      } else {
        ensure();
      }
    };

    resize();
    spawn();
    timer = window.setInterval(spawn, 2000);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("deadair-calm", onVis);

    return () => {
      running = false;
      window.clearInterval(timer);
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("deadair-calm", onVis);
    };
  }, [reducedMotion]);

  return <canvas ref={canvasRef} className="antenna-ping" aria-hidden="true" />;
}