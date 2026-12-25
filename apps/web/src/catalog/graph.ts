import {
  Array as Arr,
  DateTime,
  Graph,
  Option,
  Record,
  Schema,
  String as Str,
} from "effect";
import { corePackage } from "./force-settings";
import type {
  CatalogSummary,
  Declaration,
  Dependency,
  PackageDetails,
} from "./protocol";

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
export type ReleaseCatalog = typeof ReleaseCatalog.Type;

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

function targetsFromReleases(versions: ReleaseCatalog["packages"][string]) {
  const targets = new Map<string, Array<Declaration>>();
  for (const [version, release] of Record.toEntries(versions)) {
    for (const [target, declaration] of declarations(version, release)) {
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
    if (!nodes.has(corePackage))
      nodes.set(corePackage, Graph.addNode(graph, corePackage));
    for (const [name, versions] of packages) {
      const source = nodes.get(name);
      if (source === undefined) continue;
      for (const [targetName, evidence] of targetsFromReleases(versions)) {
        const target = nodes.get(targetName);
        if (target !== undefined && source !== target) {
          Graph.addEdge(graph, source, target, evidence);
        }
      }
    }
  });
}

export type IndexedGraph = ReturnType<typeof buildIndexedGraph>;

export function summarizeCatalog(
  catalog: ReleaseCatalog,
  graph: IndexedGraph,
  components = Graph.weaklyConnectedComponents(graph),
): CatalogSummary {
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
    unknownRepositories: 0,
  };
}

export function inspectPackage(
  catalog: ReleaseCatalog,
  graph: IndexedGraph,
  id: Graph.NodeIndex,
): PackageDetails | undefined {
  const name = Graph.getNode(graph, id);
  if (Option.isNone(name)) return undefined;
  const versions = catalog.packages[name.value] ?? {};
  const indexed = new Map<string, Graph.NodeIndex>();

  for (const target of Graph.successors(graph, id)) {
    const targetName = Graph.getNode(graph, target);
    if (Option.isSome(targetName)) indexed.set(targetName.value, target);
  }

  const dependencies: Array<Dependency> = [];
  for (const [target, evidence] of targetsFromReleases(versions)) {
    if (target === name.value) continue;
    const targetId = indexed.get(target);
    dependencies.push(
      targetId === undefined
        ? { name: target, declarations: evidence }
        : { id: targetId, name: target, declarations: evidence },
    );
  }

  const outgoing = dependencies.sort((a, b) =>
    Str.localeCompare(a.name, b.name),
  );
  const consumers: Array<Dependency> = [];
  for (const index of Graph.incomingEdges(graph, id)) {
    const edge = Graph.getEdge(graph, index);
    if (Option.isNone(edge)) continue;
    const source = edge.value.source;
    const sourceName = Graph.getNode(graph, source);
    if (Option.isSome(sourceName)) {
      consumers.push({
        id: source,
        name: sourceName.value,
        declarations: edge.value.data,
      });
    }
  }

  return {
    releases: Record.size(versions),
    dependencies: outgoing,
    consumers: consumers.sort((a, b) => Str.localeCompare(a.name, b.name)),
  };
}
