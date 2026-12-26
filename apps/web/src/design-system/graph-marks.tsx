import { useLayoutEffect, useRef } from "react";
import { edgePath } from "./edge-path";
import { useEdgeStyle } from "./edge-style";
import { Array as Arr } from "effect";
import {
  edgeRole,
  nodeRole,
  type Link,
  type Role,
  type Direction,
  type GraphPoint,
  type Projection,
} from "./sample-layout";
import "./graph.css";

export function NodeMark({
  role,
  bridge = false,
  compact = false,
}: {
  role: Role;
  bridge?: boolean;
  compact?: boolean;
}) {
  return (
    <g
      className="node-mark"
      data-role={role}
      transform={compact ? "scale(.72)" : undefined}
      stroke="currentColor"
      fill="var(--hud-ground)"
      aria-hidden="true"
    >
      {bridge && (
        <circle
          r={role === "selected" ? 19 : 12}
          stroke="var(--hud-ready)"
          strokeWidth="1.5"
          strokeDasharray="1.5 3"
          fill="none"
        />
      )}
      {role === "selected" && (
        <>
          <circle r="10" strokeWidth="1.4" />
          <circle r="4.5" fill="currentColor" stroke="none" />
          <path d="M-16 0h3M13 0h3M0 -16v3M0 13v3" />
        </>
      )}
      {role === "context" && (
        <circle r="3.5" fill="currentColor" stroke="none" />
      )}
      {(role === "consumer" || role === "dependency") && (
        <rect
          x="-4.5"
          y="-4.5"
          width="9"
          height="9"
          rx="1"
          transform={role === "consumer" ? "rotate(45)" : undefined}
          fill="currentColor"
          stroke="none"
        />
      )}
    </g>
  );
}

