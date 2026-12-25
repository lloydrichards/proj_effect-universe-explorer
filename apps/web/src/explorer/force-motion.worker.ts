/// <reference lib="webworker" />

import { Array as Arr, Option } from "effect";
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
import { packSiblings } from "d3-hierarchy";
import { inLargestProjectComponent } from "./cluster-view";
import type { DependencyKind, LayoutNode } from "../catalog/protocol";
import { bridgeBandExtent, bridgeBandGuides, impactBand } from "./bridge-bands";
import { spaceProjectClusters } from "./project-cluster-spacing";
import {
  forceKey,
  springWeight,
  type ForceUpdate,
  type MotionFrame,
  type MotionMessage,
} from "./force-motion";

type MotionNode = SimulationNodeDatum & {
  id: number;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  data: LayoutNode;
};
type MotionLink = SimulationLinkDatum<MotionNode> & {
  source: MotionNode;
  target: MotionNode;
  kinds: ReadonlyArray<DependencyKind>;
};

type BandPin = {
  node: MotionNode;
  from: number;
  to: number;
  clearance: number;
};

function separateRow(row: ReadonlyArray<BandPin>) {
  if (row.length < 2) return;
  let right = -Infinity;
  let shift = 0;
  for (const { node, clearance } of row) {
    const nextX = Math.max(node.x, right + clearance);
    shift += nextX - node.x;
    node.x = nextX;
    right = nextX + clearance;
  }
  for (const { node } of row) node.x -= shift / row.length;
}

function centroid(nodes: ReadonlyArray<MotionNode>, fromHome: boolean) {
  let x = 0;
  let y = 0;
  for (const node of nodes) {
    x += fromHome ? node.homeX : node.x;
    y += fromHome ? node.homeY : node.y;
  }
  return { x: x / nodes.length, y: y / nodes.length };
}

function macroAnchors(
  groups: Map<number, Array<MotionNode>>,
  spacing: number | undefined,
  fromHome: boolean,
  pack: boolean,
) {
  const packed = Array.from(groups.values(), (members) => {
    const { x, y } = centroid(members, fromHome);
    return {
      members,
      x,
      y,
      originX: x,
      originY: y,
      r: 13 + 11 * Math.sqrt(members.length),
    };
  });
  if (pack) {
    packed.sort((a, b) => b.r - a.r);
    packSiblings(packed);
  } else if (spacing !== undefined) {
    forceSimulation(packed)
      .stop()
      .force(
        "clearance",
        forceCollide<(typeof packed)[number]>()
          .radius((group) => group.r + spacing / 2)
          .iterations(2),
      )
      .force(
        "x",
        forceX<(typeof packed)[number]>((group) => group.originX).strength(
          0.065,
        ),
      )
      .force(
        "y",
        forceY<(typeof packed)[number]>((group) => group.originY).strength(
          0.065,
        ),
      )
      .tick(44);
  }
  const targets = new Map<number, { x: number; y: number }>();
  for (const group of packed) {
    for (const node of group.members) targets.set(node.id, group);
  }
  return targets;
}

function clusterTargets(
  nodes: ReadonlyArray<MotionNode>,
  options: ForceUpdate,
) {
  const groups = new Map<number, Array<MotionNode>>();
  if (options.lens === "clusters") {
    for (const node of nodes) {
      if (node.fx !== undefined) continue;
      const membership = options.projectOnly
        ? node.data.projectClusters
        : node.data.clusters;
      const group = membership?.[options.weighting][options.depth];
      if (group === undefined || group < 0) continue;
      const members = groups.get(group);
      if (members) members.push(node);
      else groups.set(group, [node]);
    }
  }
  return groups;
}

