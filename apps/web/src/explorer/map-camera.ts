import { select } from "d3-selection";
import { zoom, zoomIdentity, type ZoomTransform } from "d3-zoom";
import { Array as Arr, Option } from "effect";
import type { CatalogLayout, LayoutNode } from "../catalog/protocol";
import {
  focusConnection,
  mapColors,
  paintMap,
  pickNode,
  type MapLink,
  type OverlapLink,
} from "./map-paint";
import {
  clusterGroups,
  inLargestProjectComponent,
  type ClusterView,
} from "./cluster-view";
import { bridgeBandExtent, bridgeBandGuides } from "./bridge-bands";
import {
  defaultForces,
  forceUpdate,
  forceKey,
  type ForceSettings,
  type MotionMessage,
  type MotionFrame,
} from "./force-motion";
import { lensScore, type Lens } from "./lenses";
import { compactOverviewWidth } from "./overview-size";

const minZoom = 0.025;
const maxZoom = 14;

function selectableNodes(
  nodes: ReadonlyArray<LayoutNode>,
  links: ReadonlyArray<MapLink>,
  lens: Lens,
  id: number | undefined,
  topology: boolean,
) {
  if (topology || lens === "dependencies" || lens === "clusters") return nodes;
  const visible = new Set<number>();
  if (id !== undefined) {
    visible.add(id);
    for (const link of links) {
      const direction = focusConnection(link, id, lens);
      if (direction)
        visible.add(direction === "incoming" ? link.source.id : link.target.id);
    }
  }
  return Arr.filter(
    nodes,
    (node) => visible.has(node.id) || lensScore(node, lens) > 0,
  );
}

export type ViewportMemory = {
  readonly camera: ZoomTransform;
  readonly width: number;
  readonly height: number;
  readonly positions: Float32Array;
  readonly settledViews: ReadonlyMap<string, Float32Array>;
};

function readPositions(nodes: ReadonlyArray<LayoutNode>) {
  const positions = new Float32Array(nodes.length * 2);
  for (const [i, node] of nodes.entries()) {
    positions[2 * i] = node.x;
    positions[2 * i + 1] = node.y;
  }
  return positions;
}

