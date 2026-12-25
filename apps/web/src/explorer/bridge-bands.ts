import { Array as Arr } from "effect";
import type { LayoutNode } from "../catalog/protocol";

const bands = ["20+", "5–19", "2–4", "1"] as const;

export function impactBand(score: number) {
  if (score >= 20) return 0;
  if (score >= 5) return 1;
  if (score >= 2) return 2;
  return 3;
}

export function bridgeBandExtent(nodes: ReadonlyArray<LayoutNode>) {
  let top = 0;
  let bottom = 0;
  for (const node of nodes) {
    if (!node.bridge) continue;
    top = Math.min(top, node.y);
    bottom = Math.max(bottom, node.y);
  }
  return { top, bottom };
}

export function bridgeBandGuides(
  { top, bottom }: ReturnType<typeof bridgeBandExtent>,
  spacing: number,
) {
  const gap = Math.max(100, Math.min(420, (bottom - top) / 3.4)) + spacing;
  const center = (top + bottom) / 2;
  return Arr.map(bands, (label, index) => ({
    label,
    y: center + (index - 1.5) * gap,
  }));
}
