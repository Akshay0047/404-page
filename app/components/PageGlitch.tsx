"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

const WAIT = 15000;
const BURST = 640;
const MAIN_BURST = 1100;
const BROKEN = 3000;
const PIECES = [
  ".page-layer :is(h1, h2, h3, p, a, button, label, svg, canvas, img, .glass, .gauge, .tower, .lamp, .screw, .screw-hole, .loose-wire, .tape-label, .matrix-gate, .receiver-bar, .bar-signal, .hidden-mark, .gate-burst)",
  ".antenna-ping",
  ".cursor-signal",
  ".calm-toggle",
].join(", ");

type Piece = HTMLElement | SVGElement;
type Shard = { el: Piece; clone: Piece };

function asPiece(node: Element): Piece | null {
  if (node instanceof HTMLElement || node instanceof SVGElement) return node;
  return null;
}

export function PageGlitch() {
  const path = usePathname();
  const missing = path !== "/";

  useEffect(() => {
    if (!missing) return;
    const root = document.documentElement;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let waitTimer = 0;
    let burstTimer = 0;
    let count = 0;
    let shards: Shard[] = [];

    const quiet = () => reduced.matches || document.hidden || root.dataset.calm === "1";

    const clearBroken = () => {
      root.classList.remove("is-broken");
      document.querySelectorAll(".glitch-piece, .is-shard").forEach((node) => {
        const el = asPiece(node);
        if (!el) return;
        el.classList.remove("glitch-piece", "is-shard");
        el.style.removeProperty("--spin");
        el.style.removeProperty("--drop");
        el.style.removeProperty("--slide");
      });
      for (const { clone } of shards) clone.remove();
      shards = [];
    };

    const stopBurst = () => {
      window.clearTimeout(burstTimer);
      root.classList.remove("is-glitching", "is-main");
      clearBroken();
    };

    const arm = () => {
      window.clearTimeout(waitTimer);
      if (quiet()) return;
      waitTimer = window.setTimeout(fire, WAIT);
    };

    const breakPage = () => {
      const nodes = document.querySelectorAll(PIECES);
      const visible: Piece[] = [];
      nodes.forEach((node) => {
        const piece = asPiece(node);
        if (!piece) return;
        if (piece.closest(".sr-only, .dial, .page-glitch, .glyph")) return;
        const style = getComputedStyle(piece);
        if (style.display === "none" || style.visibility === "hidden") return;
        const rect = piece.getBoundingClientRect();
        if (rect.width < 2 || rect.height < 2) return;
        visible.push(piece);
      });
      visible.forEach((el, index) => {
        const tilt = (index % 2 === 0 ? -1 : 1) * (8 + (index % 5) * 3);
        el.classList.add("glitch-piece");
        el.style.setProperty("--spin", `${tilt}deg`);
        el.style.setProperty("--drop", `${28 + (index % 4) * 18}px`);
        el.style.setProperty("--slide", `${index % 2 === 0 ? -16 : 14}px`);
        const text = el.matches("h1, h2, h3, p, a, button, label");
        if (!text || index % 2 !== 0 || el.querySelector("canvas")) return;
        const rect = el.getBoundingClientRect();
        const shard = asPiece(el.cloneNode(true) as Element);
        if (!shard) return;
        shard.classList.remove("glitch-piece");
        shard.classList.add("glitch-shard");
        shard.setAttribute("aria-hidden", "true");
        shard.style.left = `${rect.left}px`;
        shard.style.top = `${rect.top}px`;
        shard.style.width = `${rect.width}px`;
        shard.style.height = `${rect.height}px`;
        document.body.appendChild(shard);
        el.classList.add("is-shard");
        shards.push({ el, clone: shard });
      });
      visible.forEach((el, index) => {
        if (index % 2 !== 0) return;
        if (!el.matches(".glass, .tower, .gauge")) return;
        el.classList.add("is-shard");
      });
      root.classList.add("is-broken");
    };

    const glitchBack = () => {
      clearBroken();
      if (quiet()) {
        arm();
        return;
      }
      root.classList.add("is-glitching");
      burstTimer = window.setTimeout(() => {
        root.classList.remove("is-glitching");
        arm();
      }, BURST);
    };

    const fire = () => {
      if (quiet()) {
        arm();
        return;
      }
      count += 1;
      const main = count % 3 === 1;
      const y = 12 + Math.random() * 70;
      root.style.setProperty("--glitch-y", `${y.toFixed(1)}%`);
      root.classList.add("is-glitching");
      if (main) root.classList.add("is-main");
      burstTimer = window.setTimeout(() => {
        root.classList.remove("is-glitching", "is-main");
        if (!main || quiet()) {
          arm();
          return;
        }
        breakPage();
        burstTimer = window.setTimeout(glitchBack, BROKEN);
      }, main ? MAIN_BURST : BURST);
    };

    const pause = () => {
      window.clearTimeout(waitTimer);
      stopBurst();
      if (!quiet()) arm();
    };

    reduced.addEventListener("change", pause);
    document.addEventListener("visibilitychange", pause);
    window.addEventListener("deadair-calm", pause);
    arm();

    return () => {
      window.clearTimeout(waitTimer);
      stopBurst();
      reduced.removeEventListener("change", pause);
      document.removeEventListener("visibilitychange", pause);
      window.removeEventListener("deadair-calm", pause);
      root.style.removeProperty("--glitch-y");
    };
  }, [missing]);

  if (!missing) return null;
  return <div className="page-glitch" aria-hidden="true" />;
}
