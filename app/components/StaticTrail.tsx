"use client";

import { useEffect, useState } from "react";
import { useReducedMotion } from "framer-motion";

const NOISE = ["#", "%", "*", "+", ":", "."];
const TRAIL = 14;

type Point = { x: number; y: number };

export function StaticTrail() {
  const reducedMotion = useReducedMotion();
  const [points, setPoints] = useState<Point[]>([]);
  const [clean, setClean] = useState(false);

  useEffect(() => {
    if (reducedMotion) return;
    let frame = 0;
    let pending: Point | null = null;
    const flush = () => {
      frame = 0;
      if (!pending) return;
      const next = pending;
      pending = null;
      setClean(document.documentElement.dataset.hunt === "hot");
      setPoints((current) => [...current, next].slice(-TRAIL));
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" && event.buttons === 0) return;
      pending = { x: event.clientX, y: event.clientY };
      if (!frame) frame = requestAnimationFrame(flush);
    };
    window.addEventListener("pointermove", onMove);
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(frame);
    };
  }, [reducedMotion]);

  if (reducedMotion || points.length === 0) return null;

  const last = points[points.length - 1];

  return (
    <div className="static-trail" aria-hidden="true">
      {points.map((point, index) => {
        const angle = (index / TRAIL) * Math.PI * 2;
        const left = clean ? last.x + Math.cos(angle) * 18 : point.x;
        const top = clean ? last.y + Math.sin(angle) * 18 : point.y;
        const glyph = clean ? "o" : NOISE[(index * 3) % NOISE.length];
        return (
          <span
            key={`${index}-${glyph}`}
            className={clean ? "glyph is-clean" : "glyph"}
            style={{ left, top }}
          >
            {glyph}
          </span>
        );
      })}
    </div>
  );
}