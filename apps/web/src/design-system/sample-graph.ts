import { Array as Arr, DateTime, Graph, Record, String as Str } from "effect";
import {
  buildIndexedGraph,
  inspectPackage,
  summarizeCatalog,
  type ReleaseCatalog,
} from "../catalog/graph";
import {
  buildRepositoryGraph,
  inspectRepository,
} from "../catalog/repositories";
import { bridgeImpacts, bridgeSplit } from "../catalog/bridge-impact";
import type { GraphScope } from "../catalog/protocol";
import { coreName } from "../catalog/force-settings";

// Fixed positions and releases let contributors compare the same task across layouts.
const packages = {
  store: [0, 0, "2.4.0"],
  api: [-164, -125, "1.8.2"],
  cli: [-252, -4, "3.2.0"],
  worker: [-153, 139, "1.7.1"],
  web: [-334, -185, "2.0.1"],
  admin: [-402, -72, "1.2.0"],
  sync: [-374, 109, "3.0.3"],
  jobs: [-279, 210, "2.1.1"],
  db: [185, -117, "1.6.0"],
  effect: [248, 8, "4.2.0"],
  cache: [163, 150, "3.1.2"],
  sql: [320, -200, "1.2.3"],
  pool: [393, -89, "1.4.1"],
  codec: [396, 104, "2.3.0"],
  redis: [305, 209, "3.2.1"],
} as const;

type Id = keyof typeof packages;
const ids = Record.keys(packages);
export const lenses = [
  "Dependencies",
  "Clusters",
  "Bridges",
  "Consumers",
] as const;
export type Lens = (typeof lenses)[number];

function nameOf(id: Id) {
  return id === "effect" ? id : `@demo/${id}`;
}

function link(from: Id, to: Id, range: string, kind = "Runtime") {
  return { from, to, range, kind };
}

const links = [
  link("api", "store", "^2.3.0"),
  link("cli", "store", "^2.0.0", "Required peer"),
  link("worker", "store", "~2.4.0"),
  link("store", "db", "^1.5.0"),
  link("store", "effect", "^4.0.0", "Required peer"),
  link("store", "cache", "^3.1.0", "Optional runtime"),
  link("web", "api", "^1.8.0"),
  link("web", "admin", "^1.1.0"),
  link("admin", "cli", "^3.2.0"),
  link("admin", "api", "^1.7.0"),
  link("cli", "api", "^1.8.0"),
  link("cli", "worker", "^1.7.0"),
  link("sync", "cli", "^3.1.0"),
  link("sync", "jobs", "^2.0.0"),
  link("jobs", "worker", "^1.7.0"),
  link("sync", "worker", "^1.7.0"),
  link("db", "sql", "^1.2.0"),
  link("db", "pool", "^1.0.0"),
  link("sql", "pool", "^1.3.0"),
  link("db", "effect", "^4.0.0"),
  link("pool", "effect", "^4.0.0"),
  link("cache", "effect", "^4.1.0"),
  link("cache", "redis", "^3.2.0"),
  link("redis", "codec", "^2.0.0"),
  link("cache", "codec", "^2.2.0"),
  link("codec", "effect", "^4.2.0"),
];

function ranges(id: Id, kind: string) {
  return Record.fromEntries(
    Arr.map(
      Arr.filter(links, (link) => link.from === id && link.kind === kind),
      (link) => [nameOf(link.to), link.range] as const,
    ),
  );
}

// One older release exercises range comparisons and an outside-index declaration.
const catalog: ReleaseCatalog = {
  generatedAt: DateTime.makeUnsafe("2026-12-18T06:29:41Z"),
  packages: Record.fromEntries(
    Arr.map(
      ids,
      (id) =>
        [
          nameOf(id),
          {
            ...(id === "api"
              ? {
                  "1.7.0": {
                    dependencies: {
                      "@demo/store": "^2.0.0",
                      "external-lib": "^1.0.0",
                    },
                  },
                }
              : {}),
            [packages[id][2]]: {
              dependencies: ranges(id, "Runtime"),
              peerDependencies: ranges(id, "Required peer"),
              optionalDependencies: ranges(id, "Optional runtime"),
            },
          },
        ] as const,
    ),
  ),
};

