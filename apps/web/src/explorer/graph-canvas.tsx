import { Array as Arr } from "effect";
import {
  useEffect,
  useEffectEvent,
  useRef,
  type CSSProperties,
  type MouseEvent,
} from "react";
import type { CatalogLayout, LayoutNode } from "../catalog/protocol";
import { attachMap, type ViewportMemory } from "./map-camera";
import {
  inLargestProjectComponent,
  type ClusterArea,
  type ClusterView,
} from "./cluster-view";
import type { Lens } from "./lenses";
import type { ForceSettings } from "./force-motion";
import { bridgeRadius, bridgeSizeSamples, markerBands } from "./overview-size";

type MarkerSize = CSSProperties & {
  readonly "--small-mark": string;
  readonly "--mark": string;
};

type Props = {
  layout: CatalogLayout;
  lens: Lens;
  clusterView: ClusterView;
  onClusterArea: (area: ClusterArea) => void;
  selected: LayoutNode | undefined;
  onSelect: (id: number | undefined) => void;
  forces: ForceSettings;
  splitPieces?: ReadonlyArray<ReadonlyArray<number>> | undefined;
  detachedBranches?: ReadonlyArray<ReadonlyArray<number>> | undefined;
  memory: Map<string, ViewportMemory>;
  memoryKey: string;
};

const arrowKeys: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [42, 0],
  ArrowRight: [-42, 0],
  ArrowUp: [0, 42],
  ArrowDown: [0, -42],
};

const sizeMeasure: Readonly<Record<Lens, string>> = {
  dependencies: "Indexed consumers",
  clusters: "Indexed consumers",
  bridges: "Packages separated",
  consumers: "Indexed consumers",
};

