import {
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  type SimulationNodeDatum,
} from "d3-force";
import { hierarchy, packEnclose, packSiblings, tree } from "d3-hierarchy";
import { Array as Arr, Graph, Option } from "effect";
import type { bridgeProjection } from "./bridge-impact";
import type { IndexedGraph } from "./graph";
import type { LayoutNode, TopologyLayout } from "./protocol";

type Point = { id: number; x: number; y: number };
type Circle = { x: number; y: number; r: number };
type Island = Circle & { points: Array<Point>; origin: Circle };
type Context = { label?: string; ids: ReadonlyArray<number> };

export const consumerSupport = 2;
export const consumerSimilarity = 0.1;

function island(points: Array<Point>, origin: Circle): Island {
  return { x: 0, y: 0, r: origin.r + 28, points, origin };
}

function packLayout(
  nodes: ReadonlyArray<LayoutNode>,
  islands: Array<Island>,
  context: ReadonlyArray<Context>,
): TopologyLayout {
  islands.sort((a, b) => b.r - a.r);
  packSiblings(islands);
  const radius = islands.length ? packEnclose(islands).r : 0;
  const positions = new Map<number, Point>();
  const groups = Arr.map(islands, ({ x, y, points, origin }, group) => {
    for (const node of points)
      positions.set(node.id, {
        id: node.id,
        x: x + node.x - origin.x,
        y: y + node.y - origin.y,
      });
    return {
      x,
      y,
      r: origin.r,
      group,
      members: Arr.map(points, ({ id }) => id),
    };
  });
  const areas = [];
  const span = Math.max(420, radius * 2);
  const gap = 12;
  let y = radius + 42;
  for (const { label, ids } of context) {
    if (!ids.length) continue;
    const columns = Math.floor((span - 36) / gap);
    const width = Math.max(210, Math.min(columns, ids.length) * gap + 36);
    const height = Math.ceil(ids.length / columns) * gap + 48;
    const x = -width / 2;
    if (label) areas.push({ label, x, y, width, height });
    for (const [i, id] of ids.entries())
      positions.set(id, {
        id,
        x: x + 23 + (i % columns) * gap,
        y: y + 35 + Math.floor(i / columns) * gap,
      });
    y += height + 42;
  }

  // Keep topology layouts in the overview's world extent so they can share the camera.
  const radiusX = Math.max(1, ...Arr.map(nodes, (node) => Math.abs(node.x)));
  const radiusY = Math.max(1, ...Arr.map(nodes, (node) => Math.abs(node.y)));
  const halfHeight = (radius + y) / 2;
  const centerY = halfHeight - radius;
  const scale = Math.min(radiusX / (span / 2), radiusY / halfHeight);
  const center = (point: { x: number; y: number }) => ({
    x: point.x * scale,
    y: (point.y - centerY) * scale,
  });
  return {
    points: Arr.map(nodes, (node) => center(positions.get(node.id) ?? node)),
    groups: Arr.map(groups, (group) => ({
      ...group,
      ...center(group),
      r: group.r * scale,
    })),
    areas: Arr.map(areas, (area) => ({
      ...area,
      ...center(area),
      width: area.width * scale,
      height: area.height * scale,
    })),
  };
}

type Branch = { members: Array<number>; children: Array<Branch>; size: number };

