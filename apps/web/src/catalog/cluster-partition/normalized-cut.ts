// Adapted from graph-goodies Structure.decomposeHierarchy at
// https://github.com/lloydrichards/proj_okf-graph/blob/374153c99f54d62bb3dc794f72d0cca6e8e47895/packages/graph-goodies/src/Structure.ts
// The adjacent LICENSE applies to the adapted code.
import { Array as Arr, Order } from "effect";

export type Pair = readonly [source: number, target: number, weight: number];
type Neighbor = readonly [node: number, weight: number];
export type Group = {
  readonly nodes: ReadonlyArray<number>;
  readonly links: ReadonlyArray<Pair>;
};

function visitNeighbors(
  order: Array<number>,
  adjacent: ReadonlyMap<number, ReadonlyArray<Neighbor>>,
  seen: Set<number>,
  cursor: number,
) {
  const current = order[cursor];
  if (current === undefined) return;
  for (const [next] of adjacent.get(current) ?? []) {
    if (seen.has(next)) continue;
    seen.add(next);
    order.push(next);
  }
}

function breadthFirstOrder(
  seed: number,
  nodes: ReadonlyArray<number>,
  adjacent: ReadonlyMap<number, ReadonlyArray<Neighbor>>,
) {
  const order: Array<number> = [];
  const seen = new Set<number>();
  let cursor = 0;
  for (const root of [seed, ...nodes]) {
    if (seen.has(root)) continue;
    seen.add(root);
    order.push(root);
    for (; cursor < order.length; cursor++)
      visitNeighbors(order, adjacent, seen, cursor);
  }
  return order;
}

function bestPrefix(
  order: ReadonlyArray<number>,
  adjacent: ReadonlyMap<number, ReadonlyArray<Neighbor>>,
  totalVolume: number,
  minimum: number,
) {
  const left = new Set<number>();
  let crossing = 0;
  let volume = 0;
  let size = 0;
  let score = 1;
  for (const node of order) {
    const neighbors = adjacent.get(node) ?? [];
    for (const [next, weight] of neighbors) {
      crossing += left.has(next) ? -weight : weight;
      volume += weight;
    }
    left.add(node);
    const oppositeVolume = totalVolume - volume;
    if (
      left.size < minimum ||
      order.length - left.size < minimum ||
      volume === 0 ||
      oppositeVolume === 0
    )
      continue;
    const cut = (crossing * totalVolume) / (volume * oppositeVolume);
    if (cut < score) {
      score = cut;
      size = left.size;
    }
  }
  return { size, score };
}

function bestBoundary(group: Group, minimum: number) {
  const adjacent = new Map(
    Arr.map(group.nodes, (node) => [node, new Array<Neighbor>()] as const),
  );
  let totalVolume = 0;
  for (const [source, target, weight] of group.links) {
    adjacent.get(source)?.push([target, weight]);
    adjacent.get(target)?.push([source, weight]);
    totalVolume += 2 * weight;
  }
  for (const neighbors of adjacent.values())
    neighbors.sort((a, b) => Order.Number(a[0], b[0]));
  const seeds = Math.min(32, group.nodes.length);
  let best: ReadonlyArray<number> = [];
  let bestScore = 1;
  for (let index = 0; index < seeds; index++) {
    const seed = group.nodes[Math.floor((index * group.nodes.length) / seeds)];
    if (seed === undefined) continue;
    const order = breadthFirstOrder(seed, group.nodes, adjacent);
    const { size, score } = bestPrefix(order, adjacent, totalVolume, minimum);
    if (score < bestScore) {
      best = Arr.take(order, size);
      bestScore = score;
    }
  }
  return new Set(best);
}

export function normalizedCutGroups(
  group: Group,
  depth: number,
  minimum: number,
): ReadonlyArray<Group> {
  if (depth === 0 || group.nodes.length < 2 * minimum) return [group];

  const left = bestBoundary(group, minimum);
  if (left.size === 0) return [group];
  const leftNodes = Arr.filter(group.nodes, (node) => left.has(node));
  const rightNodes = Arr.filter(group.nodes, (node) => !left.has(node));
  const leftLinks: Array<Pair> = [];
  const rightLinks: Array<Pair> = [];
  for (const link of group.links) {
    const [source, target] = link;
    const inLeft = left.has(source);
    if (inLeft === left.has(target))
      (inLeft ? leftLinks : rightLinks).push(link);
  }

  return [
    ...normalizedCutGroups(
      { nodes: leftNodes, links: leftLinks },
      depth - 1,
      minimum,
    ),
    ...normalizedCutGroups(
      { nodes: rightNodes, links: rightLinks },
      depth - 1,
      minimum,
    ),
  ];
}
