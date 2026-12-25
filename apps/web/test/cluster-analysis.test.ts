import { Array as Arr, Graph } from "effect";
import { expect, it } from "vitest";
import { analyzeClusters } from "../src/catalog/cluster-analysis";
import type { Declaration } from "../src/catalog/protocol";

const runtime: Declaration = {
  version: "1.0.0",
  range: "^1.0.0",
  kind: "runtime",
};
const optionalPeer: Declaration = { ...runtime, kind: "optional-peer" };

function addClique(
  graph: Graph.MutableGraph<string, ReadonlyArray<Declaration>>,
  prefix: string,
) {
  const nodes = Arr.makeBy(7, (index) =>
    Graph.addNode(graph, `${prefix}-${index}`),
  );
  for (const from of nodes) {
    for (const to of nodes) {
      if (from < to) Graph.addEdge(graph, from, to, [runtime]);
    }
  }
}

it("refines a coarse group into finer groups and counts each boundary pair once", () => {
  const graph = Graph.directed<string, ReadonlyArray<Declaration>>((graph) => {
    addClique(graph, "a");
    addClique(graph, "b");
    Graph.addEdge(graph, 0, 7, [optionalPeer]);
    Graph.addEdge(graph, 7, 0, [optionalPeer]);
    Graph.addNode(graph, "isolated");
  });
  const result = analyzeClusters(graph);
  expect(result.levels.coarse).toMatchObject([
    { packages: 14, internalLinks: 43, boundaryLinks: 0 },
  ]);
  expect(result.levels.fine).toMatchObject([
    { packages: 7, internalLinks: 21, boundaryLinks: 1 },
    { packages: 7, internalLinks: 21, boundaryLinks: 1 },
  ]);
  expect(result.membership.get(0)).toEqual([0, 0]);
  expect(result.membership.get(7)).toEqual([0, 1]);
  expect(result.membership.has(14)).toBe(false);
  expect(analyzeClusters(graph)).toEqual(result);
});

it("can separate dense runtime groups linked by optional peers when using kind weights", () => {
  const graph = Graph.directed<string, ReadonlyArray<Declaration>>((graph) => {
    const nodes = Arr.makeBy(28, (index) =>
      Graph.addNode(graph, `package-${index}`),
    );
    for (const from of nodes) {
      for (const to of nodes) {
        if (from < to)
          Graph.addEdge(graph, from, to, [
            to < 14 || from >= 14 ? runtime : optionalPeer,
          ]);
      }
    }
  });
  expect(analyzeClusters(graph).levels.coarse).toMatchObject([
    { packages: 28, boundaryLinks: 0 },
  ]);
  expect(
    analyzeClusters(graph, undefined, "weighted").levels.coarse,
  ).toMatchObject([
    { packages: 14, internalLinks: 91, boundaryLinks: 196 },
    { packages: 14, internalLinks: 91, boundaryLinks: 196 },
  ]);
});
