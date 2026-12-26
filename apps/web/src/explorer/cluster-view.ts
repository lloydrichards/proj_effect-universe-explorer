import { Array as Arr } from "effect";
import type {
  CatalogLayout,
  ClusterWeighting,
  LayoutNode,
} from "../catalog/protocol";

export const clusterPalette = [
  "--cluster-blue",
  "--cluster-orange",
  "--cluster-teal",
  "--cluster-pink",
  "--cluster-violet",
  "--cluster-gold",
  "--cluster-green",
  "--cluster-rose",
] as const;

export type ClusterDetail = number;
export type ClusterArea = "largest" | "all";

export type ClusterView = {
  readonly detail: ClusterDetail;
  readonly weighting: ClusterWeighting;
  readonly area?: ClusterArea | undefined;
  readonly projectOnly?: boolean | undefined;
  readonly group?: number | undefined;
};

export function clusterId(node: LayoutNode, view: ClusterView) {
  const membership = view.projectOnly ? node.projectClusters : node.clusters;
  const group = membership?.[view.weighting][view.detail];
  return group === -1 ? undefined : group;
}

// Depth zero is the connected-component partition, ordered by membership size.
export function inLargestProjectComponent(node: LayoutNode) {
  return node.projectClusters?.equal[0] === 0;
}

export function clusterGroups(layout: CatalogLayout, view: ClusterView) {
  const levels = view.projectOnly ? layout.projectClusters : layout.clusters;
  const groups = levels[view.weighting].depths[view.detail] ?? [];
  if (view.area !== "largest") return groups;
  const visible = new Set<number>();
  for (const node of layout.nodes) {
    if (!inLargestProjectComponent(node)) continue;
    const id = clusterId(node, view);
    if (id !== undefined) visible.add(id);
  }
  return Arr.filter(groups, (group) => visible.has(group.id));
}