function positionRegion(root: Branch, size: number) {
  const radial = tree<Branch>().size([2 * Math.PI, 75 + Math.sqrt(size) * 16])(
    hierarchy(root),
  );
  const stems = Arr.map(radial.descendants(), ({ x, y, data }) => ({
    data,
    x: Math.sin(x) * y,
    y: -Math.cos(x) * y,
    r: 14 + 8 * Math.sqrt(data.members.length),
  }));
  const positions = new Map(Arr.map(stems, (node) => [node.data, node]));
  const links = Arr.flatMap(radial.links(), ({ source, target }) => {
    const from = positions.get(source.data);
    const to = positions.get(target.data);
    return from && to ? [{ source: from, target: to }] : [];
  });
  type Stem = (typeof stems)[number];
  forceSimulation(stems)
    .stop()
    .force(
      "links",
      forceLink<Stem, (typeof links)[number]>(links)
        .distance(({ source, target }) => source.r + target.r + 20)
        .strength(0.65),
    )
    .force("charge", forceManyBody().strength(-135))
    .force("collision", forceCollide<Stem>((node) => node.r + 8).iterations(2))
    .force("x", forceX().strength(0.018))
    .force("y", forceY().strength(0.018))
    .tick(115);
  const points = Arr.flatMap(stems, ({ x, y, data }) =>
    Arr.map(data.members, (id, i) => {
      const r = data.members.length === 1 ? 0 : 8 * Math.sqrt(i + 0.55);
      const a = i * 2.399963229728653;
      return { id, x: x + r * Math.cos(a), y: y + r * Math.sin(a) };
    }),
  );
  return island(
    points,
    packEnclose(Arr.map(stems, ({ x, y, r }) => ({ x, y, r }))),
  );
}

export function bridgeRegions(
  projection: ReturnType<typeof bridgeProjection>,
  nodes: ReadonlyArray<LayoutNode>,
) {
  const originals = new Map(Graph.entries(Graph.nodes(projection)));
  const bridges = new Set(
    Arr.map(
      Arr.filter(nodes, (node) => node.bridge !== undefined),
      (node) => node.id,
    ),
  );
  const cuts = new Map<number, Branch>();
  const adjacent = new Map<Branch, Array<Branch>>();
  const covered = new Set<number>();
  const blocks = Arr.map(Graph.biconnectedComponents(projection), (block) => {
    const branch: Branch = { members: [], children: [], size: block.length };
    const junctions: Array<Branch> = [];
    adjacent.set(branch, junctions);
    for (const vertex of block) {
      const id = originals.get(vertex);
      if (id === undefined) continue;
      covered.add(id);
      if (!bridges.has(id)) {
        branch.members.push(id);
        continue;
      }
      let cut = cuts.get(id);
      if (!cut) {
        cut = { members: [id], children: [], size: 1 };
        cuts.set(id, cut);
        adjacent.set(cut, []);
      }
      junctions.push(cut);
      adjacent.get(cut)?.push(branch);
    }
    return branch;
  });

  blocks.sort((a, b) => b.size - a.size);
  const visited = new Set<Branch>();
  const regions: Array<Island> = [];
  function collectRegion(root: Branch) {
    const queue = [root];
    visited.add(root);
    let size = 0;
    for (const branch of queue) {
      size += branch.members.length;
      const leaves: Array<number> = [];
      for (const neighbor of adjacent.get(branch) ?? []) {
        if (visited.has(neighbor)) continue;
        visited.add(neighbor);
        if (neighbor.size === 2 && adjacent.get(neighbor)?.length === 1) {
          leaves.push(...neighbor.members);
          size += neighbor.members.length;
        } else {
          branch.children.push(neighbor);
          queue.push(neighbor);
        }
      }
      // Single-project branches share a footprint while keeping their individual dots.
      if (leaves.length)
        branch.children.push({
          members: leaves,
          children: [],
          size: leaves.length,
        });
    }
    return positionRegion(root, size);
  }
  for (const root of blocks) {
    if (!visited.has(root)) regions.push(collectRegion(root));
  }
  return packLayout(nodes, regions, [
    {
      label: "No project links",
      ids: Arr.map(
        Arr.filter(nodes, (node) => !node.core && !covered.has(node.id)),
        ({ id }) => id,
      ),
    },
    {
      ids: Arr.map(
        Arr.filter(nodes, (node) => node.core === true),
        ({ id }) => id,
      ),
    },
  ]);
}

