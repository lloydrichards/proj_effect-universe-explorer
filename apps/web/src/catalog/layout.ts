import {
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  type SimulationLinkDatum,
  type SimulationNodeDatum,
} from "d3-force";
import { packEnclose, packSiblings } from "d3-hierarchy";
import { Array as Arr, Graph, Option, Record, String as Str } from "effect";
import {
  summarizeCatalog,
  type IndexedGraph,
  type ReleaseCatalog,
} from "./graph";
import { bridgeImpacts, bridgeProjection } from "./bridge-impact";
import { compareClusters } from "./cluster-analysis";
import { bridgeRegions, consumerFamilies } from "./topology-layouts";
import { coreName, corePullDefault } from "./force-settings";
import type {
  CatalogLayout,
  DependencyKind,
  GraphScope,
  LayoutNode,
} from "./protocol";

type ForceNode = SimulationNodeDatum & Omit<LayoutNode, "x" | "y">;
type ForceLink = SimulationLinkDatum<ForceNode>;

function positionGroup(nodes: Array<ForceNode>, links: Array<ForceLink>) {
  const core = Option.getOrUndefined(
    Arr.findFirst(nodes, (node) => node.core === true),
  );
  if (core) {
    core.fx = 0;
    core.fy = 0;
  }
  const degree = new Map<number, number>();
  for (const link of links) {
    if (typeof link.source === "number")
      degree.set(link.source, (degree.get(link.source) ?? 0) + 1);
    if (typeof link.target === "number")
      degree.set(link.target, (degree.get(link.target) ?? 0) + 1);
  }
  const spring = forceLink<ForceNode, ForceLink>(links)
    .id((node) => node.id)
    .distance(33);
  if (core)
    spring.strength(({ source, target }) => {
      if (typeof source !== "object" || typeof target !== "object") return 0;
      const baseline =
        1 / Math.min(degree.get(source.id) ?? 1, degree.get(target.id) ?? 1);
      return (
        baseline * (source.core || target.core ? corePullDefault / 100 : 1)
      );
    });

  forceSimulation(nodes)
    .stop()
    .force("links", spring)
    .force("charge", forceManyBody<ForceNode>().strength(-38))
    .force("collision", forceCollide<ForceNode>(7))
    .force("x", forceX<ForceNode>().strength(0.045))
    .force("y", forceY<ForceNode>().strength(0.045))
    .tick(nodes.length > 1200 ? 55 : 155);

  const enclosure = packEnclose(
    Arr.map(nodes, (node) => ({ x: node.x ?? 0, y: node.y ?? 0, r: 9 })),
  );
  return {
    nodes,
    r: enclosure.r + 8,
    x: 0,
    y: 0,
    originX: enclosure.x,
    originY: enclosure.y,
  };
}

function positionIsolates(
  nodes: Array<ForceNode>,
  left: number,
  top: number,
  span: number,
) {
  const gap = 10;
  const columns = Math.max(
    1,
    Math.min(
      nodes.length,
      Math.ceil(Math.sqrt(nodes.length) * 1.7),
      Math.floor(span / gap),
    ),
  );
  const rows = Math.ceil(nodes.length / columns);
  const width = columns * gap + 16;
  const heading = 56;
  const height = rows * gap + heading + 16;
  const x = left + (span - width) / 2;
  const positioned = Arr.map(nodes, (node, index) => ({
    ...node,
    x: x + 12 + (index % columns) * gap,
    y: top + heading + Math.floor(index / columns) * gap,
  }));
  return { positioned, area: { x, y: top, width, height } };
}

