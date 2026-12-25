import { Array as Arr } from "effect";

export const markerBands = [
  { max: 1, label: "1", compact: 1.4, regular: 1.8 },
  { max: 4, label: "2–4", compact: 1.9, regular: 2.6 },
  { max: 11, label: "5–11", compact: 2.7, regular: 3.8 },
  { max: Infinity, label: "12+", compact: 4.1, regular: 5.7 },
] as const;

export const compactOverviewWidth = 480;

export function overviewRadius(
  score: number,
  width: number,
  isolated: boolean,
) {
  if (isolated) return 0.6;
  if (score <= 0) return 1.05;
  const band = Arr.findFirst(markerBands, (band) => score <= band.max);
  return band._tag === "Some"
    ? band.value[width <= compactOverviewWidth ? "compact" : "regular"]
    : 1.05;
}

export const bridgeSizeSamples = [1, 5, 20, 80] as const;

export function bridgeRadius(score: number, width: number, isolated = false) {
  if (score <= 0) return isolated ? 0.55 : 0.85;
  const compact = width <= compactOverviewWidth;
  const radius = 3.4 + 1.23 * Math.log2(score);
  return Math.min(14, radius) * (compact ? 0.73 : 1);
}
