import { select } from "d3-selection";
import { zoom, zoomIdentity, zoomTransform, type D3ZoomEvent } from "d3-zoom";
import { Array as Arr } from "effect";
import {
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type Ref,
} from "react";
import { CameraControls } from "./layout-parts";
import type { Lens } from "./sample-graph";
import {
  visibleEdges,
  type Link,
  type Projection,
  type Direction,
} from "./sample-layout";
import { useGraphPositions } from "./graph-motion";
import { GraphMarks } from "./graph-marks";

export type MapActions = { center: () => void; focus: () => void };
const hints: Record<Lens, string> = {
  Dependencies: "Arrows point from consumer to dependency.",
  Clusters: "Dashed links cross example groups.",
  Bridges: "Rings mark bridges. Core links excluded.",
  Consumers: "Numbers show direct consumer counts.",
};
const camera = () =>
  zoom<HTMLDivElement, unknown>().scaleExtent([0.2, 4]).clickDistance(4);

// The home rectangle depends only on the breakpoint. Opening a surface never
// resizes this element or writes a new camera transform.
function spacing(width: number, height: number) {
  const fitX = width / 1060;
  const fitY = height / 660;
  return { sx: Math.min(fitX, fitY * 2), sy: Math.min(fitY, fitX * 1.55) };
}