function repository(id: Id) {
  if (id === "effect") return coreName("repositories");
  if (id === "admin") return "demo/web";
  if (id === "pool") return "demo/sql";
  return `demo/${id}`;
}

const indexed = buildIndexedGraph(catalog);
const repos = buildRepositoryGraph(indexed, {
  generatedAt: DateTime.formatIso(catalog.generatedAt),
  packages: Arr.map(ids, (id) => ({
    name: nameOf(id),
    github: { repo: repository(id) },
  })),
});

// Add a repeatable set of small package families around the existing fixtures.
// Build only on demand. Every visible dot has a name and declaration evidence.
export function denseSample() {
  const extra = new Map<string, { short: string; x: number; y: number }>();
  const releases = { ...catalog.packages };
  // Uneven families make crowding visible. Keep the initial store trace identical.
  const sizes: Record<Id, number> = {
    store: 0,
    api: 52,
    cli: 17,
    worker: 45,
    web: 14,
    admin: 8,
    sync: 28,
    jobs: 11,
    db: 54,
    effect: 0,
    cache: 31,
    sql: 9,
    pool: 24,
    codec: 15,
    redis: 7,
  };
  for (const parent of ids) {
    const [x, y, version] = packages[parent];
    for (let i = 1; i <= sizes[parent]; i++) {
      const short = parent + "-" + i;
      const name = "@sample/" + short;
      const angle = i * 2.4 + sizes[parent];
      const distance = 16 * Math.sqrt(i);
      extra.set(name, {
        short,
        x: x + Math.cos(angle) * distance,
        y: y + Math.sin(angle) * distance,
      });
      const relative = (index: number) => "@sample/" + parent + "-" + index;
      const target = i <= 4 ? nameOf(parent) : relative(Math.ceil(i / 3));
      const dependencies: Record<string, string> = {
        [target]: i <= 4 ? "^" + version : "^1.0.0",
      };
      if (i > 1) dependencies[relative(i - 1)] = "^1.0.0";
      releases[name] = { "1.0.0": { dependencies } };
    }
  }
  return project("indexed", { ...catalog, packages: releases }, extra);
}

function project(
  scope: GraphScope,
  source: ReleaseCatalog = catalog,
  extra?: Map<string, { short: string; x: number; y: number }>,
) {
  const byRepo = scope === "repositories";
  const base = extra ? buildIndexedGraph(source) : indexed;
  const graph = byRepo ? repos.graph : base;
  const impacts = bridgeImpacts(graph, scope);
  const coords = new Map(
    Arr.map(ids, (id) => [byRepo ? repository(id) : nameOf(id), id] as const),
  );
  const nodes = Arr.map(
    Arr.fromIterable(Graph.entries(Graph.nodes(graph))),
    ([id, name]) => {
      const key = coords.get(name);
      const point = key
        ? { short: key, x: packages[key][0], y: packages[key][1] }
        : extra?.get(name);
      const details = byRepo
        ? inspectRepository(catalog, graph, repos.members, id)
        : inspectPackage(source, graph, id);
      if (!point || !details) throw new Error("Incomplete sample data");
      const { x, y, short } = point;
      return {
        id,
        name,
        short: byRepo ? (Str.split(name, "/")[1] ?? short) : short,
        x,
        y,
        core: name === coreName(scope),
        details,
        impact: impacts.get(id),
        pieces: extra ? undefined : bridgeSplit(graph, id, scope)?.pieces,
      };
    },
  );
  const edges = Arr.map(
    Arr.fromIterable(Graph.values(Graph.edges(graph))),
    (edge) => ({
      from: edge.source,
      to: edge.target,
      kinds: Arr.map(edge.data, (item) => item.kind),
    }),
  );
  return {
    scope,
    dense: Boolean(extra),
    nodes,
    edges,
    summary: {
      ...summarizeCatalog(source, graph),
      unknownRepositories: byRepo ? repos.unknown : 0,
    },
  };
}

export const samples = {
  indexed: project("indexed"),
  repositories: project("repositories"),
};
export type Sample = typeof samples.indexed;
export type SampleNode = Sample["nodes"][number];
