import { Array as Arr, Graph, Result, Schema } from "effect";
import { expect, it } from "vitest";
import {
  buildIndexedGraph,
  inspectPackage,
  ReleaseCatalog,
} from "../src/catalog/graph";
import { layoutCatalog } from "../src/catalog/layout";
import {
  buildRepositoryGraph,
  inspectRepository,
} from "../src/catalog/repositories";

const generatedAt = "2026-12-18T06:29:41.876Z";
const catalog = Result.getOrThrow(
  Schema.decodeResult(ReleaseCatalog)({
    generatedAt,
    packages: {
      alpha: {
        "1.0.0": {
          dependencies: { beta: "^1", internal: "^1" },
          peerDependencies: { effect: "^4", "@effect/platform": "^4" },
        },
      },
      internal: { "1.0.0": { dependencies: { beta: "^1" } } },
      beta: { "1.0.0": { peerDependencies: { effect: "^4" } } },
      unknown: {},
    },
  }),
);

it("adds only Effect core to the indexed graph and preserves its observed declarations", () => {
  const graph = buildIndexedGraph(catalog);
  expect(Graph.nodeCount(graph)).toBe(5);
  expect(Graph.edgeCount(graph)).toBe(5);

  const view = layoutCatalog(catalog, graph);
  expect(Arr.some(view.nodes, (node) => node.name === "@effect/platform")).toBe(
    false,
  );
  const core = Arr.findFirst(view.nodes, (node) => node.core === true);
  expect(core).toMatchObject({
    _tag: "Some",
    value: { name: "effect", x: 0, y: 0, consumers: 2, external: true },
  });
  if (core._tag !== "Some") throw new Error("Missing Effect package.");
  expect(inspectPackage(catalog, graph, core.value.id)).toMatchObject({
    releases: 0,
    dependencies: [],
    consumers: [
      { name: "alpha", declarations: [{ kind: "required-peer", range: "^4" }] },
      { name: "beta", declarations: [{ kind: "required-peer", range: "^4" }] },
    ],
  });
  expect(view.linkKinds).toContainEqual(["required-peer"]);
  expect(core.value.projectClusters).toBeUndefined();
  expect(view.clusters.equal.depths[0]?.[0]?.packages).toBe(4);
  expect(view.projectClusters.equal.depths[0]?.[0]?.packages).toBe(3);
  expect(Graph.edgeCount(graph)).toBe(5);
});

it("keeps existing metadata for an indexed Effect release without adding a second node", () => {
  const withCore = {
    ...catalog,
    packages: {
      ...catalog.packages,
      effect: { "4.0.0": { dependencies: { beta: "^1" } } },
    },
  };
  const graph = buildIndexedGraph(withCore);
  const view = layoutCatalog(withCore, graph);
  const matches = Arr.filter(view.nodes, (node) => node.name === "effect");
  expect(matches).toHaveLength(1);
  const [core] = matches;
  if (!core) throw new Error("Missing Effect package.");
  expect(core.external).toBeUndefined();
  expect(inspectPackage(withCore, graph, core.id)).toMatchObject({
    releases: 1,
    dependencies: [
      { name: "beta", declarations: [{ kind: "runtime", range: "^1" }] },
    ],
  });
});

it("keeps distinct repository edges and their declaring package evidence", () => {
  const { graph, members, unknown } = buildRepositoryGraph(
    buildIndexedGraph(catalog),
    {
      generatedAt,
      packages: [
        { name: "alpha", github: { repo: "owner/alpha" } },
        {
          name: "internal",
          repositoryUrl: "https://github.com/OWNER/alpha.git",
        },
        { name: "beta", github: { repo: "owner/beta" } },
        { name: "unknown" },
      ],
    },
  );
  expect(Graph.nodeCount(graph)).toEqual(3);
  expect(Graph.edgeCount(graph)).toEqual(3);
  expect(unknown).toEqual(1);

  const view = inspectRepository(catalog, graph, members, 0);
  expect(view?.members).toEqual(["alpha", "internal"]);
  expect(view?.dependencies).toMatchObject([
    {
      name: "effect-ts/effect",
      declarations: [{ sourcePackage: "alpha", targetPackage: "effect" }],
    },
    {
      name: "owner/beta",
      declarations: [
        { sourcePackage: "alpha", targetPackage: "beta" },
        { sourcePackage: "internal", targetPackage: "beta" },
      ],
    },
  ]);

  const layout = layoutCatalog(
    catalog,
    graph,
    undefined,
    undefined,
    "repositories",
  );
  const core = Arr.findFirst(layout.nodes, (node) => node.core === true);
  expect(core).toMatchObject({
    _tag: "Some",
    value: { name: "effect-ts/effect", x: 0, y: 0, consumers: 2 },
  });
  if (core._tag !== "Some") throw new Error("Missing Effect repository.");
  expect(
    inspectRepository(catalog, graph, members, core.value.id),
  ).toMatchObject({
    releases: 0,
    members: ["effect"],
    consumers: [{ name: "owner/alpha" }, { name: "owner/beta" }],
  });
});
