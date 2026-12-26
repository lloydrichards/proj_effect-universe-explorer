import { Array as Arr, String as Str } from "effect";
import type { ZoomTransform } from "d3-zoom";
import type {
  CatalogLayout,
  LayoutNode,
  TopologyLayout,
} from "../catalog/protocol";
import type { bridgeBandGuides } from "./bridge-bands";
import { clusterId, clusterPalette, type ClusterView } from "./cluster-view";
import { bridgeRadius, overviewRadius } from "./overview-size";
import { lensScore, type Lens } from "./lenses";

export type MapLink = { source: LayoutNode; target: LayoutNode };
export type OverlapLink = MapLink & { similarity: number };
export const consumerArrowLimit = 24;

export function mapColors(canvas: HTMLCanvasElement) {
  const style = getComputedStyle(canvas);
  return {
    node: style.getPropertyValue("--map-node"),
    clusters: Arr.map(clusterPalette, (color) => style.getPropertyValue(color)),
    bridge: style.getPropertyValue("--map-bridge"),
    consumer: style.getPropertyValue("--map-consumer"),
    isolate: style.getPropertyValue("--map-isolate"),
    area: style.getPropertyValue("--map-area"),
    edge: style.getPropertyValue("--map-edge"),
    dimNode: style.getPropertyValue("--map-dim-node"),
    dimEdge: style.getPropertyValue("--map-dim-edge"),
    selected: style.getPropertyValue("--accent"),
    outgoing: style.getPropertyValue("--outgoing"),
    incoming: style.getPropertyValue("--incoming"),
    text: style.getPropertyValue("--text"),
    surface: style.getPropertyValue("--surface"),
  };
}
type Colors = ReturnType<typeof mapColors>;

function markerRadius(
  node: LayoutNode,
  width: number,
  lens: Lens,
  emphasis: number,
  membership?: ReadonlyMap<number, number>,
) {
  if (membership && !node.core && !membership.has(node.id)) return 1.25;
  const usual = node.core
    ? 9
    : overviewRadius(lensScore(node, lens), width, node.isolated);
  if (emphasis === 0) return usual;
  const radius = bridgeRadius(node.bridge?.detached ?? 0, width, node.isolated);
  return usual + (radius - usual) * emphasis;
}

export function pickNode(
  nodes: ReadonlyArray<LayoutNode>,
  x: number,
  y: number,
  camera: ZoomTransform,
  touch: boolean,
  lens: Lens,
  width: number,
  emphasis: number,
  membership?: ReadonlyMap<number, number>,
) {
  let closest: LayoutNode | undefined;
  let best = Infinity;
  for (const node of nodes) {
    const dx = camera.applyX(node.x) - x;
    const dy = camera.applyY(node.y) - y;
    const distance = dx * dx + dy * dy;
    const hit = Math.max(
      markerRadius(node, width, lens, emphasis, membership) + 3,
      touch ? 14 : 6,
    );
    if (distance <= hit * hit && distance < best) {
      best = distance;
      closest = node;
    }
  }
  return closest;
}

export function focusConnection(link: MapLink, selected: number, lens: Lens) {
  if (link.target.id === selected) return "incoming";
  if (link.source.id === selected && lens !== "consumers") return "outgoing";
  return undefined;
}

function arrow(
  ctx: CanvasRenderingContext2D,
  { source, target }: MapLink,
  zoom: ZoomTransform,
  color: string,
  radius: (node: LayoutNode) => number,
) {
  const [x, y] = zoom.apply([source.x, source.y]);
  const [targetX, targetY] = zoom.apply([target.x, target.y]);
  const distance = Math.hypot(targetX - x, targetY - y);
  const startRadius = radius(source) + 1;
  const endRadius = radius(target) + 1;
  if (distance <= startRadius + endRadius) return;

  const ux = (targetX - x) / distance;
  const uy = (targetY - y) / distance;
  const endX = targetX - ux * endRadius;
  const endY = targetY - uy * endRadius;
  const point = Math.min(6, (distance - startRadius - endRadius) / 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x + ux * startRadius, y + uy * startRadius);
  ctx.lineTo(endX, endY);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(endX, endY);
  ctx.lineTo(endX - point * (ux + uy / 2), endY - point * (uy - ux / 2));
  ctx.lineTo(endX - point * (ux - uy / 2), endY - point * (uy + ux / 2));
  ctx.fill();
}

type LabelBox = { left: number; top: number; width: number };