export function SampleMap({
  actions,
  direction = "All links",
  instant = false,
  trace,
  onTrace,
  projection,
  onSelect,
}: {
  actions?: Ref<MapActions>;
  direction?: Direction;
  instant?: boolean;
  trace?: Link | undefined;
  onTrace?: (link: Link) => void;
  projection: Projection;
  onSelect: (id: number | undefined) => void;
}) {
  const { lens, graph, selected } = projection;
  const nodes = useGraphPositions(projection, instant);
  const edges = visibleEdges(projection);
  const home = useRef<HTMLDivElement>(null);
  const cameras = useRef(new Map<string, typeof zoomIdentity>());
  const pane = useRef<HTMLDivElement>(null);
  const [behavior] = useState(camera);
  const [view, setView] = useState(zoomIdentity);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const { width, height } = size;
  const fit = spacing(width, height);
  const sx = fit.sx * view.k;
  const sy = fit.sy * view.k;
  const compact = sx < 0.68 || sy < 0.45;
  const x = view.x;
  const y = view.y;
  useLayoutEffect(() => {
    const element = pane.current;
    const bounds = home.current;
    if (!element || !bounds) return;
    const surface = select(element);
    // Keep the zoom origin in the center of the available map area.
    behavior
      .extent(() => [
        [0, 0],
        [bounds.clientWidth, bounds.clientHeight],
      ])
      .on("zoom", (e: D3ZoomEvent<HTMLDivElement, unknown>) =>
        setView(e.transform),
      );
    surface.call(behavior).on("dblclick.zoom", null);
    let oldWidth = 0;
    let oldHeight = 0;
    const measure = () => {
      const width = bounds.clientWidth;
      const height = bounds.clientHeight;
      if (width === oldWidth && height === oldHeight) return;
      const current = zoomTransform(element);
      const prev = spacing(oldWidth, oldHeight);
      const next = spacing(width, height);
      const dx =
        width / 2 + ((current.x - oldWidth / 2) * next.sx) / (prev.sx || 1);
      const dy =
        height / 2 + ((current.y - oldHeight / 2) * next.sy) / (prev.sy || 1);
      behavior.transform(
        surface,
        oldWidth === 0
          ? (cameras.current.get(graph.scope) ??
              zoomIdentity.translate(width / 2, height / 2))
          : zoomIdentity.translate(dx, dy).scale(current.k),
      );
      oldWidth = width;
      oldHeight = height;
      setSize({ width, height });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(bounds);
    return () => {
      cameras.current.set(graph.scope, zoomTransform(element));
      observer.disconnect();
      surface.on(".zoom", null);
    };
  }, [behavior, graph.scope]);

  function move(dx: number, dy: number, scale: number) {
    if (pane.current)
      behavior.transform(
        select(pane.current),
        zoomIdentity.translate(dx, dy).scale(scale),
      );
  }

  function freeArea() {
    const surface = pane.current;
    if (!surface) return { x: width / 2, y: height / 2, width, height };
    const rect = surface.getBoundingClientRect();
    let left = 0,
      right = rect.width,
      bottom = rect.height;
    const root = surface.closest(".workspace");
    for (const panel of root?.querySelectorAll<HTMLElement>(
      ".workspace-inspector, .tool-panel",
    ) ?? []) {
      const box = panel.getBoundingClientRect();
      if (!box.width || !box.height) continue;
      if (box.width > rect.width * 0.65)
        bottom = Math.min(bottom, box.top - rect.top - 8);
      else if (box.left < rect.left + rect.width / 2)
        left = box.right - rect.left + 8;
      else right = box.left - rect.left - 8;
    }
    return {
      x: (left + right) / 2,
      y: bottom / 2,
      width: right - left,
      height: bottom,
    };
  }

  // Camera actions and overlay changes can both obscure targets. Keep the
  // keyboard path on the visible map. Finder always lists the full sample.
  useLayoutEffect(() => {
    const surface = pane.current;
    if (!surface) return;
    const area = freeArea();
    const bounds = surface.getBoundingClientRect();
    for (const node of surface.querySelectorAll<SVGGElement>(".graph-node")) {
      const box = node.querySelector(".node-hit")?.getBoundingClientRect();
      if (!box) continue;
      const visible =
        box.left >= bounds.left + area.x - area.width / 2 &&
        box.right <= bounds.left + area.x + area.width / 2 &&
        box.top >= bounds.top &&
        box.bottom <= bounds.top + area.height;
      node.tabIndex = visible ? 0 : -1;
      if (!visible && document.activeElement === node)
        surface.focus({ preventScroll: true });
    }
  });

  useImperativeHandle(actions, () => ({
    center() {
      if (!selected) return;
      const point = nodes[selected.id];
      if (!point) return;
      const target = freeArea();
      move(target.x - point.x * sx, target.y - point.y * sy, view.k);
    },
    focus() {
      pane.current?.focus({ preventScroll: true });
    },
  }));

  function fitGraph() {
    const target = freeArea();
    const maxX = Math.max(...Arr.map(nodes, (n) => Math.abs(n.x)));
    const maxY = Math.max(...Arr.map(nodes, (n) => Math.abs(n.y)));
    const scale = Math.min(
      (target.width - 64) / (2 * maxX * fit.sx),
      (target.height - 90) / (2 * maxY * fit.sy),
    );
    move(target.x, target.y, Math.max(0.2, Math.min(4, scale)));
  }
  function scaleBy(factor: number) {
    if (pane.current) behavior.scaleBy(select(pane.current), factor);
  }

  return (
    <>
      <div
        className="map-pane"
        data-compact={compact}
        ref={pane}
        role="group"
        aria-label={
          graph.scope === "repositories"
            ? "Sample repository graph"
            : "Sample package graph"
        }
        tabIndex={0}
        onClick={(e) => {
          if (e.currentTarget === e.target) onSelect(undefined);
        }}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          switch (e.key) {
            case "ArrowLeft":
              move(view.x + 40, view.y, view.k);
              break;
            case "ArrowRight":
              move(view.x - 40, view.y, view.k);
              break;
            case "ArrowUp":
              move(view.x, view.y + 40, view.k);
              break;
            case "ArrowDown":
              move(view.x, view.y - 40, view.k);
              break;
            default:
              return;
          }
          e.preventDefault();
        }}
      >
        <div className="map-home" ref={home} />
        <GraphMarks
          projection={projection}
          nodes={nodes}
          width={width}
          height={height}
          edges={edges}
          direction={lens === "Consumers" && selected ? "Consumers" : direction}
          trace={trace}
          onTrace={onTrace}
          onSelect={onSelect}
          x={x}
          y={y}
          sx={sx}
          sy={sy}
        />
      </div>
      {!onTrace && (
        <div className="canvas-info">
          <span>Sample graph</span> · {nodes.length}{" "}
          {graph.scope === "indexed" ? "packages" : "repositories"}
          <div aria-live="polite">{hints[lens]}</div>
        </div>
      )}
      <CameraControls scale={view.k} onZoom={scaleBy} onFit={fitGraph} />
    </>
  );
}
