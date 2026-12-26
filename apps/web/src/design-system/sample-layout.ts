import {
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  type SimulationLinkDatum,
} from "d3-force";
import { Array as Arr, Option } from "effect";
import {
  defaultForces,
  springWeight,
  type ForceSettings,
} from "../explorer/force-motion";
import type { ClusterView } from "../explorer/cluster-view";
import type { Sample, SampleNode, Lens } from "./sample-graph";

export const initialClusters: ClusterView = { detail: 3, weighting: "equal" };

export type Projection = {
  graph: Sample;
  lens: Lens;
  forces: ForceSettings;
  clusters: ClusterView;
  selected: SampleNode | undefined;
  preview: boolean;
};

// Small, repeatable fixture partitions keep the layouts legible at every depth.
// The guide solves only this fixture and uses illustrative cluster memberships.
function membership(node: SampleNode, clusters: ClusterView) {
  if (node.core && clusters.projectOnly) return undefined;
  if (clusters.detail === 0) return 0;
  if (clusters.detail === 1) return node.x < 0 ? 0 : 1;
  if (node.x < 0) {
    if (clusters.detail >= 5 && node.x < -300) return 4;
    return clusters.detail >= 4 && node.y > 0 ? 3 : 0;
  }
  if (node.x === 0) return clusters.weighting === "weighted" ? 1 : 0;
  return clusters.detail >= 3 && node.y > 100 ? 2 : 1;
}

export function groupSamples(graph: Sample, clusters: ClusterView) {
  const assignments = Arr.map(graph.nodes, (node) =>
    membership(node, clusters),
  );
  const ids = Arr.dedupe(Arr.filter(assignments, (id) => id !== undefined));
  return Arr.map(ids, (id) => {
    const members = Arr.filter(
      graph.nodes,
      (node) => assignments[node.id] === id,
    );
    let internal = 0;
    let boundary = 0;
    for (const { from, to } of graph.edges) {
      const a = assignments[from],
        b = assignments[to];
      if (a === undefined || b === undefined) continue;
      if (a === id && b === id) internal++;
      else if (a === id || b === id) boundary++;
    }
    return { id, members, internal, boundary };
  });
}

export const directions = ["All links", "Consumers", "Dependencies"] as const;
export type Direction = (typeof directions)[number];

export function visibleEdges({
  graph,
  lens,
  forces,
  selected,
  clusters,
}: Projection) {
  const projectOnly =
    lens === "Bridges" || (lens === "Clusters" && clusters.projectOnly);
  return Arr.filter(
    graph.edges,
    ({ from, to }) =>
      !graph.nodes[to]?.core ||
      (!projectOnly &&
        (forces.showCoreLinks || to === selected?.id || from === selected?.id)),
  );
}

// Selection is a paint change. Only an explicit bridge split enters the solver.
export function settleLayout(
  graph: Sample,
  lens: Lens,
  forces: ForceSettings,
  clusters: ClusterView,
  split?: SampleNode,
) {
  const bridges = lens === "Bridges";
  const grouped = lens === "Clusters";
  const projectOnly = bridges || (grouped && clusters.projectOnly);
  const nodes = Arr.map(graph.nodes, (node) => {
    const group = membership(node, clusters);
    const spread = 1 + (forces.repulsion - defaultForces.repulsion) / 700;
    let x = node.x * spread;
    let y = node.y * spread;
    if (grouped && group !== undefined) {
      const gap = (forces.groupSpacing - defaultForces.groupSpacing) * 0.52;
      x += Math.sign(x) * gap;
      y += Math.sign(y) * gap;
    }
    if (bridges && split?.pieces) {
      const part = Option.getOrElse(
        Arr.findFirstIndex(split.pieces, (piece) =>
          Arr.contains(piece, node.id),
        ),
        () => -1,
      );
      if (part >= 0) {
        const gap = 24 + forces.groupSpacing * 0.46;
        x += (part === 0 ? -1 : 1) * gap;
        y += part === 2 ? gap : 0;
      }
    } else if (bridges && node.impact) {
      const gap = forces.bridgeSpacing;
      if (forces.bridgeLayout === "spread") {
        x *= 1 + gap / 120;
        y *= 1 + gap / 180;
      }
      if (forces.bridgeLayout === "bands")
        y = (node.impact.detached >= 5 ? -1 : 1) * (72 + gap);
    }
    const pinned = node.core && forces.pinCore;
    if (pinned) {
      x = node.x;
      y = node.y;
    }
    return {
      ...node,
      x,
      y,
      group,
      anchorX: x,
      anchorY: y,
      fx: pinned ? x : null,
      fy: pinned ? y : null,
    };
  });
  // D3 mutates link endpoints. Never give it the shared evidence objects.
  type Point = (typeof nodes)[number];
  type Spring = SimulationLinkDatum<Point> & { strength: number };
  const springs: Array<Spring> = [];
  for (const edge of graph.edges) {
    const core = graph.nodes[edge.to]?.core;
    if (core && projectOnly) continue;
    if (split && (edge.from === split.id || edge.to === split.id)) continue;
    const weight = springWeight(
      edge.kinds,
      bridges ? forces.bridgeSprings : "graph",
      clusters.weighting,
    );
    const projectPull = bridges ? forces.linkPull : 100;
    const pull = core ? forces.corePull : projectPull;
    springs.push({
      source: edge.from,
      target: edge.to,
      strength: weight * pull * 0.0012,
    });
  }
  const dense = graph.dense;
  const simulation = forceSimulation(nodes)
    .stop()
    .force("anchorX", forceX<Point>((n) => n.anchorX).strength(0.32))
    .force("anchorY", forceY<Point>((n) => n.anchorY).strength(0.32))
    .force(
      "charge",
      forceManyBody().strength((dense ? -0.44 : -12) * forces.repulsion),
    )
    .force(
      "link",
      forceLink<Point, Spring>(springs)
        .id((n) => n.id)
        .distance(dense ? 46 : 175)
        .strength((link) => link.strength),
    )
    .force("collide", forceCollide(dense ? 7 : 54).iterations(2))
    .alphaDecay(0.08);
  simulation.tick(dense ? 48 : 90);
  return nodes;
}

export type GraphPoint = ReturnType<typeof settleLayout>[number];

export type Link = Sample["edges"][number];
export type Role = "selected" | "consumer" | "dependency" | "context";

export function edgeRole(
  edge: Link,
  selected: number | undefined,
  direction: Direction,
): Role {
  if (edge.from === selected && direction !== "Consumers") return "dependency";
  if (edge.to === selected && direction !== "Dependencies") return "consumer";
  return "context";
}

export function nodeRole(
  id: number,
  selected: SampleNode | undefined,
  edges: ReadonlyArray<Link>,
  direction: Direction,
): Role {
  if (id === selected?.id) return "selected";
  for (const edge of edges) {
    if (edge.from !== id && edge.to !== id) continue;
    const role = edgeRole(edge, selected?.id, direction);
    if (role !== "context") return role;
  }
  return "context";
}