export function EdgeMark({
  role,
  path,
  boundary = false,
  active = false,
  onTrace,
}: {
  role: Role;
  path: string;
  boundary?: boolean;
  active?: boolean;
  onTrace?: (() => void) | undefined;
}) {
  const lit = role !== "context";
  const lineWidth = lit ? 1.35 : 0.8;
  const shaft = useRef<SVGPathElement>(null);
  const arrow = useRef<SVGPathElement>(null);
  // Only highlighted links need tangent measurements. The batched
  // background never needs a browser geometry read.
  useLayoutEffect(() => {
    const curve = shaft.current;
    const head = arrow.current;
    if (!curve || !head) return;
    const length = curve.getTotalLength();
    head.style.display = length > 18 ? "" : "none";
    if (length <= 18) return;
    const offset = length * (role === "consumer" ? 0.4 : 0.6);
    const at = curve.getPointAtLength(offset);
    const before = curve.getPointAtLength(offset - 1);
    const after = curve.getPointAtLength(offset + 1);
    const angle = Math.atan2(after.y - before.y, after.x - before.x);
    head.setAttribute(
      "transform",
      `translate(${at.x} ${at.y}) rotate(${(angle * 180) / Math.PI})`,
    );
  }, [path, role]);
  return (
    <g
      className="edge-mark"
      data-role={role}
      data-active={active}
      aria-hidden="true"
      fill="none"
    >
      <path
        ref={shaft}
        d={path}
        strokeDasharray={boundary ? "5 5" : undefined}
        stroke="currentColor"
        strokeWidth={active ? 2 : lineWidth}
        vectorEffect="non-scaling-stroke"
      />
      {lit && (
        <path
          ref={arrow}
          d="M-4 -3.5L3 0L-4 3.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      )}
      {onTrace && (
        <path
          className="edge-hit"
          d={path}
          stroke="transparent"
          strokeWidth="18"
          onPointerEnter={(e) => {
            if (e.pointerType === "mouse" && !e.buttons) onTrace();
          }}
          onClick={onTrace}
        />
      )}
    </g>
  );
}

type SceneProps = {
  projection: Projection;
  nodes: Array<GraphPoint>;
  edges: Array<Link>;
  direction: Direction;
  onSelect: (id: number | undefined) => void;
  trace?: Link | undefined;
  onTrace?: ((edge: Link) => void) | undefined;
  width: number;
  height: number;
  sx: number;
  sy: number;
  x: number;
  y: number;
};

const clearance = { selected: 12, consumer: 8, dependency: 7, context: 5 };
function radius(role: Role, compact: boolean) {
  return clearance[role] * (compact ? 0.72 : 1);
}

function labelOffset(role: Role, compact: boolean) {
  if (role === "selected") return compact ? 24 : 30;
  return compact ? 17 : 20;
}

export function GraphMarks({
  projection,
  nodes,
  edges,
  direction,
  onSelect,
  trace,
  onTrace,
  width,
  height,
  sx,
  sy,
  x,
  y,
}: SceneProps) {
  const [style] = useEdgeStyle();
  const { lens, clusters, selected } = projection;
  const dense = projection.graph.dense;
  const center = selected && nodes[selected.id];
  const compact = dense || sx < 0.68 || sy < 0.45;
  const inFocus = direction !== "All links";
  const direct = Arr.filter(
    edges,
    (edge) => edgeRole(edge, selected?.id, direction) !== "context",
  );
  const roles = Arr.map(nodes, (n) =>
    nodeRole(n.id, selected, direct, direction),
  );
  function point(node: GraphPoint): [number, number] {
    return [node.x * sx, node.y * sy];
  }
  // Batch the quiet links into one path and keep evidence above the network.
  const ambient: Array<string> = [];
  if (dense) {
    for (const edge of edges) {
      const a = nodes[edge.from],
        b = nodes[edge.to];
      if (!a || !b || edgeRole(edge, selected?.id, direction) !== "context")
        continue;
      ambient.push(edgePath(style, point(a), point(b)));
    }
  }
  const foreground = dense
    ? Arr.filter(nodes, (n) => roles[n.id] !== "context")
    : nodes;
  const compactTargets = dense && sx < 1.25;
  const hit = compactTargets ? 8 : 22;
  return (
    <svg
      className="network"
      data-dense={dense}
      role="group"
      aria-label="Dependency diagram"
    >
      <g transform={`translate(${x} ${y})`}>
        {dense && (
          <>
            <path
              d={Arr.join(ambient, "")}
              className="ambient-links"
              data-faded={inFocus}
              fill="none"
            />
            {Arr.map(
              nodes,
              (n) =>
                roles[n.id] === "context" && (
                  <circle
                    key={n.id}
                    className="ambient-node"
                    cx={n.x * sx}
                    cy={n.y * sy}
                    r={sx < 0.5 ? 1.6 : 2.25}
                    strokeWidth={compactTargets ? 5 : 10}
                    onClick={() => onSelect(n.id)}
                  >
                    <title>{n.name}</title>
                  </circle>
                ),
            )}
          </>
        )}
        {Arr.map(dense ? direct : edges, (edge) => {
          const a = nodes[edge.from],
            b = nodes[edge.to];
          if (!a || !b) return null;
          const role = edgeRole(edge, selected?.id, direction);
          const path = edgePath(
            style,
            point(a),
            point(b),
            radius(roles[a.id] ?? "context", compact),
            radius(roles[b.id] ?? "context", compact),
          );
          if (!path) return null;
          return (
            <g
              key={a.id + "-" + b.id}
              data-faded={inFocus && role === "context"}
            >
              <EdgeMark
                role={role}
                path={path}
                active={trace === edge}
                boundary={lens === "Clusters" && a.group !== b.group}
                onTrace={
                  onTrace && role !== "context"
                    ? () => onTrace(edge)
                    : undefined
                }
              />
            </g>
          );
        })}
        {Arr.map(
          foreground,
          ({ id, name, short, x: dx, y: dy, impact, details, group }) => {
            const role = roles[id] ?? "context";
            const active = role === "selected";
            const label = compact ? short : name;
            const linked = role !== "context";
            const traced = trace?.from === id || trace?.to === id;
            const showNeighbor = dense
              ? traced &&
                center &&
                Math.hypot((dx - center.x) * sx, (dy - center.y) * sy) > 72
              : (linked && sx >= 0.26 && sy >= 0.28) ||
                (sx >= 1.4 && sy >= 0.75);
            const visible = active || Boolean(showNeighbor);
            const offset = labelOffset(role, compact);
            const labelWidth = label.length * (compact ? 7.25 : 8.5) + 10;
            const cx = x + dx * sx;
            const cy = y + dy * sy;
            const inset = labelWidth / 2 + 4;
            const labelX =
              cx >= 0 && cx <= width
                ? Math.max(inset, Math.min(width - inset, cx)) - cx
                : 0;
            const above =
              cy > offset + 12 &&
              (cy + offset + 12 > height || (role !== "context" && dy < -55));
            const labelY = above ? -offset : offset;
            function choose() {
              onSelect(active ? undefined : id);
            }
            return (
              <g
                key={id}
                className="graph-node"
                data-role={role}
                role="button"
                tabIndex={0}
                transform={`translate(${dx * sx} ${dy * sy})`}
                data-muted={
                  lens === "Clusters" &&
                  clusters.group !== undefined &&
                  group !== clusters.group &&
                  !active
                }
                aria-label={
                  lens === "Consumers"
                    ? `${name}, ${details.consumers.length} direct consumers`
                    : name
                }
                aria-pressed={active}
                onClick={choose}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    if (!e.repeat) choose();
                  }
                }}
              >
                <rect
                  className="node-hit"
                  x={-hit}
                  y={-hit}
                  width={hit * 2}
                  height={hit * 2}
                  fill="transparent"
                />
                <rect
                  className="node-focus"
                  x={-hit + 1}
                  y={-hit + 1}
                  width={hit * 2 - 2}
                  height={hit * 2 - 2}
                  fill="none"
                />
                <NodeMark
                  role={role}
                  compact={compact}
                  bridge={lens === "Bridges" && Boolean(impact)}
                />
                <g
                  className="node-label"
                  data-visible={visible}
                  transform={`translate(${labelX} ${labelY})`}
                >
                  <rect
                    x={-labelWidth / 2}
                    y="-11"
                    width={labelWidth}
                    height="22"
                    rx="2"
                  />
                  <text y="5" textAnchor="middle">
                    {label}
                  </text>
                </g>
                {lens === "Consumers" && (
                  <text className="node-count" x="14" y="-13">
                    {details.consumers.length}
                  </text>
                )}
              </g>
            );
          },
        )}
      </g>
    </svg>
  );
}
