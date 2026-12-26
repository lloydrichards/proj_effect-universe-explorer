import { dependencyWeight } from "./dependency-weights";
import { Array as Arr, Graph, Order, String as Str } from "effect";
import {
  normalizedCutGroups,
  type Group,
  type Pair,
} from "./cluster-partition/normalized-cut";
import type { IndexedGraph } from "./graph";
import type { ClusterGroup, ClusterLevels, ClusterWeighting } from "./protocol";

function summarizeGroups(
  groups: ReadonlyArray<Group>,
  names: ReadonlyMap<number, string>,
  links: ReadonlyArray<Pair>,
) {
  const membership = new Map<number, number>();
  const sorted = Arr.copy(groups).sort(
    (a, b) =>
      b.nodes.length - a.nodes.length || (a.nodes[0] ?? 0) - (b.nodes[0] ?? 0),
  );
  const details = Arr.map(sorted, ({ nodes, links }, id) => {
    const degree = new Map<number, number>();
    for (const [source, target] of links) {
      degree.set(source, (degree.get(source) ?? 0) + 1);
      degree.set(target, (degree.get(target) ?? 0) + 1);
    }
    let anchor = "";
    let highest = -1;
    for (const node of nodes) {
      membership.set(node, id);
      const name = names.get(node) ?? "";
      const score = degree.get(node) ?? 0;
      if (
        score > highest ||
        (score === highest && Str.localeCompare(name, anchor) < 0)
      ) {
        highest = score;
        anchor = name;
      }
    }
    return {
      id,
      anchor,
      packages: nodes.length,
      internalLinks: links.length,
      boundaryLinks: 0,
    };
  });

  for (const [source, target] of links) {
    const from = membership.get(source);
    const to = membership.get(target);
    if (from === undefined || to === undefined || from === to) continue;
    const first = details[from];
    const second = details[to];
    if (first) first.boundaryLinks++;
    if (second) second.boundaryLinks++;
  }

  return { membership, groups: details satisfies ReadonlyArray<ClusterGroup> };
}

function projection(graph: IndexedGraph, weighting: ClusterWeighting) {
  const unique = new Map<string, Pair>();
  for (const { source, target, data } of Graph.values(Graph.edges(graph))) {
    if (source === target) continue;
    const from = Math.min(source, target);
    const to = Math.max(source, target);
    const key = `${from}:${to}`;
    const weight =
      weighting === "equal"
        ? 100
        : Arr.reduce(data, 0, (max, item) =>
            Math.max(max, dependencyWeight[item.kind]),
          );
    const previous = unique.get(key);
    if (!previous || previous[2] < weight) unique.set(key, [from, to, weight]);
  }
  return Array.from(unique.values());
}

export function analyzeClusters(
  graph: IndexedGraph,
  components: ReadonlyArray<
    ReadonlyArray<number>
  > = Graph.weaklyConnectedComponents(graph),
  weighting: ClusterWeighting = "equal",
) {
  const connected: Array<Group & { links: Array<Pair> }> = [];
  const groupByNode = new Map<number, (typeof connected)[number]>();
  for (const component of components) {
    if (component.length < 2) continue;
    const group = {
      nodes: Arr.copy(component).sort(Order.Number),
      links: new Array<Pair>(),
    };
    connected.push(group);
    for (const node of component) groupByNode.set(node, group);
  }

  const links = projection(graph, weighting);
  for (const link of links) groupByNode.get(link[0])?.links.push(link);

  const names = new Map(Graph.entries(Graph.nodes(graph)));
  let groups: ReadonlyArray<Group> = connected;
  const depths = [];
  for (let depth = 0; depth <= 5; depth++) {
    if (depth > 0) {
      const minimum = depth <= 3 ? 14 : 7;
      groups = Arr.flatMap(groups, (group) =>
        normalizedCutGroups(group, 1, minimum),
      );
    }
    depths.push(summarizeGroups(groups, names, links));
  }
  const levels: ClusterLevels = {
    coarse: depths[3]?.groups ?? [],
    fine: depths[5]?.groups ?? [],
    depths: Arr.map(depths, (level) => level.groups),
  };
  const membership = new Map<number, readonly [number, number]>();
  const depthMembership = new Map<number, ReadonlyArray<number>>();
  for (const [node, coarse] of depths[3]?.membership ?? []) {
    const fine = depths[5]?.membership.get(node);
    if (fine === undefined) continue;
    membership.set(node, [coarse, fine]);
    depthMembership.set(
      node,
      Arr.map(depths, (level) => level.membership.get(node) ?? -1),
    );
  }
  return { levels, membership, depthMembership };
}

export function compareClusters(
  graph: IndexedGraph,
  components: ReadonlyArray<ReadonlyArray<number>>,
) {
  return {
    equal: analyzeClusters(graph, components),
    weighted: analyzeClusters(graph, components, "weighted"),
  };
}