function label(
  ctx: CanvasRenderingContext2D,
  node: LayoutNode,
  zoom: ZoomTransform,
  width: number,
  height: number,
  colors: Colors,
  radius: number,
  showImpact = false,
  occupied?: Array<LabelBox>,
  caption?: string,
) {
  const [x, y] = zoom.apply([node.x, node.y]);
  if (x < 0 || x > width || y < 0 || y > height) return;
  ctx.font = "600 12px system-ui";
  ctx.textBaseline = "middle";
  const name =
    showImpact && node.bridge
      ? `${node.name} · ${node.bridge.detached} separated`
      : node.name;
  const limit = Math.min(width - 20, width < 480 ? 146 : 222);
  let text = caption ?? name;
  if (occupied && ctx.measureText(text).width > limit) {
    const full = text;
    let length = full.length;
    do {
      length--;
      text = Str.slice(full, 0, length) + "…";
    } while (length > 1 && ctx.measureText(text).width > limit);
  }
  const size = Math.min(
    occupied ? limit : width - 20,
    ctx.measureText(text).width,
  );
  const pad = radius + 8;
  const position = (left: number, top: number) => ({
    left: Math.max(8, Math.min(left, width - size - 10)),
    top: Math.max(12, Math.min(top, height - 12)),
    width: size,
  });
  let box = position(x + pad, y < 18 ? y + 16 : y - 11);
  if (occupied) {
    const candidates = [
      box,
      position(x - pad - size, y - 11),
      position(x - size / 2, y + pad),
      position(x - size / 2, y - pad),
    ];
    const free = Arr.findFirst(candidates, (candidate) =>
      Arr.every(
        occupied,
        (other) =>
          Math.abs(candidate.top - other.top) >= 20 ||
          candidate.left + size + 8 <= other.left ||
          other.left + other.width + 8 <= candidate.left,
      ),
    );
    if (free._tag === "None") return;
    box = free.value;
    occupied.push(box);
  }
  ctx.fillStyle = colors.surface;
  ctx.fillRect(box.left - 4, box.top - 9, size + 8, 18);
  ctx.fillStyle = colors.text;
  ctx.fillText(text, box.left, box.top, size);
}

type Frame = {
  isolates: CatalogLayout["isolates"];
  topology: TopologyLayout | undefined;
  membership: ReadonlyMap<number, number> | undefined;
  guidesReady: boolean;
  detached: ReadonlySet<number> | undefined;
  overlaps: ReadonlyArray<OverlapLink> | undefined;
  lens: Lens;
  baseLens: Lens;
  bridgeEmphasis: number;
  bandGuides: ReturnType<typeof bridgeBandGuides> | undefined;
  drawNodes: ReadonlyArray<LayoutNode>;
  core: LayoutNode | undefined;
  splitPieces?: ReadonlyArray<ReadonlyArray<number>> | undefined;
  clusters: ClusterView;
  clusterLabels: ReadonlyArray<LayoutNode>;
  clusterColorOrder: ReadonlyMap<number, number> | undefined;
  links: ReadonlyArray<MapLink>;
  focusLinks: ReadonlyArray<MapLink> | undefined;
  colors: Colors;
  zoom: ZoomTransform;
  selected: LayoutNode | undefined;
  hovered: LayoutNode | undefined;
  width: number;
  height: number;
};

function groupColor(
  id: number,
  colors: Colors,
  order?: ReadonlyMap<number, number>,
) {
  const rank = order?.get(id);
  return colors.clusters[
    rank === undefined ? id : rank % colors.clusters.length
  ];
}

function drawClusterLinks(
  ctx: CanvasRenderingContext2D,
  links: ReadonlyArray<MapLink>,
  view: ClusterView,
  group: number | undefined,
  zoom: ZoomTransform,
  colors: Colors,
  colorOrder: ReadonlyMap<number, number> | undefined,
) {
  function stroke(boundary: boolean, highlight?: number) {
    ctx.setLineDash(boundary ? [4, 3] : []);
    ctx.beginPath();
    for (const { source, target } of links) {
      const from = clusterId(source, view);
      const to = clusterId(target, view);
      const crosses = from !== undefined && to !== undefined && from !== to;
      if (crosses !== boundary) continue;
      if (highlight !== undefined && from !== highlight && to !== highlight)
        continue;
      ctx.moveTo(zoom.applyX(source.x), zoom.applyY(source.y));
      ctx.lineTo(zoom.applyX(target.x), zoom.applyY(target.y));
    }
    ctx.stroke();
  }

  ctx.save();
  const context = group === undefined ? 1 : 0.42;
  ctx.strokeStyle = colors.edge;
  ctx.globalAlpha = 0.7 * context;
  stroke(false);
  ctx.strokeStyle = colors.text;
  ctx.globalAlpha = 0.56 * context;
  stroke(true);
  if (group !== undefined) {
    ctx.strokeStyle = groupColor(group, colors, colorOrder) ?? colors.selected;
    ctx.globalAlpha = 0.55;
    stroke(false, group);
    ctx.globalAlpha = 0.9;
    stroke(true, group);
  }
  ctx.restore();
}

