"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { MAZE_HOUSE, MAZE_START, mazeWalk, mazeWall } from "../lib/echo-maze";
import { echoReturn, echoStep, setEchoMuted, stopEchoAudio } from "../lib/echo-audio";

type Power = "quiet" | "normal" | "loud";
type Phase = "dim" | "warn" | "play" | "done";
type Hit = { dist: number; red: boolean };
type Pulse = { x: number; y: number; born: number; speed: number; range: number; hits: Hit[] };

const RAYS = 96;
const POWERS: Record<Power, { speed: number; range: number; rings: number; stride: number; move: number }> = {
  quiet: { speed: 78, range: 96, rings: 2, stride: 30, move: 42 },
  normal: { speed: 118, range: 176, rings: 4, stride: 22, move: 68 },
  loud: { speed: 156, range: 280, rings: 5, stride: 16, move: 92 },
};

function cast(x: number, y: number, angle: number, range: number): Hit {
  const step = 3;
  for (let dist = 8; dist <= range; dist += step) {
    const px = x + Math.cos(angle) * dist;
    const py = y + Math.sin(angle) * dist;
    if (mazeWall(px, py) || !mazeWalk(px, py)) return { dist, red: true };
  }
  return { dist: range, red: false };
}

function blocked(x: number, y: number) {
  const r = 5;
  return (
    !mazeWalk(x, y) ||
    !mazeWalk(x + r, y) ||
    !mazeWalk(x - r, y) ||
    !mazeWalk(x, y + r) ||
    !mazeWalk(x, y - r)
  );
}

function slide(fromX: number, fromY: number, x: number, y: number) {
  if (!blocked(x, y)) return { x, y };
  if (!blocked(x, fromY)) return { x, y: fromY };
  if (!blocked(fromX, y)) return { x: fromX, y };
  return { x: fromX, y: fromY };
}

