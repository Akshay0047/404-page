const CALLSIGNS = [
  "KWOX",
  "WNHT",
  "KDRK",
  "WXLL",
  "KNAR",
  "WOLD",
  "KRUE",
  "WLOW",
  "KNTN",
  "WDRY",
  "KASH",
  "WBNT",
] as const;

export const FRAGMENTS = [
  "This is the night desk. If you can hear this, the lights are still on somewhere. The way back is the front door.",
  "We signed off early. Nobody was listening, which is why we are glad it is you. Home is where the carrier is strongest.",
  "Log entry, 04:04. Transmitter fine, building quiet. Whoever finds this: the way home is one step from here.",
  "Carrier dropped at four. Leave the dial. The front door is still the way home.",
  "Night operator speaking. The page you wanted is not on this frequency. Go back to the main broadcast.",
  "We kept the light in the stairwell. Follow it. That is the way home.",
  "If this is all you receive, you are close enough. The way home is the front door.",
  "Signed off, 04:04. The building is quiet. Home is one step from this receiver.",
] as const;

export type Warmth = "cold" | "warm" | "hot";

export type Station = {
  path: string;
  callsign: (typeof CALLSIGNS)[number];
  x: number;
  y: number;
  fragmentIndex: number;
  ceiling: number;
};

export function normalizePath(path: string): string {
  const trimmed = path.trim();
  if (!trimmed) return "/";
  let value = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  try {
    value = decodeURIComponent(value);
  } catch {
    /* keep the raw path */
  }
  if (value.length > 1 && value.endsWith("/")) value = value.slice(0, -1);
  return value;
}

function hashPath(path: string): number {
  let hash = 2166136261;
  for (let i = 0; i < path.length; i += 1) {
    hash ^= path.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function stationFromPath(path: string): Station {
  const normalized = normalizePath(path);
  const hash = hashPath(normalized);
  const x = 0.16 + ((hash >>> 8) % 680) / 1000;
  const y = 0.2 + ((hash >>> 16) % 600) / 1000;
  return {
    path: normalized,
    callsign: CALLSIGNS[hash % CALLSIGNS.length],
    x,
    y,
    fragmentIndex: (hash >>> 24) % FRAGMENTS.length,
    ceiling: 26 + (hash % 120) / 10,
  };
}

export function proximityTo(
  x: number,
  y: number,
  targetX: number,
  targetY: number,
): number {
  const distance = Math.hypot(x - targetX, y - targetY);
  return Math.max(0, Math.min(1, 1 - distance / 0.48));
}

export function frequencyFor(proximity: number, ceiling: number): number {
  const clamped = Math.max(0, Math.min(1, proximity));
  return 4 + clamped * (ceiling - 4);
}

export function warmth(proximity: number): Warmth {
  if (proximity >= 0.82) return "hot";
  if (proximity >= 0.4) return "warm";
  return "cold";
}