import { expect, it } from "vitest";
import { spaceProjectClusters } from "../src/explorer/project-cluster-spacing";

function clusters() {
  const large = [
    { x: -40, y: -25 },
    { x: 40, y: 25 },
  ];
  const small = [
    { x: -5, y: -5 },
    { x: 5, y: 5 },
  ];
  return { large, small };
}

it("separates measured footprints and moves the larger cluster less", () => {
  const { large, small } = clusters();
  spaceProjectClusters([large, small], 24);
  const [largeTop, largeBottom] = large;
  const [smallTop, smallBottom] = small;
  if (!largeTop || !largeBottom || !smallTop || !smallBottom)
    throw new Error("Missing fixture nodes");

  expect(smallTop.y - largeBottom.y).toBeCloseTo(40);
  expect(largeBottom.y - largeTop.y).toBeCloseTo(50);
  expect(smallBottom.y - smallTop.y).toBeCloseTo(10);
  expect(Math.abs(largeTop.y + 25)).toBeLessThan(Math.abs(smallTop.y + 5));
});

it("uses the spacing setting without letting one distant leaf push a cluster", () => {
  const { large, small } = clusters();
  spaceProjectClusters([large, small], 100);
  expect((small[0]?.y ?? 0) - (large[1]?.y ?? 0)).toBeCloseTo(116);

  const tight = Array.from({ length: 20 }, (_, index) => ({
    x: index,
    y: index,
  }));
  tight.push({ x: 500, y: 500 });
  const outside = [
    { x: 150, y: 150 },
    { x: 155, y: 155 },
  ];
  spaceProjectClusters([tight, outside], 24);
  expect(outside[0]).toEqual({ x: 150, y: 150 });
  expect(tight[0]).toEqual({ x: 0, y: 0 });
});
