import type { LayoutNode } from "../catalog/protocol";

export const lenses = [
  "dependencies",
  "clusters",
  "bridges",
  "consumers",
] as const;
export type Lens = (typeof lenses)[number];

export const lensLabel: Readonly<Record<Lens, string>> = {
  dependencies: "Dependencies",
  clusters: "Clusters",
  bridges: "Bridges",
  consumers: "Consumers",
};

export function lensScore(node: LayoutNode, lens: Lens) {
  return lens === "bridges" ? (node.bridge?.detached ?? 0) : node.consumers;
}