type Overlap = {
  source: number;
  target: number;
  shared: number;
  similarity: number;
};

export function consumerFamilies(
  graph: IndexedGraph,
  nodes: ReadonlyArray<LayoutNode>,
) {
  const core = Option.getOrUndefined(
    Arr.findFirst(nodes, (node) => node.core === true),
  )?.id;
  const overlaps = new Map<number, Map<number, number>>();
  for (const { id } of nodes) {
    const targets = Arr.filter(
      Graph.successors(graph, id),
      (target) => target !== core,
    ).sort((a, b) => a - b);
    for (const [i, source] of targets.entries()) {
      let pairs = overlaps.get(source);
      if (!pairs) {
        pairs = new Map();
        overlaps.set(source, pairs);
      }
      for (const target of targets.slice(i + 1))
        pairs.set(target, (pairs.get(target) ?? 0) + 1);
    }
  }

  const byId = new Map(Arr.map(nodes, (node) => [node.id, node]));
  const links: Array<Overlap> = [];
  const ids = new Map<number, number>();
  const projection = Graph.undirected<number, Overlap>((mutable) => {
    function vertex(id: number) {
      const existing = ids.get(id);
      if (existing !== undefined) return existing;
      const added = Graph.addNode(mutable, id);
      ids.set(id, added);
      return added;
    }
    for (const [source, targets] of overlaps) {
      const from = byId.get(source);
      if (!from) continue;
      for (const [target, shared] of targets) {
        const to = byId.get(target);
        if (!to || shared < consumerSupport) continue;
        const similarity = shared / (from.consumers + to.consumers - shared);
        if (similarity < consumerSimilarity) continue;
        const edge = { source, target, shared, similarity };
        Graph.addEdge(mutable, vertex(source), vertex(target), edge);
        links.push(edge);
      }
    }
  });
  const originals = new Map(Graph.entries(Graph.nodes(projection)));
  const familyOf = new Map<number, number>();
  const groups = Arr.map(
    Graph.connectedComponents(projection),
    (members, index) => {
      const points: Array<SimulationNodeDatum & { id: number }> = [];
      for (const vertex of members) {
        const id = originals.get(vertex);
        if (id === undefined) continue;
        familyOf.set(id, index);
        points.push({ id });
      }
      return { points, links: new Array<Overlap>() };
    },
  );
  for (const link of links) {
    const family = familyOf.get(link.source);
    if (family !== undefined) groups[family]?.links.push({ ...link });
  }
  const islands = Arr.map(groups, ({ points, links }) => {
    forceSimulation(points)
      .stop()
      .force(
        "link",
        forceLink<(typeof points)[number], Overlap>(links)
          .id((point) => point.id)
          .distance(({ similarity }) => 76 - similarity * 42)
          .strength(({ similarity }) => 0.42 + similarity * 0.3),
      )
      .force("charge", forceManyBody().strength(-62))
      .force("collide", forceCollide(13))
      .force("x", forceX().strength(0.035))
      .force("y", forceY().strength(0.035))
      .tick(130);
    const positioned = Arr.map(points, ({ id, x, y }) => ({
      id,
      x: x ?? 0,
      y: y ?? 0,
    }));
    return island(
      positioned,
      packEnclose(Arr.map(positioned, ({ x, y }) => ({ x, y, r: 21 }))),
    );
  });
  return {
    ...packLayout(nodes, islands, [
      {
        label: "Other dependency targets",
        ids: Arr.map(
          Arr.filter(
            nodes,
            (node) => !node.core && node.consumers > 0 && !ids.has(node.id),
          ),
          ({ id }) => id,
        ),
      },
      {
        label: "No direct consumers",
        ids: Arr.map(
          Arr.filter(nodes, (node) => !node.core && node.consumers === 0),
          ({ id }) => id,
        ),
      },
      { ids: core === undefined ? [] : [core] },
    ]),
    links,
  };
}
