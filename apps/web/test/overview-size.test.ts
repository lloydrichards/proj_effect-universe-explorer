import { Array as Arr } from "effect";
import { expect, it } from "vitest";
import { bridgeRadius, overviewRadius } from "../src/explorer/overview-size";

it("keeps count bands distinct at phone and desktop widths", () => {
  for (const width of [320, 920]) {
    const sizes = Arr.map([1, 2, 4, 5, 11, 12, 100], (count) =>
      overviewRadius(count, width, false),
    );
    expect(new Set(sizes).size).toBe(4);
    expect(sizes[0]).toBeLessThan(sizes[1] ?? 0);
    expect(sizes[1]).toBeLessThan(sizes[3] ?? 0);
    expect(sizes[3]).toBeLessThan(sizes[5] ?? 0);
    expect(overviewRadius(0, width, true)).toBeLessThan(
      overviewRadius(0, width, false),
    );
  }
});

it("scales bridge impact through the high counts hidden by the generic size bands", () => {
  for (const width of [320, 920]) {
    const scores = [0, 1, 5, 12, 20, 23, 75, 89];
    const sizes = Arr.map(scores, (score) => bridgeRadius(score, width));
    for (const [index, size] of sizes.entries()) {
      const next = sizes[index + 1];
      if (next !== undefined) expect(size).toBeLessThan(next);
    }
    expect(bridgeRadius(500, width)).toBeLessThanOrEqual(14);
  }
  expect(bridgeRadius(75, 320)).toBeLessThan(bridgeRadius(75, 920));
});