export function attachMap(
  canvas: HTMLCanvasElement,
  layout: CatalogLayout,
  forces: ForceSettings,
  memory?: ViewportMemory,
) {
  const context = canvas.getContext("2d");
  if (!context) return undefined;
  const ctx = context;

  const live = Arr.map(layout.nodes, (node, index) => {
    return {
      ...node,
      x: memory?.positions[index * 2] ?? node.x,
      y: memory?.positions[index * 2 + 1] ?? node.y,
    };
  });
  const bridgeOrder = [...live].sort(
    (a, b) => lensScore(a, "bridges") - lensScore(b, "bridges"),
  );
  const focusedNodes = Arr.filter(live, inLargestProjectComponent);
  const nodesByName = new Map(Arr.map(live, (node) => [node.name, node]));
  const bandExtent = bridgeBandExtent(layout.nodes);
  const view = { ...layout, nodes: live };
  const nodes = new Map(Arr.map(live, (node) => [node.id, node] as const));
  const core = Option.getOrUndefined(
    Arr.findFirst(live, (node) => node.core === true),
  );
  const motion = new Worker(
    new URL("./force-motion.worker.ts", import.meta.url),
    { type: "module" },
  );
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let revision = 0;
  let latest = "";
  const settledViews = new Map(memory?.settledViews);
  let interpolation:
    | {
        from: Float32Array;
        to: Float32Array;
        startedAt: number;
        duration: number;
        done: boolean;
      }
    | undefined;
  let pieces: ReadonlyArray<ReadonlyArray<number>> | undefined;
  let shown = forces.showCoreLinks;
  let currentForces = forces;
  function send(message: MotionMessage) {
    motion.postMessage(message);
  }
  send({
    kind: "init",
    graph: {
      nodes: layout.nodes,
      links: layout.links,
      linkKinds: layout.linkKinds,
    },
  });
  const defaultKey = forceKey(
    forceUpdate(defaultForces, "dependencies", {
      detail: 0,
      weighting: "equal",
    }),
  );
  const defaultPositions = readPositions(layout.nodes);
  let saveResult = false;
  const links: Array<MapLink> = Arr.flatMap(layout.links, ([from, to]) => {
    const source = nodes.get(from);
    const target = nodes.get(to);
    return source && target ? [{ source, target }] : [];
  });
  const visibleLinks = core
    ? Arr.filter(links, ({ source, target }) => !source.core && !target.core)
    : links;
  const focusedLinks = Arr.filter(
    visibleLinks,
    ({ source, target }) =>
      inLargestProjectComponent(source) && inLargestProjectComponent(target),
  );
  const overlapLinks = Arr.flatMap(
    layout.consumerFamilies.links,
    (link): Array<OverlapLink> => {
      const source = nodes.get(link.source);
      const target = nodes.get(link.target);
      return source && target ? [{ ...link, source, target }] : [];
    },
  );
  function prepareTopology(data: CatalogLayout["bridgeRegions"]) {
    const membership = new Map<number, number>();
    for (const group of data.groups)
      for (const id of group.members) membership.set(id, group.group);
    return {
      data,
      membership,
      positions: Float32Array.from(
        Arr.flatMap(data.points, ({ x, y }) => [x, y]),
      ),
    };
  }
  const regions = prepareTopology(layout.bridgeRegions);
  const families = prepareTopology(layout.consumerFamilies);
  let topology: ReturnType<typeof prepareTopology> | undefined;
  let detached: ReadonlySet<number> | undefined;
  const selection = select(canvas);
  const appearance = [
    matchMedia("(prefers-color-scheme: dark)"),
    matchMedia("(forced-colors: active)"),
  ];
  let colors = mapColors(canvas);
  let width = 0;
  let height = 0;
  let scale = 1;
  let camera: ZoomTransform = zoomIdentity;
  let lens: Lens = "dependencies";
  let baseLens: Lens = "dependencies";
  let bridgeEmphasis = 0;
  let emphasisMotion: { from: number; to: number; start: number } | undefined;
  let clusters: ClusterView = { detail: 3, weighting: "equal" };
  let selectable: ReadonlyArray<LayoutNode> = live;
  let selected: number | undefined;
  let clusterLabels: ReadonlyArray<LayoutNode> = [];
  let clusterColorOrder: ReadonlyMap<number, number> | undefined;

  let hovered: number | undefined;
  let frame = 0;

  function focused() {
    return lens === "clusters" && clusters.area === "largest";
  }

  function drawNodes() {
    if (focused()) return focusedNodes;
    return bridgeEmphasis > 0 ? bridgeOrder : live;
  }

  function activeLinks() {
    if (focused()) return focusedLinks;
    const canShowCore =
      (lens !== "bridges" || topology) &&
      !(lens === "clusters" && clusters.projectOnly);
    return shown && canShowCore ? links : visibleLinks;
  }

  function selectedNode() {
    const node = selected === undefined ? undefined : nodes.get(selected);
    return node && (!focused() || inLargestProjectComponent(node))
      ? node
      : undefined;
  }

  function queuePaint() {
    if (frame !== 0) return;
    frame = requestAnimationFrame((now) => {
      frame = 0;
      if (interpolation) {
        const { from, to, startedAt, duration, done } = interpolation;
        const progress = Math.min(1, Math.max(0, (now - startedAt) / duration));
        const fraction = 1 - (1 - progress) ** (done ? 3 : 1.5);
        place(to, from, fraction);
        if (progress === 1) {
          interpolation = undefined;
          if (done) canvas.dataset["motion"] = "settled";
        } else queuePaint();
      }
      if (emphasisMotion) {
        const { from, to, start } = emphasisMotion;
        const elapsed = Math.max(0, now - start);
        const progress = Math.min(1, elapsed / (to === 1 ? 240 : 180));
        bridgeEmphasis = from + (to - from) * (1 - (1 - progress) ** 3);
        if (progress === 1) emphasisMotion = undefined;
        else queuePaint();
      }
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      paintMap(ctx, {
        isolates: topology || focused() ? undefined : view.isolates,
        topology: topology?.data,
        membership: topology?.membership,
        guidesReady: !interpolation,
        overlaps: lens === "consumers" ? overlapLinks : undefined,
        detached,
        lens,
        baseLens,
        bridgeEmphasis,
        bandGuides:
          lens === "bridges" &&
          currentForces.bridgeLayout === "bands" &&
          !pieces
            ? bridgeBandGuides(bandExtent, currentForces.bridgeSpacing)
            : undefined,
        drawNodes: drawNodes(),
        clusterLabels,
        clusterColorOrder,
        clusters,
        links: activeLinks(),
        focusLinks: lens === "consumers" ? links : undefined,
        core: focused() ? undefined : core,
        splitPieces: pieces,
        colors,
        zoom: camera,
        width,
        height,
        selected: selectedNode(),
        hovered: hovered === undefined ? undefined : nodes.get(hovered),
      });
    });
  }

  function place(to: Float32Array, from = to, fraction = 1) {
    for (const [i, node] of live.entries()) {
      const x = from[2 * i] ?? node.x;
      const y = from[2 * i + 1] ?? node.y;
      node.x = x + ((to[2 * i] ?? x) - x) * fraction;
      node.y = y + ((to[2 * i + 1] ?? y) - y) * fraction;
    }
  }

  function easeTo(to: Float32Array, done: boolean, duration: number) {
    const from = readPositions(live);
    if (
      reduce.matches ||
      (done &&
        !from.some((value, i) => Math.abs(value - (to[i] ?? value)) > 0.01))
    ) {
      interpolation = undefined;
      place(to);
      if (done) canvas.dataset["motion"] = "settled";
    } else {
      canvas.dataset["motion"] = "running";
      interpolation = {
        from,
        to,
        startedAt: performance.now(),
        duration,
        done,
      };
    }
    queuePaint();
  }

  motion.onmessage = ({ data }: MessageEvent<MotionFrame>) => {
    if (data.revision !== revision || (reduce.matches && !data.done)) return;
    if (data.done && saveResult) {
      settledViews.set(latest, data.positions);
      if (settledViews.size > 12) {
        const oldest = settledViews.keys().next().value;
        if (oldest !== undefined) settledViews.delete(oldest);
      }
    }
    if (data.done) easeTo(data.positions, true, saveResult ? 460 : 115);
    else easeTo(data.positions, false, 70);
  };
  motion.onerror = () => {
    canvas.dataset["motion"] = "unavailable";
  };

  function retune() {
    const levels = clusters.projectOnly
      ? layout.projectClusters
      : layout.clusters;
    const depths = levels[clusters.weighting].depths;
    const groupCount = depths[clusters.detail]?.length;
    const equivalent = Arr.findFirstIndex(
      depths,
      (groups) => groups.length === groupCount,
    );
    const detail = Option.getOrElse(equivalent, () => clusters.detail);
    const options = forceUpdate(
      currentForces,
      lens,
      { ...clusters, detail },
      selected,
      pieces,
      canvas.clientWidth <= compactOverviewWidth,
    );
    let key = forceKey(options);
    if (topology === regions) key = "regions";
    if (topology === families) key = "families";
    if (key === latest) return;
    latest = key;
    revision++;
    interpolation = undefined;
    canvas.dataset["motion"] = "running";
    if (topology) {
      send({ kind: "cancel" });
      easeTo(topology.positions, true, 670);
      return;
    }
    saveResult = !options.pieces;
    const cached =
      key === defaultKey ? defaultPositions : settledViews.get(key);
    if (cached) {
      send({ kind: "cancel" });
      easeTo(cached, true, 560);
      return;
    }
    const start = options.pieces
      ? readPositions(live)
      : defaultPositions.slice();
    const message: MotionMessage = {
      kind: "update",
      revision,
      options,
      start,
      reduced: reduce.matches,
    };
    motion.postMessage(message, [start.buffer]);
  }

  function applyMotionPreference() {
    if (!reduce.matches) return;
    if (emphasisMotion) {
      bridgeEmphasis = emphasisMotion.to;
      emphasisMotion = undefined;
      queuePaint();
    }
    if (interpolation) {
      const { to, done } = interpolation;
      interpolation = undefined;
      if (done) easeTo(to, true, 0);
    }
  }

  reduce.addEventListener("change", applyMotionPreference);

  const behavior = zoom<HTMLCanvasElement, unknown>()
    .scaleExtent([minZoom, maxZoom])
    .clickDistance(5)
    .extent(() => [
      [0, 0],
      [width, height],
    ])
    .on("zoom", (event: { transform: ZoomTransform }) => {
      camera = event.transform;
      hovered = undefined;
      queuePaint();
    });
  // Repeated taps toggle selection. Pinch and the zoom controls handle scaling.
  selection.call(behavior).on("dblclick.zoom", null);

  function fit() {
    const candidates = drawNodes();
    if (candidates.length === 0 || width === 0 || height === 0) return;
    const xs = Arr.map(candidates, (node) => node.x);
    const ys = Arr.map(candidates, (node) => node.y);
    const settled = topology && !interpolation ? topology.data : undefined;
    const areas =
      settled?.areas ??
      (!topology && !focused() && layout.isolates ? [layout.isolates] : []);
    for (const area of areas) {
      xs.push(area.x, area.x + area.width);
      ys.push(area.y, area.y + area.height);
    }
    for (const group of settled?.groups ?? []) {
      xs.push(group.x - group.r, group.x + group.r);
      ys.push(group.y - group.r, group.y + group.r);
    }
    const left = Math.min(...xs);
    const right = Math.max(...xs);
    const top = Math.min(...ys);
    const bottom = Math.max(...ys);
    const centerX =
      core && currentForces.pinCore && !topology && !focused()
        ? core.x
        : (left + right) / 2;
    const centerY =
      core && currentForces.pinCore && !topology && !focused()
        ? core.y
        : (top + bottom) / 2;
    const spanX = 2 * Math.max(right - centerX, centerX - left);
    const spanY = 2 * Math.max(bottom - centerY, centerY - top);
    const zoom = Math.max(
      minZoom,
      Math.min(
        2,
        (width - 36) / Math.max(24, spanX),
        (height - 36) / Math.max(24, spanY),
      ),
    );
    behavior.transform(
      selection,
      zoomIdentity
        .translate(width / 2, height / 2)
        .scale(zoom)
        .translate(-centerX, -centerY),
    );
  }

  function resize() {
    const nextWidth = canvas.clientWidth;
    const nextHeight = canvas.clientHeight;
    if (nextWidth === 0 || nextHeight === 0) return;
    const nextScale = Math.min(window.devicePixelRatio || 1, 2);
    if (nextWidth === width && nextHeight === height && nextScale === scale)
      return;
    const previousWidth = width;
    const previousHeight = height;
    const point = camera.invert([width / 2, height / 2]);
    width = nextWidth;
    height = nextHeight;
    scale = nextScale;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    if (previousWidth === 0 || previousHeight === 0) {
      if (memory) {
        behavior.transform(selection, memory.camera);
        if (memory.width !== width || memory.height !== height) {
          const world = memory.camera.invert([
            memory.width / 2,
            memory.height / 2,
          ]);
          behavior.translateTo(selection, world[0], world[1]);
        }
      } else {
        fit();
      }
    } else {
      behavior.translateTo(selection, point[0], point[1]);
    }
    if (lens === "bridges" && currentForces.bridgeLayout === "bands") retune();
    queuePaint();
  }

  function restyle() {
    colors = mapColors(canvas);
    queuePaint();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  for (const media of appearance) media.addEventListener("change", restyle);

  return {
    fit,
    zoomBy: (factor: number) => behavior.scaleBy(selection, factor),
    pan: (x: number, y: number) =>
      behavior.translateBy(selection, x / camera.k, y / camera.k),
    center: (id: number) => {
      const node = nodes.get(id);
      if (node) behavior.translateTo(selection, node.x, node.y);
    },
    present: (
      next: Lens,
      id: number | undefined,
      clusterView: ClusterView,
      settings: ForceSettings = defaultForces,
      split?: ReadonlyArray<ReadonlyArray<number>>,
      detachedBranches?: ReadonlyArray<ReadonlyArray<number>>,
    ) => {
      clusters = clusterView;
      currentForces = settings;
      shown = settings.showCoreLinks;
      pieces = split;
      topology = undefined;
      if (next === "consumers") topology = families;
      if (next === "bridges" && settings.bridgeLayout === "regions" && !split)
        topology = regions;
      detached =
        topology === regions && detachedBranches
          ? new Set(detachedBranches.flat())
          : undefined;
      if ((next === "bridges") !== (lens === "bridges")) {
        const target = next === "bridges" ? 1 : 0;
        emphasisMotion = reduce.matches
          ? undefined
          : { from: bridgeEmphasis, to: target, start: performance.now() };
        if (reduce.matches) bridgeEmphasis = target;
      }
      if (next !== "bridges") baseLens = next;
      lens = next;
      selected = id;
      selectable = selectableNodes(
        focused() ? focusedNodes : live,
        lens === "bridges" ? visibleLinks : links,
        lens,
        id,
        topology !== undefined,
      );
      clusterLabels = [];
      clusterColorOrder = undefined;
      if (lens === "clusters") {
        const groups = clusterGroups(layout, clusters);
        if (focused()) {
          clusterColorOrder = new Map(
            Arr.map(groups, ({ id }, index) => [id, index] as const),
          );
        }
        const anchors = Arr.flatMap(groups, ({ anchor }) => {
          const node = nodesByName.get(anchor);
          return node ? [node] : [];
        });
        const bridges = Arr.take(
          Arr.filter(
            bridgeOrder,
            (node) =>
              node.bridge !== undefined &&
              (!focused() || inLargestProjectComponent(node)),
          ).reverse(),
          4,
        );
        clusterLabels = Array.from(
          new Set([...anchors.slice(0, 2), ...bridges, ...anchors.slice(2)]),
        );
      }
      hovered = undefined;
      canvas.style.cursor = "";
      retune();
      queuePaint();
    },
    hover: (x: number, y: number) => {
      const next = pickNode(
        selectable,
        x,
        y,
        camera,
        false,
        baseLens,
        width,
        bridgeEmphasis,
        topology?.membership,
      )?.id;
      if (hovered === next) return;
      hovered = next;
      canvas.style.cursor = hovered === undefined ? "" : "pointer";
      queuePaint();
    },
    unhover: () => {
      hovered = undefined;
      canvas.style.cursor = "";
      queuePaint();
    },
    pick: (x: number, y: number, touch: boolean) =>
      pickNode(
        selectable,
        x,
        y,
        camera,
        touch,
        baseLens,
        width,
        bridgeEmphasis,
        topology?.membership,
      )?.id,
    snapshot: (): ViewportMemory => ({
      camera,
      width,
      height,
      positions: readPositions(live),
      settledViews,
    }),
    dispose: () => {
      observer.disconnect();
      motion.terminate();
      reduce.removeEventListener("change", applyMotionPreference);
      for (const media of appearance)
        media.removeEventListener("change", restyle);
      selection.on(".zoom", null);
      cancelAnimationFrame(frame);
    },
  };
}