function clusterFill(
  node: LayoutNode,
  view: ClusterView,
  group: number | undefined,
  colors: Colors,
  neighboring: boolean,
  colorOrder: ReadonlyMap<number, number> | undefined,
) {
  const id = clusterId(node, view);
  const color =
    id === undefined ? undefined : groupColor(id, colors, colorOrder);
  if (group === undefined) return color ?? colors.isolate;
  if (id === group) return color ?? colors.selected;
  return neighboring ? (color ?? colors.node) : colors.dimNode;
}

export function paintMap(ctx: CanvasRenderingContext2D, frame: Frame) {
  const {
    isolates,
    topology,
    membership,
    guidesReady,
    detached,
    overlaps,
    lens,
    baseLens,
    bridgeEmphasis,
    bandGuides,
    drawNodes,
    core,
    splitPieces,
    clusters,
    clusterLabels,
    clusterColorOrder,
    links,
    focusLinks,
    colors,
    zoom,
    selected,
    hovered,
    width,
    height,
  } = frame;
  const radiusFor = (node: LayoutNode) =>
    markerRadius(node, width, baseLens, bridgeEmphasis, membership);
  ctx.clearRect(0, 0, width, height);
  if (guidesReady && topology) {
    for (const group of topology.groups) {
      ctx.beginPath();
      ctx.arc(
        zoom.applyX(group.x),
        zoom.applyY(group.y),
        group.r * zoom.k,
        0,
        Math.PI * 2,
      );
      ctx.fillStyle =
        colors.clusters[group.group % colors.clusters.length] ?? colors.node;
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.08;
      ctx.fill();
      ctx.globalAlpha = 0.27;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  let areas: TopologyLayout["areas"] = [];
  if (topology && guidesReady) areas = topology.areas;
  else if (!topology && isolates)
    areas = [{ ...isolates, label: "No links in this scope" }];
  for (const { x, y, width, height, label } of areas) {
    ctx.fillStyle = colors.area;
    ctx.fillRect(
      zoom.applyX(x),
      zoom.applyY(y),
      width * zoom.k,
      height * zoom.k,
    );
    if (width * zoom.k > 104) {
      ctx.fillStyle = colors.text;
      ctx.font = "11px system-ui";
      ctx.textBaseline = "top";
      ctx.fillText(
        label,
        zoom.applyX(x) + 4,
        zoom.applyY(y) - 14,
        width * zoom.k - 8,
      );
    }
  }

  const splitColors = new Map<number, string>();
  if (splitPieces) {
    for (const [i, piece] of splitPieces.entries()) {
      const color =
        colors.clusters[i % colors.clusters.length] ?? colors.bridge;
      for (const id of piece) splitColors.set(id, color);
    }
  }
  ctx.strokeStyle =
    selected || baseLens !== "dependencies" ? colors.dimEdge : colors.edge;
  ctx.lineWidth = 1;
  ctx.globalAlpha = bandGuides ? 0.07 : 1 - 0.8 * bridgeEmphasis;
  if (topology && !overlaps) {
    ctx.strokeStyle = colors.edge;
    ctx.globalAlpha = detached ? 0.13 : 0.5;
  }
  ctx.beginPath();
  if (!overlaps && lens !== "clusters") {
    for (const { source, target } of links) {
      if (
        splitPieces &&
        (source.id === selected?.id || target.id === selected?.id)
      )
        continue;
      ctx.moveTo(zoom.applyX(source.x), zoom.applyY(source.y));
      ctx.lineTo(zoom.applyX(target.x), zoom.applyY(target.y));
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  if (overlaps) {
    for (const { source, target, similarity } of overlaps) {
      const family = membership?.get(source.id) ?? 0;
      const active = selected?.id === source.id || selected?.id === target.id;
      ctx.strokeStyle =
        colors.clusters[family % colors.clusters.length] ?? colors.consumer;
      ctx.globalAlpha = active ? 0.95 : 0.18 + 0.52 * similarity;
      ctx.lineWidth = active ? 1.75 : 1;
      ctx.beginPath();
      ctx.moveTo(zoom.applyX(source.x), zoom.applyY(source.y));
      ctx.lineTo(zoom.applyX(target.x), zoom.applyY(target.y));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  if (detached) {
    ctx.strokeStyle = colors.outgoing;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    for (const { source, target } of links) {
      if (!detached.has(source.id) || !detached.has(target.id)) continue;
      ctx.moveTo(zoom.applyX(source.x), zoom.applyY(source.y));
      ctx.lineTo(zoom.applyX(target.x), zoom.applyY(target.y));
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  if (bandGuides) {
    ctx.save();
    ctx.font = "600 11px system-ui";
    ctx.textBaseline = "middle";
    ctx.strokeStyle = colors.dimEdge;
    ctx.fillStyle = colors.text;
    for (const { label, y } of bandGuides) {
      const row = zoom.applyY(y);
      if (row < 10 || row > height - 10) continue;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.moveTo(52, row);
      ctx.lineTo(width - 10, row);
      ctx.stroke();
      ctx.globalAlpha = 0.85;
      ctx.fillText(label, 10, row);
    }
    ctx.restore();
  }

  const group =
    lens === "clusters"
      ? (clusters.group ??
        (selected ? clusterId(selected, clusters) : undefined))
      : undefined;
  if (lens === "clusters")
    drawClusterLinks(
      ctx,
      links,
      clusters,
      group,
      zoom,
      colors,
      clusterColorOrder,
    );

  const neighbors = new Set<number>();
  if (selected && !splitPieces && !detached) {
    const candidates = focusLinks
      ? Arr.filter(focusLinks, (link) => link.target.id === selected.id)
      : links;
    const step = focusLinks
      ? Math.max(1, Math.ceil(candidates.length / consumerArrowLimit))
      : 1;
    for (const [index, link] of candidates.entries()) {
      const direction = focusConnection(link, selected.id, lens);
      if (!direction) continue;
      neighbors.add(direction === "incoming" ? link.source.id : link.target.id);
      if (index % step === 0)
        arrow(ctx, link, zoom, colors[direction], radiusFor);
    }
  }

  for (const node of drawNodes) {
    const radius = radiusFor(node);
    const x = zoom.applyX(node.x);
    const y = zoom.applyY(node.y);
    if (x < -radius || x > width + radius || y < -radius || y > height + radius)
      continue;
    const active = node.id === selected?.id;
    let fill = node.isolated || node.external ? colors.isolate : colors.node;
    const splitColor = splitColors.get(node.id);
    if (active || node.core) fill = colors.selected;
    else if (splitPieces) fill = splitColor ?? colors.dimNode;
    else if (baseLens === "clusters")
      fill =
        clusters.projectOnly && !node.projectClusters
          ? colors.dimNode
          : clusterFill(
              node,
              clusters,
              group,
              colors,
              neighbors.has(node.id),
              clusterColorOrder,
            );
    else if (overlaps) {
      const family = membership?.get(node.id);
      fill = colors.dimNode;
      if (family !== undefined)
        fill =
          colors.clusters[family % colors.clusters.length] ?? colors.consumer;
      if (neighbors.has(node.id)) fill = colors.incoming;
    } else if (selected && !neighbors.has(node.id)) fill = colors.dimNode;
    ctx.beginPath();
    ctx.arc(x, y, active ? radius + 2 : radius, 0, Math.PI * 2);
    if (
      !(active && splitPieces) &&
      (splitPieces || active || bridgeEmphasis < 1)
    ) {
      ctx.globalAlpha = splitPieces || active ? 1 : 1 - bridgeEmphasis;
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (!splitPieces && !active && bridgeEmphasis > 0) {
      const separates = detached?.has(node.id);
      let opacity = 0.62;
      if (node.bridge) opacity = detached ? 0.5 : 1;
      if (separates || node.core) opacity = 1;
      ctx.globalAlpha = bridgeEmphasis * opacity;
      ctx.fillStyle = colors.dimNode;
      if (node.core) ctx.fillStyle = colors.selected;
      if (node.bridge) ctx.fillStyle = colors.bridge;
      if (separates) ctx.fillStyle = colors.outgoing;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (active) {
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = colors.text;
      ctx.stroke();
    }
  }
  const clusterBoxes = lens === "clusters" ? new Array<LabelBox>() : undefined;
  if (core && core.id !== selected?.id && !clusterBoxes) {
    ctx.globalAlpha = 1 - 0.65 * bridgeEmphasis;
    label(ctx, core, zoom, width, height, colors, radiusFor(core));
    ctx.globalAlpha = 1;
  }
  if (selected)
    label(
      ctx,
      selected,
      zoom,
      width,
      height,
      colors,
      radiusFor(selected),
      lens === "bridges",
      clusterBoxes,
    );
  if (hovered && hovered.id !== selected?.id)
    label(
      ctx,
      hovered,
      zoom,
      width,
      height,
      colors,
      radiusFor(hovered),
      lens === "bridges",
      clusterBoxes,
    );
  if (clusterBoxes) {
    const compact = width < 480;
    const limit = compact ? 4 : 9;
    const shortName = (node: LayoutNode) =>
      Str.split(node.name, "/").at(-1) ?? node.name;
    const names = compact ? Arr.groupBy(clusterLabels, shortName) : undefined;
    for (const node of clusterLabels) {
      if (clusterBoxes.length >= limit) break;
      if (node === selected || node === hovered) continue;
      const short = shortName(node);
      label(
        ctx,
        node,
        zoom,
        width,
        height,
        colors,
        radiusFor(node),
        false,
        clusterBoxes,
        names?.[short]?.length === 1 ? short : undefined,
      );
    }
  }
}
