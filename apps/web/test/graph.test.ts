import { Graph, Result, Schema } from "effect";
import { expect, it } from "vitest";
import {
  buildIndexedGraph,
  inspectPackage,
  ReleaseCatalog,
  summarizeCatalog,
} from "../src/catalog/graph";

const decode = Schema.decodeUnknownResult(ReleaseCatalog);

it("groups declarations by directed indexed pair and retains version and dependency kind", () => {
  const catalog = Result.getOrThrow(
    decode({
      generatedAt: "2026-12-18T06:29:41.876Z",
      packages: {
        consumer: {
          "1.0.0": {
            dependencies: { library: "^1", consumer: "^1", external: "^1" },
          },
          "2.0.0": {
            peerDependencies: { library: "^2" },
            optionalPeers: ["library"],
            optionalDependencies: { library: "^3" },
          },
        },
        library: { "1.0.0": { peerDependencies: { consumer: "^2" } } },
        isolated: { "1.0.0": {} },
      },
    }),
  );
  const graph = buildIndexedGraph(catalog);
  expect(summarizeCatalog(catalog, graph)).toEqual({
    generatedAt: "2026-12-18T06:29:41.876Z",
    packages: 4,
    releases: 4,
    links: 2,
    connectedGroups: 1,
    isolatedPackages: 2,
    unknownRepositories: 0,
  });
  expect([...Graph.values(Graph.edges(graph))]).toMatchObject([
    {
      data: [
        { version: "1.0.0", range: "^1", kind: "runtime" },
        { version: "2.0.0", range: "^2", kind: "optional-peer" },
        { version: "2.0.0", range: "^3", kind: "optional-runtime" },
      ],
    },
    { data: [{ version: "1.0.0", range: "^2", kind: "required-peer" }] },
  ]);
});

it("rejects malformed dependency ranges at the catalog boundary", () => {
  expect(
    Result.isFailure(
      decode({
        generatedAt: "2026-12-18T06:29:41.876Z",
        packages: { invalid: { "1.0.0": { peerDependencies: { effect: 4 } } } },
      }),
    ),
  ).toBe(true);
});

it("keeps external dependencies in package evidence but counts only indexed consumers", () => {
  const catalog = Result.getOrThrow(
    decode({
      generatedAt: "2026-12-18T06:29:41.876Z",
      packages: {
        consumer: {
          "1.0.0": { dependencies: { library: "^2", external: "^3" } },
        },
        library: {},
      },
    }),
  );
  const graph = buildIndexedGraph(catalog);
  const nodes = new Map(
    Array.from(Graph.entries(Graph.nodes(graph)), ([id, name]) => [name, id]),
  );
  const consumer = nodes.get("consumer");
  const library = nodes.get("library");
  if (consumer === undefined || library === undefined)
    throw new Error("Fixture is missing a graph node.");

  expect(inspectPackage(catalog, graph, consumer)).toEqual({
    releases: 1,
    dependencies: [
      {
        name: "external",
        declarations: [{ kind: "runtime", range: "^3", version: "1.0.0" }],
      },
      {
        id: library,
        name: "library",
        declarations: [{ kind: "runtime", range: "^2", version: "1.0.0" }],
      },
    ],
    consumers: [],
  });
  expect(inspectPackage(catalog, graph, library)?.consumers).toMatchObject([
    { id: consumer, name: "consumer", declarations: [{ range: "^2" }] },
  ]);
});
