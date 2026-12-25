/// <reference lib="webworker" />

import * as BrowserWorkerRunner from "@effect/platform-browser/BrowserWorkerRunner";
import { DateTime, Effect, Graph, Layer, Metric, Ref } from "effect";
import { FetchHttpClient, HttpClient, HttpClientResponse } from "effect/http";
import { Otlp } from "effect/observability";
import { RpcServer } from "effect/rpc";
import {
  buildIndexedGraph,
  inspectPackage,
  ReleaseCatalog,
  type IndexedGraph,
} from "./graph";
import { bridgeSplit } from "./bridge-impact";
import { compareClusters } from "./cluster-analysis";
import { layoutCatalog } from "./layout";
import {
  buildRepositoryGraph,
  inspectRepository,
  RepositoryIndex,
} from "./repositories";
import {
  CatalogError,
  CatalogRpc,
  indexSource,
  releaseSource,
  type CatalogLayout,
  type GraphScope,
} from "./protocol";

const loads = Metric.counter("explorer.catalog.loads", { incremental: true });
const successfulLoads = Metric.withAttributes(loads, { outcome: "success" });
const failedLoads = Metric.withAttributes(loads, { outcome: "failure" });

const download = Effect.fn("Catalog.download")(function* (url: string) {
  const client = yield* HttpClient.HttpClient;
  return yield* client.get(url).pipe(
    Effect.flatMap(HttpClientResponse.filterStatusOk),
    Effect.timeout("20 seconds"),
    Effect.provideService(HttpClient.TracerPropagationEnabled, false),
    Effect.mapError(
      () =>
        new CatalogError({
          stage: "download",
          message: "Could not download the catalog data from GitHub.",
        }),
    ),
  );
});

type ScopeView = {
  readonly graph: IndexedGraph;
  readonly layout: CatalogLayout;
  readonly members?: ReadonlyMap<string, ReadonlyArray<string>>;
};

type CatalogSession = {
  readonly refresh: number;
  readonly catalog: ReleaseCatalog;
  readonly scopes: Map<GraphScope, ScopeView>;
};

const readCatalog = Effect.fn("Catalog.decode")(function* () {
  const response = yield* download(releaseSource);
  return yield* HttpClientResponse.schemaBodyJson(ReleaseCatalog)(
    response,
  ).pipe(
    Effect.timeout("20 seconds"),
    Effect.mapError(
      () =>
        new CatalogError({
          stage: "decode",
          message:
            "The release catalog could not be read. Try again or check the source on GitHub.",
        }),
    ),
  );
});

const readRepositories = Effect.fn("Catalog.repositories")(function* (
  catalog: ReleaseCatalog,
) {
  const response = yield* download(indexSource);
  const index = yield* HttpClientResponse.schemaBodyJson(RepositoryIndex)(
    response,
  ).pipe(
    Effect.timeout("20 seconds"),
    Effect.mapError(
      () =>
        new CatalogError({
          stage: "decode",
          message: "The repository index could not be read.",
        }),
    ),
  );
  if (index.generatedAt !== DateTime.formatIso(catalog.generatedAt)) {
    return yield* new CatalogError({
      stage: "decode",
      message:
        "The release and repository snapshots have different dates. Reload the catalog and try again.",
    });
  }
  return buildRepositoryGraph(buildIndexedGraph(catalog), index);
});

const loadCatalog = Effect.fn("Catalog.load")(
  function* (
    session: Ref.Ref<CatalogSession | undefined>,
    scope: GraphScope,
    refresh: number,
  ) {
    const prior = yield* Ref.get(session);
    const current =
      prior?.refresh === refresh
        ? prior
        : {
            refresh,
            catalog: yield* readCatalog(),
            scopes: new Map<GraphScope, ScopeView>(),
          };
    if (current !== prior) yield* Ref.set(session, current);
    const cached = current.scopes.get(scope);
    if (cached) return cached.layout;

    const repositories =
      scope === "repositories"
        ? yield* readRepositories(current.catalog)
        : undefined;
    const graph = repositories?.graph ?? buildIndexedGraph(current.catalog);
    const components = Graph.weaklyConnectedComponents(graph);
    const clusters = yield* Effect.sync(() =>
      compareClusters(graph, components),
    ).pipe(Effect.withSpan("Catalog.clusterHierarchy"));
    const layout = yield* Effect.sync(() =>
      layoutCatalog(
        current.catalog,
        graph,
        components,
        clusters,
        scope,
        repositories?.unknown,
      ),
    ).pipe(Effect.withSpan("Catalog.forceLayout"));
    current.scopes.set(scope, {
      graph,
      layout,
      ...(repositories ? { members: repositories.members } : {}),
    });
    yield* Effect.logInfo("Catalog graph loaded").pipe(
      Effect.annotateLogs({
        scope,
        nodes: layout.summary.packages,
        links: layout.summary.links,
      }),
    );
    return layout;
  },
  Effect.trackSuccesses(successfulLoads, () => 1),
  Effect.trackErrors(failedLoads, () => 1),
  Effect.tapError((error) =>
    Effect.logWarning("Catalog load failed").pipe(
      Effect.annotateLogs({ stage: error.stage }),
    ),
  ),
);

const handlers = CatalogRpc.toLayer(
  Effect.gen(function* () {
    const session = yield* Ref.make<CatalogSession | undefined>(undefined);
    return CatalogRpc.of({
      LoadCatalog: ({ scope, refresh }) => loadCatalog(session, scope, refresh),
      InspectPackage: Effect.fn("Catalog.inspectPackage")(function* ({
        id,
        generatedAt,
        scope,
      }) {
        const current = yield* Ref.get(session);
        const view = current?.scopes.get(scope);
        if (current && view?.layout.summary.generatedAt === generatedAt) {
          const details = view.members
            ? inspectRepository(current.catalog, view.graph, view.members, id)
            : inspectPackage(current.catalog, view.graph, id);
          if (details) return details;
        }
        return yield* new CatalogError({
          stage: "inspect",
          message: "This node is unavailable in the current snapshot.",
        });
      }),
      InspectBridgeSplit: Effect.fn("Catalog.inspectBridgeSplit")(function* ({
        id,
        generatedAt,
        scope,
      }) {
        const current = yield* Ref.get(session);
        const view = current?.scopes.get(scope);
        const result =
          view?.layout.summary.generatedAt === generatedAt
            ? bridgeSplit(view.graph, id, scope)
            : undefined;
        if (result) return result;
        return yield* new CatalogError({
          stage: "inspect",
          message: "This node has no bridge split in the current snapshot.",
        });
      }),
    });
  }),
);

const endpoint = import.meta.env.VITE_OTLP_URL;
const telemetry = endpoint
  ? Otlp.layerJson({
      baseUrl: new URL(endpoint, globalThis.location.origin).href,
      resource: { serviceName: "effect-universe-explorer-worker" },
    }).pipe(Layer.provide(FetchHttpClient.layer))
  : Layer.empty;

const worker = RpcServer.layer(CatalogRpc).pipe(
  Layer.provide(handlers),
  Layer.provide(RpcServer.layerProtocolWorkerRunner),
  Layer.provide(BrowserWorkerRunner.layer),
  Layer.provide(FetchHttpClient.layer),
  Layer.provide(telemetry),
);

Effect.runFork(Layer.launch(worker));