export function EchoGame({ muted, onExit }: { muted: boolean; onExit: () => void }) {
  const [mounted, setMounted] = useState(false);
  const [phase, setPhase] = useState<Phase>("dim");
  const [live, setLive] = useState(false);
  const [textOpacity, setTextOpacity] = useState(0);
  const [buttonOpacity, setButtonOpacity] = useState(0);
  const shell = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const keysRef = useRef(new Set<string>());
  const phaseRef = useRef<Phase>("dim");
  const exitRef = useRef(onExit);
  exitRef.current = onExit;

  useEffect(() => {
    setMounted(true);
    setEchoMuted(muted);
  }, [muted]);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.calm === "1";
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.dataset.echo = "1";
    const keys = keysRef.current;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        exitRef.current();
        return;
      }
      const key = event.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"].includes(key) || event.key === "Shift" || event.key === "Alt") {
        event.preventDefault();
        keys.add(event.key === "Shift" ? "shift" : event.key === "Alt" ? "alt" : key);
      }
    };
    const onUp = (event: KeyboardEvent) => {
      keys.delete(event.key.toLowerCase());
      if (event.key === "Shift") keys.delete("shift");
      if (event.key === "Alt") keys.delete("alt");
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onUp);
    let frame = 0;
    const started = performance.now();
    const tick = (now: number) => {
      const t = now - started;
      if (reduced) {
        setTextOpacity(t < 400 ? 0 : 1);
        setButtonOpacity(t < 400 ? 0 : 1);
      } else {
        const fade = Math.min(1, Math.max(0, (t - 700) / 1600));
        const breath = 0.82 + Math.sin(t / 420) * 0.08;
        const dip = Math.sin(t / 180) > 0.92 ? 0.55 : 1;
        setTextOpacity(fade * breath * dip);
        setButtonOpacity(Math.min(1, Math.max(0, (t - 1300) / 900)));
      }
      if (t > 900) setPhase("warn");
      if (t > (reduced ? 3200 : 5600)) {
        setPhase("play");
        setLive(true);
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      document.body.style.overflow = previous;
      delete document.documentElement.dataset.echo;
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onUp);
      keys.clear();
      stopEchoAudio();
    };
  }, []);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    if (!live) return;
    const surface = canvas.current;
    if (!surface) return;
    const ctx = surface.getContext("2d");
    if (!ctx) return;
    const keys = keysRef.current;
    const pointer = { x: 0, y: 0, down: false };
    const player = { x: MAZE_START.x, y: MAZE_START.y, face: -Math.PI / 2 };
    const pulses: Pulse[] = [];
    let travel = 0;
    let stepped = false;
    let reveal = 0;
    let won = false;
    let last = performance.now();
    let frame = 0;

    const emit = (power: Power) => {
      const spec = POWERS[power];
      const hits: Hit[] = [];
      let nearest = spec.range;
      let nearestRed = false;
      for (let i = 0; i < RAYS; i += 1) {
        const hit = cast(player.x, player.y, (i / RAYS) * Math.PI * 2, spec.range);
        hits.push(hit);
        if (hit.dist < nearest) {
          nearest = hit.dist;
          nearestRed = hit.red;
        }
      }
      pulses.push({ x: player.x, y: player.y, born: performance.now(), speed: spec.speed, range: spec.range, hits });
      if (pulses.length > 7) pulses.shift();
      echoStep(power);
      echoReturn(nearest / spec.speed, nearestRed);
    };

    const onDown = (event: PointerEvent) => {
      if (phaseRef.current !== "play") return;
      pointer.down = true;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      surface.setPointerCapture(event.pointerId);
    };
    const onMove = (event: PointerEvent) => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
    };
    const onPointerUp = () => {
      pointer.down = false;
    };

    surface.addEventListener("pointerdown", onDown);
    surface.addEventListener("pointermove", onMove);
    surface.addEventListener("pointerup", onPointerUp);
    surface.addEventListener("pointercancel", onPointerUp);

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const width = surface.clientWidth;
      const height = surface.clientHeight;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      if (surface.width !== Math.floor(width * ratio) || surface.height !== Math.floor(height * ratio)) {
        surface.width = Math.floor(width * ratio);
        surface.height = Math.floor(height * ratio);
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, width, height);
      surface.dataset.x = player.x.toFixed(1);
      surface.dataset.y = player.y.toFixed(1);
      const scale = Math.min(width, height) / 300;

      if (phaseRef.current === "play" && !won) {
        let mx = 0;
        let my = 0;
        if (keys.has("w") || keys.has("arrowup")) my -= 1;
        if (keys.has("s") || keys.has("arrowdown")) my += 1;
        if (keys.has("a") || keys.has("arrowleft")) mx -= 1;
        if (keys.has("d") || keys.has("arrowright")) mx += 1;
        if (pointer.down) {
          mx = (pointer.x - width / 2) / scale;
          my = (pointer.y - height / 2) / scale;
        }
        const length = Math.hypot(mx, my);
        if (length > 0.4) {
          const loud = keys.has("shift") || (pointer.down && length > 120);
          const quiet = !loud && (keys.has("alt") || (pointer.down && length < 42));
          const power: Power = loud ? "loud" : quiet ? "quiet" : "normal";
          const spec = POWERS[power];
          const step = (spec.move * dt) / length;
          const next = slide(player.x, player.y, player.x + mx * step, player.y + my * step);
          const moved = Math.hypot(next.x - player.x, next.y - player.y);
          if (moved > 0.05) {
            player.face = Math.atan2(next.y - player.y, next.x - player.x);
            player.x = next.x;
            player.y = next.y;
            travel += moved;
            if (!stepped || travel >= spec.stride) {
              stepped = true;
              travel = 0;
              emit(power);
            }
          }
        }
        const home = Math.hypot(player.x - MAZE_HOUSE.x, player.y - MAZE_HOUSE.y);
        if (home < 20) {
          won = true;
          phaseRef.current = "done";
          setPhase("done");
          emit("loud");
        }
      }

      const toScreen = (x: number, y: number) => ({
        x: width / 2 + (x - player.x) * scale,
        y: height / 2 + (y - player.y) * scale,
      });

      for (let p = pulses.length - 1; p >= 0; p -= 1) {
        const pulse = pulses[p];
        const age = (now - pulse.born) / 1000;
        const radius = age * pulse.speed;
        if (radius > pulse.range + 90) {
          pulses.splice(p, 1);
          continue;
        }
        const origin = toScreen(pulse.x, pulse.y);
        ctx.save();
        ctx.translate(origin.x, origin.y);
        for (let ring = 0; ring < 5; ring += 1) {
          const ringRadius = radius - ring * 14;
          if (ringRadius <= 6) continue;
          ctx.beginPath();
          for (let i = 0; i < pulse.hits.length; i += 1) {
            if (ringRadius > pulse.hits[i].dist - 3) continue;
            if ((i + ring) % 2 !== 0) continue;
            const angle = (i / pulse.hits.length) * Math.PI * 2;
            const px = Math.cos(angle) * ringRadius * scale;
            const py = Math.sin(angle) * ringRadius * scale;
            ctx.moveTo(px, py);
            ctx.arc(px, py, 1.1, 0, Math.PI * 2);
          }
          ctx.fillStyle = `rgba(244, 241, 234, ${Math.max(0, 0.72 - ring * 0.12)})`;
          ctx.fill();
        }
        ctx.restore();

        for (let i = 0; i < pulse.hits.length; i += 1) {
          const hit = pulse.hits[i];
          if (!hit.red || radius < hit.dist) continue;
          const life = 1 - (radius - hit.dist) / (pulse.speed * 1.15);
          if (life <= 0) continue;
          const angle = (i / pulse.hits.length) * Math.PI * 2;
          const wx = pulse.x + Math.cos(angle) * hit.dist;
          const wy = pulse.y + Math.sin(angle) * hit.dist;
          if (Math.hypot(wx - MAZE_HOUSE.x, wy - MAZE_HOUSE.y) < 34) reveal = Math.max(reveal, life);
          const spot = toScreen(wx, wy);
          const tx = -Math.sin(angle) * 7 * scale;
          const ty = Math.cos(angle) * 7 * scale;
          ctx.strokeStyle = hit.red ? `rgba(255, 70, 74, ${life})` : `rgba(244, 241, 234, ${life * 0.9})`;
          ctx.lineWidth = hit.red ? 2.2 : 1.4;
          ctx.beginPath();
          ctx.moveTo(spot.x - tx, spot.y - ty);
          ctx.lineTo(spot.x + tx, spot.y + ty);
          ctx.stroke();
          const back = hit.dist - (radius - hit.dist);
          if (back > 8 && i % 2 === 0) {
            const echoSpot = toScreen(pulse.x + Math.cos(angle) * back, pulse.y + Math.sin(angle) * back);
            ctx.fillStyle = hit.red ? `rgba(255, 70, 74, ${life * 0.7})` : `rgba(244, 241, 234, ${life * 0.45})`;
            ctx.beginPath();
            ctx.arc(echoSpot.x, echoSpot.y, 1.15, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      const showHouse = reveal > 0.04 || won || Math.hypot(player.x - MAZE_HOUSE.x, player.y - MAZE_HOUSE.y) < 70;
      if (showHouse) {
        const house = toScreen(MAZE_HOUSE.x, MAZE_HOUSE.y);
        ctx.save();
        ctx.translate(house.x, house.y);
        ctx.globalAlpha = won ? 1 : Math.max(reveal, 0.35);
        ctx.fillStyle = "#f4f1ea";
        ctx.beginPath();
        ctx.moveTo(0, -12);
        ctx.lineTo(12, -2);
        ctx.lineTo(8, -2);
        ctx.lineTo(8, 10);
        ctx.lineTo(-8, 10);
        ctx.lineTo(-8, -2);
        ctx.lineTo(-12, -2);
        ctx.closePath();
        ctx.fill();
        ctx.clearRect(-2.5, 3, 5, 7);
        ctx.restore();
      }

      const feet = toScreen(player.x, player.y);
      const homeDist = Math.hypot(MAZE_HOUSE.x - player.x, MAZE_HOUSE.y - player.y);
      if (homeDist > 28) {
        const aim = Math.atan2(MAZE_HOUSE.y - player.y, MAZE_HOUSE.x - player.x);
        ctx.save();
        ctx.translate(feet.x, feet.y);
        ctx.rotate(aim);
        ctx.translate(34, 0);
        ctx.strokeStyle = "rgba(244, 241, 234, 0.88)";
        ctx.fillStyle = "rgba(244, 241, 234, 0.88)";
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(18, 0);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(22, 0);
        ctx.lineTo(13, -5);
        ctx.lineTo(13, 5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.save();
      ctx.translate(feet.x, feet.y);
      ctx.rotate(player.face + Math.PI / 2);
      ctx.fillStyle = "#f7f4ee";
      ctx.beginPath();
      ctx.ellipse(-4.5, 0, 3.1, 6.4, 0, 0, Math.PI * 2);
      ctx.ellipse(4.5, 0, 3.1, 6.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      surface.removeEventListener("pointerdown", onDown);
      surface.removeEventListener("pointermove", onMove);
      surface.removeEventListener("pointerup", onPointerUp);
      surface.removeEventListener("pointercancel", onPointerUp);
    };
  }, [live]);

  if (!mounted) return null;

  return createPortal(
    <div className={phase === "dim" ? "echo-shell is-dim" : "echo-shell"} ref={shell}>
      <button type="button" className="echo-back" style={{ opacity: buttonOpacity }} onClick={onExit}>
        turn back if ur scared
      </button>
      {phase === "dim" || phase === "warn" ? (
        <div className="echo-warn">
          <p style={{ opacity: textOpacity }}>you had a chance to turn back</p>
        </div>
      ) : null}
      {phase === "play" || phase === "done" ? (
        <canvas ref={canvas} className="echo-field" aria-label="Dark corridor. WASD or the arrow keys walk. Shift is a louder step. A mark points toward home." />
      ) : null}
      {phase === "play" ? (
        <div className="echo-guide">
          <p className="echo-home-line">find your way back home</p>
          <p className="echo-move">WASD to move</p>
        </div>
      ) : null}
      {phase === "done" ? (
        <div className="echo-done">
          <Link className="home-button" href="/">
            Back to the main broadcast
          </Link>
        </div>
      ) : null}
    </div>,
    document.body,
  );
}