function extent(nodes: ReadonlyArray<{ x: number; y: number }>) {
  let left = Infinity;
  let right = -Infinity;
  let top = Infinity;
  let bottom = -Infinity;
  for (const { x, y } of nodes) {
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  return { left, right, top, bottom };
}

function runMotion(graph: Extract<MotionMessage, { kind: "init" }>["graph"]) {
  const nodes: Array<MotionNode> = Arr.map(graph.nodes, (data) => ({
    data,
    id: data.id,
    x: data.x,
    y: data.y,
    homeX: data.x,
    homeY: data.y,
  }));
  const index = new Map(Arr.map(nodes, (node) => [node.id, node]));
  const focused = Arr.filter(nodes, (node) =>
    inLargestProjectComponent(node.data),
  );
  const overview = extent(graph.nodes);
  const links: Array<MotionLink> = [];
  for (const [offset, [from, to]] of graph.links.entries()) {
    const source = index.get(from);
    const target = index.get(to);
    if (!source || !target) continue;
    links.push({ source, target, kinds: graph.linkKinds[offset] ?? [] });
  }
  const hub = Option.getOrUndefined(
    Arr.findFirst(nodes, (node) => node.data.core === true),
  );
  const bridges = Arr.filter(nodes, (node) => node.data.bridge !== undefined);
  const bandExtent = bridgeBandExtent(graph.nodes);
  const springs = forceLink<MotionNode, MotionLink>().distance(33);
  const charge = forceManyBody<MotionNode>().distanceMax(420).theta(1.1);
  const collision = forceCollide<MotionNode>();
  const horizontal = forceX<MotionNode>();
  const vertical = forceY<MotionNode>();
  const simulation = forceSimulation(nodes)
    .stop()
    .alphaDecay(0.073)
    .velocityDecay(0.52)
    .force("links", springs)
    .force("charge", charge)
    .force("collision", collision)
    .force("x", horizontal)
    .force("y", vertical);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let revision = 0;
  let projectSeed: { key: string; positions: Float64Array } | undefined;

  function copyPositions(positions: Float32Array | Float64Array) {
    for (const [i, node] of nodes.entries()) {
      positions[2 * i] = node.x;
      positions[2 * i + 1] = node.y;
    }
  }

  function emit(done: boolean) {
    const positions = new Float32Array(nodes.length * 2);
    copyPositions(positions);
    const frame: MotionFrame = { revision, positions, done };
    self.postMessage(frame, [positions.buffer]);
  }

  function applyPins(options: ForceUpdate, splitting: boolean) {
    const inSplit = new Set(options.pieces?.flat());
    for (const node of nodes) {
      if (
        node.data.isolated ||
        (options.projectOnly && !node.data.projectClusters) ||
        (splitting && !inSplit.has(node.id))
      ) {
        node.fx = node.x;
        node.fy = node.y;
      } else {
        delete node.fx;
        delete node.fy;
      }
    }
    if (hub && options.pinCore) {
      hub.fx = 0;
      hub.fy = 0;
    }
  }

  function finishProjectLayout(
    groups: Map<number, Array<MotionNode>>,
    options: ForceUpdate,
  ) {
    spaceProjectClusters(groups.values(), options.groupSpacing);
    if (!options.largestComponent || focused.length === 0) return;

    // Move the component into the overview's world extent so the camera can stay put.
    const { left, right, top, bottom } = extent(focused);
    let centerX = (overview.left + overview.right) / 2;
    let centerY = (overview.top + overview.bottom) / 2;
    if (hub && options.pinCore) {
      centerX = hub.homeX;
      centerY = hub.homeY;
    }
    const width =
      2 * Math.max(overview.right - centerX, centerX - overview.left);
    const height =
      2 * Math.max(overview.bottom - centerY, centerY - overview.top);
    const scale =
      0.98 *
      Math.min(
        width / Math.max(24, right - left),
        height / Math.max(24, bottom - top),
      );
    const x = (left + right) / 2;
    const y = (top + bottom) / 2;
    for (const node of focused) {
      node.x = centerX + (node.x - x) * scale;
      node.y = centerY + (node.y - y) * scale;
    }
  }

  function update({
    options,
    revision: nextRevision,
    start,
    reduced,
  }: Extract<MotionMessage, { kind: "update" }>) {
    clearTimeout(timer);
    revision = nextRevision;
    const projectKey = options.projectOnly
      ? forceKey({ ...options, groupSpacing: 0 })
      : undefined;
    const cached =
      projectSeed?.key === projectKey ? projectSeed?.positions : undefined;
    const seed = cached ?? start;
    for (const [i, node] of nodes.entries()) {
      node.x = seed[2 * i] ?? node.homeX;
      node.y = seed[2 * i + 1] ?? node.homeY;
      node.vx = 0;
      node.vy = 0;
    }
    const selected =
      options.selected === undefined ? undefined : index.get(options.selected);
    const splitting =
      options.lens === "bridges" &&
      selected !== undefined &&
      (options.pieces?.length ?? 0) > 1;
    let randomSeed = 1;
    simulation.randomSource(() => {
      randomSeed = (Math.imul(1664525, randomSeed) + 1013904223) >>> 0;
      return randomSeed / 0x100000000;
    });
    applyPins(options, splitting);
    const activeNodes = options.largestComponent ? focused : nodes;
    const groups = clusterTargets(activeNodes, options);
    if (cached) {
      finishProjectLayout(groups, options);
      emit(true);
      return;
    }
    springs.links([]);
    simulation.nodes(activeNodes);
    const spread = options.bridgeLayout === "spread";
    const bands = options.bridgeLayout === "bands";
    const guides = bands
      ? bridgeBandGuides(bandExtent, options.groupSpacing)
      : [];
    const bandRows = Arr.map(guides, (): Array<BandPin> => []);
    for (const node of bridges) {
      const score = node.data.bridge?.detached ?? 1;
      const band = impactBand(score);
      const guide = guides[band];
      if (guide)
        bandRows[band]?.push({
          node,
          from: node.y,
          to: guide.y,
          clearance:
            (17 + options.groupSpacing * 0.1 + Math.log2(score) * 3.1) *
            (options.compactBands ? 0.73 : 1),
        });
    }
    for (const row of bandRows) row.sort((a, b) => a.node.homeX - b.node.homeX);
    const bandPins = bandRows.flat();
    collision.radius((node) => {
      const score = node.data.bridge?.detached;
      if (score && spread)
        return 18 + options.groupSpacing * 0.8 + Math.log2(score) * 5;
      return node === hub ? 10 : 7;
    });
    if (splitting) {
      for (const [i, piece] of (options.pieces ?? []).entries()) {
        groups.set(
          i,
          Arr.flatMap(piece, (id) => {
            const node = index.get(id);
            return node ? [node] : [];
          }),
        );
      }
    }
    const targets = macroAnchors(
      groups,
      options.projectOnly ? undefined : options.groupSpacing,
      !splitting,
      options.largestComponent,
    );
    function positionPull(node: MotionNode) {
      if (targets.has(node.id)) return 0.19;
      if (spread || bands) return node.data.bridge ? 0.035 : 0.19;
      return 0.043;
    }
    horizontal
      .x((node) => targets.get(node.id)?.x ?? node.homeX)
      .strength(positionPull);
    vertical
      .y((node) => targets.get(node.id)?.y ?? node.homeY)
      .strength(positionPull);

    const degree = new Map<number, number>();
    const strengths = new Map<MotionLink, number>();
    const activeLinks = Arr.filter(links, (link) => {
      const { source, target, kinds } = link;
      if (
        options.largestComponent &&
        (!inLargestProjectComponent(source.data) ||
          !inLargestProjectComponent(target.data))
      )
        return false;
      const coreLink = source.data.core || target.data.core;
      if (splitting && (source === selected || target === selected))
        return false;
      let scale = coreLink ? options.corePull / 100 : 1;
      const sourceGroup = targets.get(source.id);
      const targetGroup = targets.get(target.id);
      if (
        options.lens === "clusters" &&
        sourceGroup &&
        targetGroup &&
        sourceGroup !== targetGroup
      )
        scale *= options.largestComponent ? 0.12 : 0.38;
      if (bands && (source.data.bridge || target.data.bridge)) scale *= 0.58;
      const strength =
        ((scale * options.linkPull) / 100) *
        springWeight(kinds, options.bridgeSprings, options.weighting);
      if (strength === 0) return false;
      strengths.set(link, strength);
      degree.set(source.id, (degree.get(source.id) ?? 0) + 1);
      degree.set(target.id, (degree.get(target.id) ?? 0) + 1);
      return true;
    });
    springs.links(activeLinks).strength((link) => {
      const base =
        1 /
        Math.min(
          degree.get(link.source.id) ?? 1,
          degree.get(link.target.id) ?? 1,
        );
      return base * (strengths.get(link) ?? 0);
    });
    charge.strength((node) => {
      if (
        node.data.isolated ||
        (options.projectOnly && !node.data.projectClusters)
      )
        return 0;
      if (spread && node.data.bridge)
        return -options.repulsion * (1 + options.groupSpacing / 25);
      return -options.repulsion;
    });
    simulation.alpha(options.lens === "dependencies" ? 0.4 : 0.62);
    let ticks = 0;
    let lastFrame = -Infinity;
    const maxTicks = 46;
    function step() {
      const deadline = performance.now() + 12;
      do {
        if (bandPins.length) {
          const progress = Math.min(1, (ticks + 1) / 21);
          const ease = 1 - (1 - progress) ** 3;
          for (const { node, from, to } of bandPins)
            node.fy = from + (to - from) * ease;
        }
        simulation.tick();
        for (const row of bandRows) separateRow(row);
        ticks++;
      } while (ticks < maxTicks && performance.now() < deadline);
      const now = performance.now();
      const done = ticks >= maxTicks;
      if (done && projectKey !== undefined) {
        const positions = new Float64Array(nodes.length * 2);
        copyPositions(positions);
        projectSeed = { key: projectKey, positions };
        finishProjectLayout(groups, options);
      }
      if (done || (splitting && !reduced && now - lastFrame >= 46)) {
        lastFrame = now;
        emit(done);
      }
      // Leave a task boundary so newer edits can supersede this run.
      if (!done) timer = self.setTimeout(step, 0);
    }
    step();
  }

  return { update, stop: () => clearTimeout(timer) };
}

let motion: ReturnType<typeof runMotion> | undefined;
self.addEventListener("message", ({ data }: MessageEvent<MotionMessage>) => {
  if (data.kind === "init") {
    motion?.stop();
    motion = runMotion(data.graph);
  } else if (data.kind === "update") {
    motion?.update(data);
  } else {
    motion?.stop();
  }
});
