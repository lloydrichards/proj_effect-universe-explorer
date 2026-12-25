import { Array as Arr, Result, Schema, String as Str } from "effect";
import { expect, it } from "vitest";
import { buildIndexedGraph, ReleaseCatalog } from "../src/catalog/graph";
import { layoutCatalog } from "../src/catalog/layout";
import {
  clusterGroups,
  inLargestProjectComponent,
} from "../src/explorer/cluster-view";

it("lays out each indexed package once and preserves direction and stable positions", () => {
  const catalog = Result.getOrThrow(
    Schema.decodeResult(ReleaseCatalog)({
      generatedAt: "2026-12-18T06:29:41.876Z",
      packages: {
        consumer: { "1.0.0": { dependencies: { library: "^1" } } },
        library: {},
        isolated: {},
      },
    }),
  );
  const graph = buildIndexedGraph(catalog);
  const layout = layoutCatalog(catalog, graph);
  expect(layoutCatalog(catalog, graph)).toEqual(layout);

  const nodes = new Map(Array.from(layout.nodes, (node) => [node.name, node]));
  expect(nodes.size).toBe(4);
  expect(nodes.get("effect")).toMatchObject({ x: 0, y: 0, isolated: true });
  const consumer = nodes.get("consumer");
  const library = nodes.get("library");
  const isolate = nodes.get("isolated");
  expect(layout.links).toEqual([[consumer?.id, library?.id]]);
  expect(library?.consumers).toBe(1);
  expect(isolate?.isolated).toBe(true);
  expect(layout.isolates).toBeDefined();
  expect(
    Arr.every(
      layout.nodes,
      ({ x, y }) => Number.isFinite(x) && Number.isFinite(y),
    ),
  ).toBe(true);
});

it("preserves node indices across project components, bridge regions, and consumer families", () => {
  const catalog = Result.getOrThrow(
    Schema.decodeResult(ReleaseCatalog)({
      generatedAt: "2026-12-18T06:29:41.876Z",
      packages: {
        first: {
          "1.0.0": { dependencies: { a: "1", b: "1", tail: "1", effect: "1" } },
        },
        second: { "1.0.0": { dependencies: { a: "1", b: "1", effect: "1" } } },
        third: { "1.0.0": { dependencies: { a: "1" } } },
        tool: { "1.0.0": { dependencies: { helper: "1", effect: "1" } } },
        a: {},
        b: {},
        tail: {},
        helper: {},
        lonely: {},
      },
    }),
  );
  const layout = layoutCatalog(catalog, buildIndexedGraph(catalog));
  const ids = new Map(Arr.map(layout.nodes, (node) => [node.id, node.name]));
  const regions = Arr.map(layout.bridgeRegions.groups, ({ members }) =>
    Arr.map(members, (id) => ids.get(id) ?? "").sort(Str.localeCompare),
  );
  expect(regions).toEqual([
    ["a", "b", "first", "second", "tail", "third"],
    ["helper", "tool"],
  ]);
  const focused = Arr.filter(layout.nodes, inLargestProjectComponent);
  expect(Arr.map(focused, ({ name }) => name).sort(Str.localeCompare)).toEqual(
    regions[0],
  );
  const clusterView = {
    detail: 3,
    weighting: "equal",
    projectOnly: true,
  } as const;
  expect(
    Arr.map(
      clusterGroups(layout, { ...clusterView, area: "largest" }),
      (group) => group.packages,
    ),
  ).toEqual([6]);
  expect(
    Arr.map(
      clusterGroups(layout, { ...clusterView, area: "all" }),
      (group) => group.packages,
    ),
  ).toEqual([6, 2]);
  expect(layout.consumerFamilies.groups).toHaveLength(1);
  expect(
    Arr.map(
      layout.consumerFamilies.links,
      ({ source, target, shared, similarity }) => ({
        pair: [ids.get(source) ?? "", ids.get(target) ?? ""].sort(
          Str.localeCompare,
        ),
        shared,
        similarity,
      }),
    ),
  ).toEqual([{ pair: ["a", "b"], shared: 2, similarity: 2 / 3 }]);

  for (const topology of [layout.bridgeRegions, layout.consumerFamilies]) {
    expect(topology.points).toHaveLength(layout.nodes.length);
    expect(
      new Set(Arr.map(topology.points, ({ x, y }) => `${x}:${y}`)).size,
    ).toBe(layout.nodes.length);
    expect(
      Arr.every(
        topology.points,
        ({ x, y }) => Number.isFinite(x) && Number.isFinite(y),
      ),
    ).toBe(true);
  }
});
