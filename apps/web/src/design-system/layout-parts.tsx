import type { ReactNode } from "react";
import { Button } from "./atoms";
import "./layouts.css";

const paths = {
  Catalog: "M3 6c0-5 18-5 18 0S3 11 3 6v12c0 5 18 5 18 0V6M3 12c0 5 18 5 18 0",
  Legend: "M3 5h4v4H3zM3 15h4v4H3zM11 7h10m-10 10h10",
  Layout: "M3 6h4m4 0h10m-18 12h10m4 0h4M7 4h4v4H7zM13 16h4v4h-4z",
  Inspect: "M2 4h20v16H2zM14 4v16m3-12h2m-2 4h2",
  collapse: "M5 3v6H1m18-6v6h4M5 21v-6H1m18 6v-6h4",
  back: "M20 12H4m7-7-7 7 7 7",
  close: "m6 6 12 12M18 6 6 18",
  search: "M16 16l5 5M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0",
  center:
    "M12 2v5m0 10v5M2 12h5m10 0h5M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M11 12h2",
  fit: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6",
  plus: "M5 12h14M12 5v14",
  minus: "M5 12h14",
  notes: "M4 3h16v18H4zM8 8h8m-8 4h8m-8 4h4",
  box: "M3 7l9-5 9 5v10l-9 5-9-5ZM3 7l9 5 9-5m-9 5v10M7 5l9 5",
  Floating: "M2 4h20v16H2zM5 8h5m6 0h3v6h-3zM8 17h7",
  Docked: "M2 4h20v16H2zM7 4v16M16 4v16",
  Split: "M2 4h20v16H2zM2 13h20m-17 3.5h3m3 0h3",
  Dependencies: "M5 6h9m-9 0v12h9M14 3h6v6h-6zM14 15h6v6h-6z",
  Clusters:
    "M10 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0m12 0a4 4 0 1 1-8 0 4 4 0 1 1 8 0m-6 10a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  Bridges: "M2 15h20M5 5v15M19 5v15M5 7q7 12 14 0M12 13v2",
  Consumers: "M3 4h5v5H3zM3 15h5v5H3zM16 9h6v6h-6zM8 6.5l8 5.5-8 5.5",
};

export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}

export const layouts = ["Floating", "Docked", "Split"] as const;
export type Layout = (typeof layouts)[number];

export function ExplorerLayout({
  layout,
  covered,
  finder,
  tools,
  canvas,
  inspector,
  panel,
}: {
  layout: Layout;
  covered: boolean;
  finder: ReactNode;
  tools: ReactNode;
  canvas: ReactNode;
  inspector: ReactNode;
  panel: ReactNode;
}) {
  return (
    <main
      className="workspace"
      data-layout={layout === "Docked" ? "Docked" : "Floating"}
      data-expanded={layout === "Split"}
    >
      <div className="workspace-finder">{finder}</div>
      <div className="workspace-tools">{tools}</div>
      <div className="workspace-canvas">{canvas}</div>
      {panel}
      {inspector && (
        <aside
          id="inspector"
          hidden={covered}
          aria-label="Inspector"
          className="workspace-inspector"
        >
          {inspector}
        </aside>
      )}
    </main>
  );
}

export function CameraControls({
  scale,
  onZoom,
  onFit,
}: {
  scale: number;
  onZoom: (factor: number) => void;
  onFit: () => void;
}) {
  return (
    <div className="camera-controls surface" role="group" aria-label="Map zoom">
      <Button
        disabled={scale <= 0.2}
        aria-label="Zoom out"
        onClick={() => onZoom(0.8)}
      >
        <Icon name="minus" />
      </Button>
      <span>{Math.round(scale * 100)}%</span>
      <Button
        disabled={scale >= 4}
        aria-label="Zoom in"
        onClick={() => onZoom(1.25)}
      >
        <Icon name="plus" />
      </Button>
      <Button aria-label="Fit graph" title="Fit graph" onClick={onFit}>
        <Icon name="fit" />
      </Button>
    </div>
  );
}

export function InspectorHeading({
  children,
  onHide,
  onCenter,
  expanded,
  onExpand,
}: {
  children: ReactNode;
  onHide: () => void;
  onCenter: (() => void) | undefined;
  expanded: boolean;
  onExpand: () => void;
}) {
  return (
    <div className="inspector-heading">
      <h2 tabIndex={-1} aria-live="polite">
        <Icon name="box" />
        {children}
      </h2>
      <div className="inspector-actions">
        <Button
          onClick={onCenter}
          disabled={!onCenter}
          aria-label="Center selected node"
        >
          <Icon name="center" />
          Center
        </Button>
        <Button
          onClick={onExpand}
          aria-expanded={expanded}
          aria-label={expanded ? "Collapse inspector" : "Expand inspector"}
        >
          <Icon name={expanded ? "collapse" : "Split"} />
          {expanded ? "Collapse" : "Expand"}
        </Button>
      </div>
      <Button
        onClick={onHide}
        aria-label="Hide inspector"
        title="Hide inspector"
      >
        <Icon name="close" />
      </Button>
    </div>
  );
}
