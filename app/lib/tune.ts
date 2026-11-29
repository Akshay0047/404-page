export const LOCK_MHZ = 40.4;
export const DIAL_MIN = 38;
export const DIAL_MAX = 42.8;
export const DETENT = 0.1;

const GLYPHS = ["#", "%", "*", "+", ":", "."];

export const IDLE_LINES = [
  "",
  "The carrier is thinner than it was.",
  "The night desk has not left. The room has.",
  "Still on. If you are still here, the front door is the way home.",
] as const;

export function snapMhz(value: number): number {
  const clamped = Math.min(DIAL_MAX, Math.max(DIAL_MIN, value));
  return Math.round(clamped * 10) / 10;
}

export function isLocked(mhz: number): boolean {
  return Math.round(snapMhz(mhz) * 10) === Math.round(LOCK_MHZ * 10);
}

export function beatHz(mhz: number): number {
  if (isLocked(mhz)) return 0;
  const distance = Math.abs(snapMhz(mhz) - LOCK_MHZ);
  return Math.min(8, distance * 4);
}

export function dialAngle(mhz: number): number {
  const t = (snapMhz(mhz) - DIAL_MIN) / (DIAL_MAX - DIAL_MIN);
  return -135 + t * 270;
}

export function dialStart(seed: number): number {
  const unit = Math.abs(seed) % 1;
  const below = snapMhz(38.2 + unit * 1.6);
  const above = snapMhz(41.2 + unit * 1.4);
  const picked = unit > 0.5 ? above : below;
  return isLocked(picked) ? snapMhz(LOCK_MHZ - 1.2) : picked;
}

export function letterCount(text: string): number {
  return [...text].filter((ch) => ch !== " ").length;
}

export function resolveText(text: string, count: number): string {
  let seen = 0;
  return [...text]
    .map((ch, index) => {
      if (ch === " ") return " ";
      seen += 1;
      if (seen <= count) return ch;
      return GLYPHS[index % GLYPHS.length];
    })
    .join("");
}

const LIVE = { href: "/", name: "the main broadcast" } as const;

export function suggestRoute(path: string): { href: string; name: string } {
  const cleaned = path.trim().toLowerCase();
  if (!cleaned || cleaned === "/" || cleaned === "this frequency") return LIVE;
  return LIVE;
}