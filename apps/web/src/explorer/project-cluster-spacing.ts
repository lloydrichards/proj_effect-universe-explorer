import { Array as Arr, Order } from "effect";

type Point = { x: number; y: number };

function measureFootprint(members: ReadonlyArray<Point>) {
  const xs = Arr.map(members, (member) => member.x).sort(Order.Number);
  const ys = Arr.map(members, (member) => member.y).sort(Order.Number);
  // Use the central 90% on each axis so a distant leaf cannot set the clearance.
  const trim = Math.floor(members.length * 0.05);
  const left = xs[trim] ?? 0;
  const right = xs[members.length - 1 - trim] ?? left;
  const top = ys[trim] ?? 0;
  const bottom = ys[members.length - 1 - trim] ?? top;
  const width = right - left;
  const height = bottom - top;
  const x = (left + right) / 2;
  const y = (top + bottom) / 2;
  return {
    members,
    x,
    y,
    originX: x,
    originY: y,
    halfWidth: width / 2,
    halfHeight: height / 2,
    mass: (width + 12) * (height + 12),
  };
}

type Footprint = ReturnType<typeof measureFootprint>;

function pushApart(a: Footprint, b: Footprint, gap: number) {
  const dx = b.x - a.x;
  const overlapX = a.halfWidth + b.halfWidth + gap - Math.abs(dx);
  if (overlapX <= 0.05) return false;

  const dy = b.y - a.y;
  const overlapY = a.halfHeight + b.halfHeight + gap - Math.abs(dy);
  if (overlapY <= 0.05) return false;

  // Move along the shorter exit and let the larger footprint move less.
  const shareA = b.mass / (a.mass + b.mass);
  if (overlapX < overlapY) {
    const shift = (dx < 0 ? -1 : 1) * overlapX;
    a.x -= shift * shareA;
    b.x += shift * (1 - shareA);
  } else {
    const shift = (dy < 0 ? -1 : 1) * overlapY;
    a.y -= shift * shareA;
    b.y += shift * (1 - shareA);
  }
  return true;
}

function separateFootprints(footprints: ReadonlyArray<Footprint>, gap: number) {
  let moved = false;
  for (const [index, a] of footprints.entries()) {
    for (let next = index + 1; next < footprints.length; next++) {
      const b = footprints[next];
      if (b && pushApart(a, b, gap)) moved = true;
    }
  }
  return moved;
}

export function spaceProjectClusters(
  groups: Iterable<ReadonlyArray<Point>>,
  spacing: number,
) {
  const footprints = Arr.map(
    Arr.filter(groups, (members) => members.length > 0),
    measureFootprint,
  );
  const gap = 16 + spacing;
  for (let pass = 0; pass < 80; pass++) {
    if (!separateFootprints(footprints, gap)) break;
  }
  for (const footprint of footprints) {
    const dx = footprint.x - footprint.originX;
    const dy = footprint.y - footprint.originY;
    for (const member of footprint.members) {
      member.x += dx;
      member.y += dy;
    }
  }
}