export function layoutCatalog(
  catalog: ReleaseCatalog,
  graph: IndexedGraph,
  components = Graph.weaklyConnectedComponents(graph),
  clusters = compareClusters(graph, components),
  scope: GraphScope = "indexed",
  unknownRepositories = 0,
): CatalogLayout {
  const summary = {
    ...summarizeCatalog(catalog, graph, components),
    unknownRepositories,
  };
  const clusterLevels = {
    equal: clusters.equal.levels,
    weighted: clusters.weighted.levels,
  };
  const coreIndex = Graph.findNode(graph, (name) => name === coreName(scope));
  let projects = clusters;
  if (Option.isSome(coreIndex)) {
    const id = coreIndex.value;
    const projectGraph = Graph.mutate(graph, (mutable) => {
      Graph.removeEdges(mutable, Graph.incomingEdges(graph, id));
      Graph.removeEdges(mutable, Graph.outgoingEdges(graph, id));
      return undefined;
    });
    projects = compareClusters(
      projectGraph,
      Graph.weaklyConnectedComponents(projectGraph),
    );
  }
  const projectLevels = {
    equal: projects.equal.levels,
    weighted: projects.weighted.levels,
  };
  const projectLinks = bridgeProjection(graph, scope);
  const bridges = bridgeImpacts(graph, scope, projectLinks);
  const nodes = new Map<Graph.NodeIndex, ForceNode>();
  const groups = new Map<
    Graph.NodeIndex,
    { nodes: Array<ForceNode>; links: Array<ForceLink> }
  >();
  const groupIndex = new Map<Graph.NodeIndex, Graph.NodeIndex>();
  const isolated: Array<ForceNode> = [];
  for (const [id, name] of Graph.entries(Graph.nodes(graph))) {
    const core = name === coreName(scope);
    nodes.set(id, {
      id,
      name,
      consumers: Graph.predecessors(graph, id).length,
      isolated: false,
      ...(scope === "repositories" ? { repository: true } : {}),
      ...(core ? { core: true } : {}),
      ...(scope === "indexed" && core && !Record.has(catalog.packages, name)
        ? { external: true }
        : {}),
    });
  }

  for (const component of components) {
    const root = component[0];
    if (root === undefined) continue;
    const members = Arr.flatMap(component, (id) => {
      const member = nodes.get(id);
      return member ? [member] : [];
    });
    const singleton = component.length === 1 ? members[0] : undefined;
    if (singleton && !singleton.core) {
      isolated.push({ ...singleton, isolated: true });
      continue;
    }
    groups.set(root, {
      nodes: singleton ? [{ ...singleton, isolated: true }] : members,
      links: [],
    });
    for (const id of component) groupIndex.set(id, root);
  }

  const links: Array<readonly [number, number]> = [];
  const linkKinds: Array<ReadonlyArray<DependencyKind>> = [];
  for (const { source, target, data } of Graph.values(Graph.edges(graph))) {
    links.push([source, target]);
    linkKinds.push(Array.from(new Set(Arr.map(data, (item) => item.kind))));
    const root = groupIndex.get(source);
    if (root !== undefined) groups.get(root)?.links.push({ source, target });
  }

  const circles = Array.from(groups.values(), ({ nodes, links }) =>
    positionGroup(nodes, links),
  );
  circles.sort((a, b) => b.r - a.r);
  packSiblings(circles);
  const connected: Array<LayoutNode> = [];
  for (const { nodes, x, y, originX, originY } of circles) {
    for (const node of nodes) {
      const impact = bridges.get(node.id);
      const equal = clusters.equal.depthMembership.get(node.id);
      const weighted = clusters.weighted.depthMembership.get(node.id);
      const groups = equal && weighted ? { equal, weighted } : undefined;
      const projectEqual = projects.equal.depthMembership.get(node.id);
      const projectWeighted = projects.weighted.depthMembership.get(node.id);
      connected.push({
        ...(impact ? { bridge: impact } : {}),
        ...(groups ? { clusters: groups } : {}),
        ...(projectEqual && projectWeighted
          ? {
              projectClusters: {
                equal: projectEqual,
                weighted: projectWeighted,
              },
            }
          : {}),
        id: node.id,
        name: node.name,
        consumers: node.consumers,
        isolated: node.isolated,
        ...(node.core ? { core: true } : {}),
        ...(node.external ? { external: true } : {}),
        ...(node.repository ? { repository: true } : {}),
        x: (node.x ?? 0) - originX + x,
        y: (node.y ?? 0) - originY + y,
      });
    }
  }

  const origin = Option.getOrElse(
    Arr.findFirst(connected, (node) => node.core === true),
    () => ({ x: 0, y: 0 }),
  );
  const packed = Arr.map(connected, (node) => ({
    ...node,
    x: node.x - origin.x,
    y: node.y - origin.y,
  }));
  const result = {
    scope,
    summary,
    links,
    linkKinds,
    clusters: clusterLevels,
    projectClusters: projectLevels,
  };
  function layouts(nodes: ReadonlyArray<LayoutNode>) {
    return {
      nodes,
      bridgeRegions: bridgeRegions(projectLinks, nodes),
      consumerFamilies: consumerFamilies(graph, nodes),
    };
  }
  if (isolated.length === 0) return { ...result, ...layouts(packed) };
  const left = circles.length
    ? Math.min(...Arr.map(circles, (circle) => circle.x - circle.r))
    : 0;
  const right = circles.length
    ? Math.max(...Arr.map(circles, (circle) => circle.x + circle.r))
    : Math.ceil(Math.sqrt(isolated.length) * 1.7) * 10;
  const top = circles.length
    ? Math.max(...Arr.map(circles, (circle) => circle.y + circle.r)) + 22
    : 0;
  isolated.sort((a, b) => Str.localeCompare(a.name, b.name));
  const { positioned, area } = positionIsolates(
    isolated,
    left,
    top,
    right - left,
  );
  return {
    ...result,
    ...layouts([
      ...packed,
      ...Arr.map(positioned, (node) => ({
        ...node,
        x: node.x - origin.x,
        y: node.y - origin.y,
      })),
    ]),
    isolates: { ...area, x: area.x - origin.x, y: area.y - origin.y },
  };
}
