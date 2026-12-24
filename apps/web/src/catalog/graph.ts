import { Array as Arr, DateTime, Graph, Record, Schema } from "effect";
import type { CatalogSummary } from "./protocol";

const dependencyRanges = Schema.Record(Schema.String, Schema.String);

const Release = Schema.Struct({
  dependencies: Schema.optionalKey(dependencyRanges),
  peerDependencies: Schema.optionalKey(dependencyRanges),
  optionalDependencies: Schema.optionalKey(dependencyRanges),
  optionalPeers: Schema.optionalKey(Schema.Array(Schema.String)),
});

export const ReleaseCatalog = Schema.Struct({
  generatedAt: Schema.DateTimeUtcFromString,
  packages: Schema.Record(Schema.String, Schema.Record(Schema.String, Release)),
});
type ReleaseCatalog = typeof ReleaseCatalog.Type;

type Declaration = {
  readonly version: string;
  readonly range: string;
  readonly kind:
    | "runtime"
    | "required-peer"
    | "optional-peer"
    | "optional-runtime";
};

function* declarations(
  version: string,
  release: typeof Release.Type,
): Iterable<readonly [string, Declaration]> {
  const optionalPeers = new Set(release.optionalPeers);
  const dependencyKinds = [
    ["runtime", release.dependencies],
    ["required-peer", release.peerDependencies],
    ["optional-runtime", release.optionalDependencies],
  ] as const;
  for (const [kind, ranges] of dependencyKinds) {
    for (const [target, range] of Record.toEntries(ranges ?? {})) {
      yield [
        target,
        {
          version,
          kind:
            kind === "required-peer" && optionalPeers.has(target)
              ? "optional-peer"
              : kind,
          range,
        },
      ];
    }
  }
}

function indexedTargets(
  source: Graph.NodeIndex,
  versions: ReleaseCatalog["packages"][string],
  nodes: ReadonlyMap<string, Graph.NodeIndex>,
) {
  const targets = new Map<Graph.NodeIndex, Array<Declaration>>();
  for (const [version, release] of Record.toEntries(versions)) {
    for (const [targetName, declaration] of declarations(version, release)) {
      const target = nodes.get(targetName);
      if (target === undefined || source === target) continue;
      const existing = targets.get(target);
      if (existing) existing.push(declaration);
      else targets.set(target, [declaration]);
    }
  }
  return targets;
}

export function buildIndexedGraph(catalog: ReleaseCatalog) {
  return Graph.directed<string, ReadonlyArray<Declaration>>((graph) => {
    const packages = Record.toEntries(catalog.packages);
    const nodes = new Map(
      Arr.map(
        packages,
        ([name]) => [name, Graph.addNode(graph, name)] as const,
      ),
    );
    for (const [name, versions] of packages) {
      const source = nodes.get(name);
      if (source === undefined) continue;
      for (const [target, evidence] of indexedTargets(
        source,
        versions,
        nodes,
      )) {
        Graph.addEdge(graph, source, target, evidence);
      }
    }
  });
}

export function summarizeCatalog(
  catalog: ReleaseCatalog,
  graph: ReturnType<typeof buildIndexedGraph>,
): CatalogSummary {
  const components = Graph.weaklyConnectedComponents(graph);
  const isolatedPackages = Arr.filter(
    components,
    (part) => part.length === 1,
  ).length;
  return {
    generatedAt: DateTime.formatIso(catalog.generatedAt),
    packages: Graph.nodeCount(graph),
    releases: Arr.reduce(
      Record.values(catalog.packages),
      0,
      (total, releases) => total + Record.size(releases),
    ),
    links: Graph.edgeCount(graph),
    connectedGroups: components.length - isolatedPackages,
    isolatedPackages,
  };
}