export function GraphCanvas({
  layout,
  lens,
  clusterView,
  onClusterArea,
  selected,
  onSelect,
  forces,
  splitPieces,
  detachedBranches,
  memory,
  memoryKey,
}: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const map = useRef<ReturnType<typeof attachMap>>(undefined);
  const touch = useRef<{ x: number; y: number; moved: boolean }>(undefined);
  const bridgeView = lens === "bridges";
  const regions =
    bridgeView && forces.bridgeLayout === "regions" && !splitPieces;
  const families = lens === "consumers";
  const largest = lens === "clusters" && clusterView.area === "largest";
  const componentSize =
    layout.projectClusters.equal.depths[0]?.[0]?.packages ?? 0;
  const canCenter =
    selected && (!largest || inLargestProjectComponent(selected));
  const sizeBands = bridgeView
    ? Arr.map(bridgeSizeSamples, (score) => ({
        label: String(score),
        compact: bridgeRadius(score, 480),
        regular: bridgeRadius(score, 481),
      }))
    : markerBands;
  let sizeLabel = sizeMeasure[lens];
  if (layout.scope === "repositories")
    sizeLabel =
      lens === "bridges" ? "Repositories separated" : "Consuming repositories";

  const mountMap = useEffectEvent((node: HTMLCanvasElement) =>
    attachMap(node, layout, forces, memory.get(memoryKey)),
  );
  useEffect(() => {
    if (!canvas.current) return;
    const controller = mountMap(canvas.current);
    map.current = controller;
    return () => {
      if (!controller) return;
      const state = controller.snapshot();
      if (state.width && state.height) memory.set(memoryKey, state);
      controller.dispose();
    };
  }, [layout, memory, memoryKey]);

  useEffect(() => {
    map.current?.present(
      lens,
      selected?.id,
      clusterView,
      forces,
      splitPieces,
      detachedBranches,
    );
  }, [
    layout,
    lens,
    selected,
    clusterView,
    forces,
    splitPieces,
    detachedBranches,
  ]);

  function choose(event: MouseEvent<HTMLCanvasElement>) {
    const pointer = touch.current;
    touch.current = undefined;
    if (pointer?.moved || !map.current) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const id = map.current.pick(
      event.clientX - rect.left,
      event.clientY - rect.top,
      pointer !== undefined,
    );
    event.currentTarget.focus({ preventScroll: true });
    onSelect(id === selected?.id ? undefined : id);
  }

  return (
    <div className="map-panel">
      <div className="map-tools" role="group" aria-label="Map controls">
        <button
          type="button"
          aria-label="Zoom out"
          onClick={() => map.current?.zoomBy(1 / 1.35)}
        >
          −
        </button>
        <button
          type="button"
          aria-label="Zoom in"
          onClick={() => map.current?.zoomBy(1.35)}
        >
          +
        </button>
        <button type="button" onClick={() => map.current?.fit()}>
          Fit
        </button>
        <button
          type="button"
          disabled={!canCenter}
          onClick={() => selected && map.current?.center(selected.id)}
        >
          Center
        </button>
        {lens === "clusters" && componentSize > 0 ? (
          <select
            className="cluster-area"
            aria-label="Cluster area"
            value={largest ? "largest" : "all"}
            onChange={(event) =>
              onClusterArea(
                event.currentTarget.value === "largest" ? "largest" : "all",
              )
            }
          >
            <option value="largest">Largest component</option>
            <option value="all">All components</option>
          </select>
        ) : null}
      </div>
      <canvas
        ref={canvas}
        id="dependency-map"
        tabIndex={0}
        aria-label={
          layout.scope === "repositories"
            ? "Repository dependency map"
            : "Package dependency map"
        }
        aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown"
        aria-describedby="map-legend"
        onClick={choose}
        onKeyDown={(event) => {
          const delta = arrowKeys[event.key];
          if (!delta) return;
          event.preventDefault();
          map.current?.pan(...delta);
        }}
        onPointerDown={(event) => {
          if (event.pointerType === "mouse") touch.current = undefined;
          else
            touch.current = {
              x: event.clientX,
              y: event.clientY,
              moved: !event.isPrimary,
            };
        }}
        onPointerMove={(event) => {
          if (touch.current) {
            const { x, y } = touch.current;
            touch.current.moved ||=
              Math.hypot(event.clientX - x, event.clientY - y) > 8;
          }
          if (event.pointerType !== "mouse" || event.buttons !== 0) return;
          const rect = event.currentTarget.getBoundingClientRect();
          map.current?.hover(
            event.clientX - rect.left,
            event.clientY - rect.top,
          );
        }}
        onPointerCancel={() => {
          if (touch.current) touch.current.moved = true;
        }}
        onPointerLeave={() => map.current?.unhover()}
      >
        Use package search to inspect dependencies and consumers in text.
      </canvas>
      <div className="map-legend" id="map-legend">
        <span className="map-size-key" data-bridges={bridgeView || undefined}>
          <span>{sizeLabel}</span>
          {Arr.map(sizeBands, (band) => {
            const style: MarkerSize = {
              "--small-mark": `${2 * band.compact}px`,
              "--mark": `${2 * band.regular}px`,
            };
            return (
              <span className="map-size-band" key={band.label}>
                <i aria-hidden="true" style={style} />
                {band.label}
              </span>
            );
          })}
        </span>
        {regions ? (
          <>
            <span>
              Region map · {layout.bridgeRegions.groups.length} project regions
            </span>
            {detachedBranches ? (
              <span className="legend-out">
                Highlighted · Outside largest remaining piece
              </span>
            ) : null}
          </>
        ) : null}
        {families ? (
          <>
            <span>
              Shared consumer families · {layout.consumerFamilies.groups.length}
            </span>
            <span>Family links · 2+ shared consumers, 10%+ overlap</span>
          </>
        ) : null}
        {bridgeView && !regions ? <span>Muted · Rest of graph</span> : null}
        {lens === "clusters" ? (
          <>
            {largest ? (
              <span>Largest project component · {componentSize}</span>
            ) : (
              <span>All components</span>
            )}
            <span>Color · Groups</span>
            <span>Dashed · Between groups</span>
          </>
        ) : null}
        {layout.isolates && !regions && !families && !largest ? (
          <span>Gray grid · No links in this scope</span>
        ) : null}
        {!families && !regions ? (
          <span className="legend-out">→ Dependencies</span>
        ) : null}
        {!regions ? (
          <span className="legend-in">→ Direct consumers</span>
        ) : null}
      </div>
    </div>
  );
}
