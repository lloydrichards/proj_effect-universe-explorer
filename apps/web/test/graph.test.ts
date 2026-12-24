import { Graph, Result, Schema } from "effect";
import { expect, it } from "vitest";
import {
  buildIndexedGraph,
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
    packages: 3,
    releases: 4,
    links: 2,
    connectedGroups: 1,
    isolatedPackages: 1,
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
