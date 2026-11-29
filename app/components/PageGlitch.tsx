"use client";

import { useEffect } from "react";

const WAIT = 15000;
const BURST = 640;
const MAIN_BURST = 920;
const BROKEN = 1000;

type Shard = { el: HTMLElement; clone: HTMLElement };

export function PageGlitch() {
  useEffect(() => {
    const root = document.documentElement;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let waitTimer = 0;
    let burstTimer = 0;
    let count = 0;
    let shards: Shard[] = [];

    const quiet = () => reduced.matches || document.hidden || root.dataset.calm === "1";

    const clearBroken = () => {
      root.classList.remove("is-broken");
      for (const { el, clone } of shards) {
        el.classList.remove("is-shard");
        clone.remove();
      }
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
      const nodes = document.querySelectorAll(".page-layer :is(h1, h2, p, .tape-label)");
      const visible: HTMLElement[] = [];
      nodes.forEach((node) => {
        if (!(node instanceof HTMLElement)) return;
        if (node.classList.contains("sr-only") || node.classList.contains("dial-sizer")) return;
        const style = getComputedStyle(node);
        if (style.display === "none" || style.visibility === "hidden") return;
        const rect = node.getBoundingClientRect();
        if (rect.width < 8 || rect.height < 8 || !node.innerText.trim()) return;
        visible.push(node);
      });
      visible.forEach((el, index) => {
        if (index % 2 !== 0) return;
        const rect = el.getBoundingClientRect();
        const clone = el.cloneNode(true);
        if (!(clone instanceof HTMLElement)) return;
        clone.classList.add("glitch-shard");
        clone.setAttribute("aria-hidden", "true");
        clone.style.left = `${rect.left}px`;
        clone.style.top = `${rect.top}px`;
        clone.style.width = `${rect.width}px`;
        clone.style.height = `${rect.height}px`;
        clone.style.setProperty("--spin", index % 4 === 0 ? "11deg" : "-8deg");
        document.body.appendChild(clone);
        el.classList.add("is-shard");
        shards.push({ el, clone });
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
      const main = count % 3 === 0;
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
  }, []);

  return <div className="page-glitch" aria-hidden="true" />;
}
