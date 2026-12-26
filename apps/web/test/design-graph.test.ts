import { Array as Arr } from "effect";
import { expect, it } from "vitest";
import { edgePath, edgeStyles } from "../src/design-system/edge-path";
import { denseSample, samples } from "../src/design-system/sample-graph";
import {
  edgeRole,
  initialClusters,
  nodeRole,
  settleLayout,
  visibleEdges,
  type Projection,
} from "../src/design-system/sample-layout";
import { defaultForces } from "../src/explorer/force-motion";

const graph = samples.indexed;
const selected = graph.nodes[0];
const view: Projection = {
  graph,
  selected,
  lens: "Dependencies",
  forces: defaultForces,
  clusters: initialClusters,
  preview: false,
};

it("keeps arrow direction tied to the declaring package across selections and filters", () => {
  const edges = visibleEdges(view);
  expect(selected?.name).toBe("@demo/store");
  for (const edge of edges) {
    const source = graph.nodes[edge.from];
    const target = graph.nodes[edge.to];
    expect(source?.details.dependencies).toContainEqual(
      expect.objectContaining({ id: edge.to, name: target?.name }),
    );
    expect(edgeRole(edge, edge.from, "All links")).toBe("dependency");
    expect(edgeRole(edge, edge.to, "All links")).toBe("consumer");
    expect(edgeRole(edge, edge.to, "Dependencies")).toBe("context");
    expect(edgeRole(edge, edge.from, "Consumers")).toBe("context");
  }
  const roles = Arr.map(graph.nodes, (node) =>
    nodeRole(node.id, selected, edges, "All links"),
  );
  expect(Arr.filter(roles, (r) => r === "consumer")).toHaveLength(3);
  expect(Arr.filter(roles, (r) => r === "dependency")).toHaveLength(3);
});

it("hides ambient core links, reveals direct declarations and excludes core from bridges", () => {
  const hasCore = (projection: Projection) =>
    Arr.some(
      visibleEdges(projection),
      (edge) => graph.nodes[edge.to]?.core === true,
    );
  expect(hasCore({ ...view, selected: undefined })).toBe(false);
  expect(hasCore(view)).toBe(true);
  expect(hasCore({ ...view, lens: "Bridges" })).toBe(false);
  expect(
    hasCore({
      ...view,
      lens: "Clusters",
      clusters: { ...initialClusters, projectOnly: true },
    }),
  ).toBe(false);
});

it("solves fresh copies deterministically and keeps pinned core fixed as spacing changes", () => {
  for (const sample of [samples.indexed, samples.repositories]) {
    const initial = structuredClone(sample.edges);
    const solve = (repulsion: number, showCoreLinks = false) =>
      Arr.map(
        settleLayout(
          sample,
          "Dependencies",
          { ...defaultForces, repulsion, showCoreLinks },
          initialClusters,
        ),
        ({ x, y }) => [x, y],
      );
    const rest = solve(defaultForces.repulsion);
    const spread = solve(95);
    expect(spread).not.toEqual(rest);
    expect(solve(defaultForces.repulsion, true)).toEqual(rest);
    expect(sample.edges).toEqual(initial);
    for (const node of sample.nodes) {
      if (node.core) expect(spread[node.id]).toEqual([node.x, node.y]);
      expect(Arr.every(spread[node.id] ?? [], Number.isFinite)).toBe(true);
    }
  }
});

it("adds density without changing the initial store evidence", () => {
  const dense = denseSample();
  expect(dense.nodes).toHaveLength(330);
  expect(dense.summary.links).toBe(dense.edges.length);
  expect(dense.nodes[0]?.details).toEqual(selected?.details);
  for (const edge of dense.edges) {
    expect(dense.nodes[edge.from]?.details.dependencies).toContainEqual(
      expect.objectContaining({ id: edge.to }),
    );
  }
});

it("trims every route in source-to-dependency order and skips overlapping marks", () => {
  for (const style of edgeStyles) {
    const path = edgePath(style, [0, 0], [80, 60], 5, 10);
    expect(path).toMatch(/^M4,3[CL].*72,54$/);
    expect(edgePath(style, [80, 60], [0, 0], 10, 5)).toMatch(
      /^M72,54[CL].*4,3$/,
    );
    expect(edgePath(style, [0, 0], [0, 0])).toBe("");
    expect(edgePath(style, [0, 0], [15, 0], 8, 12)).toBe("");
  }
});

it("keeps flow tangents on the reading axis and bows reciprocal arcs to opposite sides", () => {
  expect(edgePath("Flow", [0, 0], [100, 60])).toBe("M0,0C50,0,50,60,100,60");
  expect(edgePath("Flow", [0, 0], [100, 60], 0, 0, "y")).toBe(
    "M0,0C0,30,100,30,100,60",
  );
  expect(edgePath("Straight", [0, 0], [100, 60])).toBe("M0,0L100,60");
  expect(edgePath("Arc", [0, 0], [100, 0])).toContain(",50,-10.5C");
  expect(edgePath("Arc", [100, 0], [0, 0])).toContain(",50,10.5C");
  expect(edgePath("Arc", [0, 0], [1000, 0])).toContain(",500,-28C");
});
