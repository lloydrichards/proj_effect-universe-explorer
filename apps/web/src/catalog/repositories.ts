import {
  Array as Arr,
  Graph,
  Option,
  Record,
  Schema,
  String as Str,
} from "effect";
import { corePackage, coreRepository } from "./force-settings";
import type { IndexedGraph, ReleaseCatalog } from "./graph";
import type { Declaration, Dependency, PackageDetails } from "./protocol";

const IndexPackage = Schema.Struct({
  name: Schema.String,
  repositoryUrl: Schema.optionalKey(Schema.NullOr(Schema.String)),
  github: Schema.optionalKey(
    Schema.NullOr(Schema.Struct({ repo: Schema.String })),
  ),
});

export const RepositoryIndex = Schema.Struct({
  generatedAt: Schema.String,
  packages: Schema.Array(IndexPackage),
});

function githubRepository(item: typeof IndexPackage.Type) {
  const candidate =
    item.github?.repo ??
    /github\.com[/:]([^/]+\/[^/#?]+)/i.exec(item.repositoryUrl ?? "")?.[1];
  return candidate
    ? Str.toLowerCase(Str.replace(candidate, /\.git$/i, ""))
    : undefined;
}

export function buildRepositoryGraph(
  indexed: IndexedGraph,
  index: typeof RepositoryIndex.Type,
) {
  const repositoryByPackage = new Map<string, string>();
  for (const item of index.packages) {
    const repository = githubRepository(item);
    if (repository) repositoryByPackage.set(item.name, repository);
  }

  repositoryByPackage.set(corePackage, coreRepository);

  const members = new Map<string, Array<string>>();
  const repositoryIds = new Map<string, Graph.NodeIndex>();
  const nameById = new Map(Graph.entries(Graph.nodes(indexed)));
  const graph = Graph.directed<string, ReadonlyArray<Declaration>>((graph) => {
    for (const name of nameById.values()) {
      const repo = repositoryByPackage.get(name);
      if (!repo) continue;
      const packages = members.get(repo);
      if (packages) packages.push(name);
      else {
        members.set(repo, [name]);
        repositoryIds.set(repo, Graph.addNode(graph, repo));
      }
    }
    const pairs = new Map<
      string,
      {
        from: Graph.NodeIndex;
        to: Graph.NodeIndex;
        evidence: Array<Declaration>;
      }
    >();
    for (const { source, target, data } of Graph.values(Graph.edges(indexed))) {
      const sourcePackage = nameById.get(source);
      const targetPackage = nameById.get(target);
      if (!sourcePackage || !targetPackage) continue;
      const sourceRepo = repositoryByPackage.get(sourcePackage);
      const targetRepo = repositoryByPackage.get(targetPackage);
      if (!sourceRepo || !targetRepo || sourceRepo === targetRepo) continue;
      const from = repositoryIds.get(sourceRepo);
      const to = repositoryIds.get(targetRepo);
      if (from === undefined || to === undefined) continue;
      const key = `${from}:${to}`;
      const current = pairs.get(key) ?? { from, to, evidence: [] };
      current.evidence.push(
        ...Arr.map(data, (item) => ({ ...item, sourcePackage, targetPackage })),
      );
      pairs.set(key, current);
    }
    for (const { from, to, evidence } of pairs.values())
      Graph.addEdge(graph, from, to, evidence);
  });
  return {
    graph,
    members,
    unknown:
      nameById.size -
      Arr.reduce(
        Array.from(members.values()),
        0,
        (sum, packages) => sum + packages.length,
      ),
  };
}

function repositoryLinks(
  graph: IndexedGraph,
  id: Graph.NodeIndex,
  direction: "incoming" | "outgoing",
) {
  const indices =
    direction === "incoming"
      ? Graph.incomingEdges(graph, id)
      : Graph.outgoingEdges(graph, id);
  const links: Array<Dependency> = [];
  for (const index of indices) {
    const edge = Graph.getEdge(graph, index);
    if (Option.isNone(edge)) continue;
    const neighbor =
      direction === "incoming" ? edge.value.source : edge.value.target;
    const name = Graph.getNode(graph, neighbor);
    if (Option.isSome(name))
      links.push({
        id: neighbor,
        name: name.value,
        declarations: edge.value.data,
      });
  }
  return links.sort((a, b) => Str.localeCompare(a.name, b.name));
}

export function inspectRepository(
  catalog: ReleaseCatalog,
  graph: IndexedGraph,
  members: ReadonlyMap<string, ReadonlyArray<string>>,
  id: Graph.NodeIndex,
): PackageDetails | undefined {
  const name = Graph.getNode(graph, id);
  if (Option.isNone(name)) return undefined;
  const packages = members.get(name.value) ?? [];
  return {
    releases: Arr.reduce(
      packages,
      0,
      (sum, member) => sum + Record.size(catalog.packages[member] ?? {}),
    ),
    members: Arr.copy(packages).sort(Str.Order),
    dependencies: repositoryLinks(graph, id, "outgoing"),
    consumers: repositoryLinks(graph, id, "incoming"),
  };
}
