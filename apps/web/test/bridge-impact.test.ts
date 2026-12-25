import { Graph } from "effect";
import { expect, it } from "vitest";
import type { Declaration } from "../src/catalog/protocol";
import { bridgeImpacts, bridgeSplit } from "../src/catalog/bridge-impact";

it("ranks cut packages by the nodes outside their largest surviving piece", () => {
  const graph = Graph.directed<string, ReadonlyArray<Declaration>>((graph) => {
    const cut = Graph.addNode(graph, "cut");
    const a = Graph.addNode(graph, "a");
    const b = Graph.addNode(graph, "b");
    const c = Graph.addNode(graph, "c");
    const d = Graph.addNode(graph, "d");
    const e = Graph.addNode(graph, "e");
    Graph.addNode(graph, "isolated");
    Graph.addEdge(graph, a, cut, []);
    Graph.addEdge(graph, cut, a, []);
    Graph.addEdge(graph, cut, b, []);
    Graph.addEdge(graph, cut, e, []);
    Graph.addEdge(graph, b, c, []);
    Graph.addEdge(graph, c, d, []);
    Graph.addEdge(graph, d, b, []);
  });

  expect(Array.from(bridgeImpacts(graph))).toEqual([
    [0, { parts: 3, detached: 2 }],
    [2, { parts: 2, detached: 2 }],
  ]);
  expect(bridgeSplit(graph, 0)).toEqual({ pieces: [[2, 3, 4], [1], [5]] });
  expect(bridgeSplit(graph, 2)).toEqual({
    pieces: [
      [0, 1, 5],
      [3, 4],
    ],
  });
  expect(bridgeSplit(graph, 1)).toBeUndefined();
});

it.each([
  ["indexed", "effect"],
  ["repositories", "effect-ts/effect"],
] as const)(
  "ignores paths through the shared core in %s bridge analysis",
  (scope, coreName) => {
    const graph = Graph.directed<string, ReadonlyArray<Declaration>>(
      (graph) => {
        const core = Graph.addNode(graph, coreName);
        const left = Graph.addNode(graph, "left");
        const bridge = Graph.addNode(graph, "bridge");
        const right = Graph.addNode(graph, "right");
        Graph.addEdge(graph, left, bridge, []);
        Graph.addEdge(graph, bridge, right, []);
        Graph.addEdge(graph, left, core, []);
        Graph.addEdge(graph, core, right, []);
      },
    );

    expect(Array.from(bridgeImpacts(graph, scope))).toEqual([
      [2, { parts: 2, detached: 1 }],
    ]);
    expect(bridgeSplit(graph, 2, scope)).toEqual({ pieces: [[3], [1]] });
    expect(bridgeSplit(graph, 0, scope)).toBeUndefined();
  },
);
