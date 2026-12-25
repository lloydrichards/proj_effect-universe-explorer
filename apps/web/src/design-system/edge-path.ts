import { curveBumpX, curveBumpY, curveNatural, line } from "d3-shape";

export const edgeStyles = ["Flow", "Arc", "Straight"] as const;
export type EdgeStyle = (typeof edgeStyles)[number];
type Point = [number, number];

const arc = line().curve(curveNatural);
const horizontal = line().curve(curveBumpX);
const vertical = line().curve(curveBumpY);
const straight = line();

// Positions are projected into screen pixels before routing. Keep the bow
// shallow on short links and cap it when zooming in.
export function edgePath(
  style: EdgeStyle,
  from: Point,
  to: Point,
  start = 0,
  end = 0,
  axis: "x" | "y" = "x",
) {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const distance = Math.hypot(dx, dy);
  const span = distance - start - end;
  if (span < 2) return "";
  const ux = dx / distance;
  const uy = dy / distance;
  const a: Point = [from[0] + ux * start, from[1] + uy * start];
  const b: Point = [to[0] - ux * end, to[1] - uy * end];
  if (style === "Straight") return straight([a, b]) ?? "";
  if (style === "Flow") {
    // Follow the diagram's reading direction throughout a force transition.
    const flow = axis === "x" ? horizontal : vertical;
    return flow([a, b]) ?? "";
  }

  const bow = Math.min(28, span * 0.105);
  return (
    arc([a, [(a[0] + b[0]) / 2 + uy * bow, (a[1] + b[1]) / 2 - ux * bow], b]) ??
    ""
  );
}
