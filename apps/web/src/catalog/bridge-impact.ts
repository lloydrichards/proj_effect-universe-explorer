import { Array as Arr, Graph, Option } from "effect";
import type { IndexedGraph } from "./graph";
import { coreName } from "./force-settings";
import type { BridgeImpact, GraphScope } from "./protocol";

type Neighbors = (node: Graph.NodeIndex) => ReadonlyArray<Graph.NodeIndex>;

function visitPiece(
  start: Graph.NodeIndex,
  neighbors: Neighbors,
  visited: Set<Graph.NodeIndex>,
) {
  const frontier = [start];
  visited.add(start);
  for (const node of frontier) {
    for (const next of neighbors(node)) {
      if (visited.has(next)) continue;
      visited.add(next);
      frontier.push(next);
    }
  }
  return frontier;
}

function remainingPieces(
  removed: Graph.NodeIndex,
  neighbors: Neighbors,
  omitted?: Graph.NodeIndex,
) {
  const visited = new Set([removed]);
  if (omitted !== undefined) visited.add(omitted);
  const pieces: Array<ReadonlyArray<Graph.NodeIndex>> = [];
  for (const start of neighbors(removed)) {
    if (!visited.has(start)) pieces.push(visitPiece(start, neighbors, visited));
  }
  return pieces.sort((a, b) => b.length - a.length);
}

function coreId(graph: IndexedGraph, scope: GraphScope) {
  return Option.getOrUndefined(
    Graph.findNode(graph, (name) => name === coreName(scope)),
  );
}

export function bridgeSplit(
  graph: IndexedGraph,
  id: Graph.NodeIndex,
  scope: GraphScope = "indexed",
) {
  const core = coreId(graph, scope);
  if (id === core) return undefined;
  const pieces = remainingPieces(
    id,
    (node) => [
      ...Graph.successors(graph, node),
      ...Graph.predecessors(graph, node),
    ],
    core,
  );
  return pieces.length > 1 ? { pieces } : undefined;
}

export function bridgeProjection(
  graph: IndexedGraph,
  scope: GraphScope = "indexed",
) {
  const core = coreId(graph, scope);
  return Graph.undirected<Graph.NodeIndex, undefined>((projection) => {
    const ids = new Map<Graph.NodeIndex, Graph.NodeIndex>();
    for (const original of Graph.indices(Graph.nodes(graph))) {
      if (original !== core)
        ids.set(original, Graph.addNode(projection, original));
    }

    const added = new Set<string>();
    for (const { source, target } of Graph.values(Graph.edges(graph))) {
      const from = ids.get(source);
      const to = ids.get(target);
      if (from === undefined || to === undefined || from === to) continue;
      const key = `${Math.min(from, to)}:${Math.max(from, to)}`;
      if (added.has(key)) continue;
      added.add(key);
      Graph.addEdge(projection, from, to, undefined);
    }
  });
}

export function bridgeImpacts(
  graph: IndexedGraph,
  scope: GraphScope = "indexed",
  undirected = bridgeProjection(graph, scope),
): ReadonlyMap<Graph.NodeIndex, BridgeImpact> {
  const neighbors = new Map<Graph.NodeIndex, ReadonlyArray<Graph.NodeIndex>>();
  const originalIds = new Map<Graph.NodeIndex, Graph.NodeIndex>();
  for (const [id, original] of Graph.entries(Graph.nodes(undirected))) {
    neighbors.set(id, Graph.neighbors(undirected, id));
    originalIds.set(id, original);
  }

  const scores = new Map<Graph.NodeIndex, BridgeImpact>();
  for (const id of Graph.articulationPoints(undirected)) {
    const original = originalIds.get(id);
    if (original === undefined) continue;
    const pieces = remainingPieces(id, (node) => neighbors.get(node) ?? []);
    scores.set(original, {
      parts: pieces.length,
      detached: Arr.reduce(
        Arr.drop(pieces, 1),
        0,
        (total, piece) => total + piece.length,
      ),
    });
  }
  return scores;
}
