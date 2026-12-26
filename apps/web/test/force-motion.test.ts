import { expect, it } from "vitest";
import {
  defaultForces,
  forceKey,
  forceUpdate,
  springWeight,
} from "../src/explorer/force-motion";

const clusters = { detail: 3, weighting: "equal" } as const;
const overview = forceKey(forceUpdate(defaultForces, "dependencies", clusters));

it("keeps highlight-only actions on the same layout", () => {
  const visible = { ...defaultForces, showCoreLinks: true };
  expect(forceKey(forceUpdate(visible, "dependencies", clusters, 1))).toBe(
    overview,
  );
  expect(forceKey(forceUpdate(defaultForces, "bridges", clusters, 1))).toBe(
    forceKey(forceUpdate(defaultForces, "bridges", clusters)),
  );
  expect(forceKey(forceUpdate(defaultForces, "consumers", clusters, 1))).toBe(
    forceKey(forceUpdate(defaultForces, "consumers", clusters)),
  );

  const grouped = forceUpdate(defaultForces, "clusters", clusters);
  const highlighted = forceUpdate(
    defaultForces,
    "clusters",
    {
      ...clusters,
      group: 1,
    },
    5,
  );
  expect(forceKey(grouped)).toBe(forceKey(highlighted));
});

it("reheats the graph when groups or bridge geometry changes", () => {
  const grouped = forceUpdate(defaultForces, "clusters", clusters);
  const refined = forceUpdate(defaultForces, "clusters", {
    ...clusters,
    detail: 5,
  });
  const pulled = forceUpdate(defaultForces, "consumers", clusters, 2);
  const split = forceUpdate(defaultForces, "bridges", clusters, 2, [
    [0],
    [1, 3],
  ]);

  expect(forceKey(grouped)).not.toBe(forceKey(refined));
  expect(forceKey(pulled)).not.toBe(overview);
  expect(forceKey(split)).not.toBe(overview);
  expect(split.pieces).toEqual([[0], [1, 3]]);
});

it("scopes bridge layout and spring experiments to Bridges", () => {
  const wired = {
    ...defaultForces,
    bridgeLayout: "bands",
    bridgeSprings: "peers",
    linkPull: 55,
  } as const;
  const options = forceUpdate(wired, "bridges", clusters, 1);
  expect(options).toMatchObject({
    lens: "bridges",
    bridgeLayout: "bands",
    bridgeSprings: "peers",
    linkPull: 55,
  });
  expect(options.selected).toBeUndefined();
  expect(forceKey(forceUpdate(wired, "dependencies", clusters))).toBe(overview);
  expect(
    forceUpdate(wired, "bridges", clusters, 1, [[0], [2]]).bridgeLayout,
  ).toBe("map");
});

it("changes relative dependency strengths without discarding mixed declarations", () => {
  expect(springWeight(["runtime"], "runtime", "equal")).toBe(1);
  expect(springWeight(["required-peer"], "runtime", "equal")).toBe(0.45);
  expect(springWeight(["runtime"], "peers", "equal")).toBe(0.38);
  expect(springWeight(["required-peer", "runtime"], "peers", "equal")).toBe(1);
  expect(springWeight(["optional-peer"], "graph", "weighted")).toBe(0.1);
});

it("compares equal bridge profiles on one project-link projection", () => {
  const match = forceUpdate(defaultForces, "bridges", clusters);
  const equal = forceUpdate(
    { ...defaultForces, bridgeSprings: "equal" },
    "bridges",
    clusters,
  );
  const peer = forceUpdate(
    { ...defaultForces, bridgeSprings: "peers" },
    "bridges",
    clusters,
  );
  expect(forceKey(match)).toBe(forceKey(equal));
  expect(forceKey(peer)).not.toBe(forceKey(equal));
  expect([match.corePull, equal.corePull, peer.corePull]).toEqual([0, 0, 0]);

  const project = forceUpdate(defaultForces, "clusters", {
    ...clusters,
    projectOnly: true,
  });
  expect(project).toMatchObject({ projectOnly: true, corePull: 0 });
  expect(forceKey(project)).not.toBe(
    forceKey(forceUpdate(defaultForces, "clusters", clusters)),
  );
});
