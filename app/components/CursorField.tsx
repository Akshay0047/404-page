"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";

const LIFE = 2000;
const SAMPLES = 56;
const MAX_RINGS = 4;
const MATTER = "p, h1, h2, a, button, label, input, textarea, span, .hunt, .dial, .freq";
const INK = "240, 100, 106";

type Ring = { x: number; y: number; born: number; alive: boolean };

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
    const rings: Ring[] = [];
    for (let i = 0; i < MAX_RINGS; i += 1) rings.push({ x: 0, y: 0, born: 0, alive: false });

    let cssW = 0;
    let cssH = 0;
    let aimX = -9999;
    let aimY = -9999;
    let seen = false;
    let down = false;
    let touch = false;
    let fine = fineQuery.matches;
    let raf = 0;
    let running = true;

    const resize = () => {
      cssW = window.innerWidth;
      cssH = window.innerHeight;
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(cssW * dpr));
      canvas.height = Math.max(1, Math.round(cssH * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const showing = () => (fine && !touch ? seen : down);

    const syncPointer = () => {
      const on = fine && showing();
      if (on) document.documentElement.dataset.pointer = "on";
      else delete document.documentElement.dataset.pointer;
    };

    const blocked = (x: number, y: number) => {
      if (x < 0 || y < 0 || x > cssW || y > cssH) return true;
      const el = document.elementFromPoint(x, y);
      return !!el?.closest(MATTER);
    };

    const loop = (now: number) => {
      if (!running) return;
      if (document.hidden) {
        raf = 0;
        ctx.clearRect(0, 0, cssW, cssH);
        return;
      }
      raf = requestAnimationFrame(loop);
      ctx.clearRect(0, 0, cssW, cssH);
      if (!showing()) return;

      const reduced = reducedMotion !== false;
      const quiet = reduced || document.documentElement.dataset.calm === "1";
      if (!quiet) {
        const reach = Math.min(cssW, cssH) * 0.62;
        ctx.lineWidth = 1.25;
        ctx.lineCap = "round";
        for (let r = 0; r < MAX_RINGS; r += 1) {
          const ring = rings[r];
          if (!ring.alive) continue;
          const age = now - ring.born;
          if (age >= LIFE) {
            ring.alive = false;
            continue;
          }
          const t = age / LIFE;
          const radius = 8 + t * reach;
          ctx.strokeStyle = `rgba(${INK}, ${0.55 * (1 - t)})`;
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
      }

      ctx.fillStyle = `rgb(${INK})`;
      ctx.beginPath();
      ctx.arc(aimX, aimY, 4, 0, Math.PI * 2);
      ctx.fill();
    };

    const ensure = () => {
      if (!raf && running && !document.hidden) raf = requestAnimationFrame(loop);
    };

    const spawn = () => {
      if (!showing() || reducedMotion !== false || document.documentElement.dataset.calm === "1") return;
      if (document.hidden) return;
      const now = performance.now();
      for (let r = 0; r < MAX_RINGS; r += 1) {
        if (rings[r].alive) continue;
        rings[r].x = aimX;
        rings[r].y = aimY;
        rings[r].born = now;
        rings[r].alive = true;
        break;
      }
      ensure();
    };

    const onMove = (event: PointerEvent) => {
      aimX = event.clientX;
      aimY = event.clientY;
      seen = true;
      touch = event.pointerType !== "mouse";
      down = event.buttons > 0;
      syncPointer();
      ensure();
    };
    const onDown = (event: PointerEvent) => {
      aimX = event.clientX;
      aimY = event.clientY;
      touch = event.pointerType !== "mouse";
      down = true;
      seen = true;
      syncPointer();
      spawn();
      ensure();
    };
    const onUp = () => {
      down = false;
      syncPointer();
    };

    const onVis = () => {
      if (document.hidden) {
        cancelAnimationFrame(raf);
        raf = 0;
        ctx.clearRect(0, 0, cssW, cssH);
      } else {
        ensure();
      }
    };
    const onFine = () => {
      fine = fineQuery.matches;
      syncPointer();
    };

    resize();
    syncPointer();
    raf = requestAnimationFrame(loop);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVis);
    fineQuery.addEventListener("change", onFine);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      delete document.documentElement.dataset.pointer;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVis);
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
      <canvas ref={canvasRef} className="cursor-signal" aria-hidden="true" />
      <button className="calm-toggle" type="button" aria-pressed={calm} onClick={toggleCalm}>
        {calm ? "Calm mode on" : "Calm mode"}
      </button>
    </>
  );
}
