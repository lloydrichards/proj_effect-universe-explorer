/// <reference lib="webworker" />

import * as BrowserWorkerRunner from "@effect/platform-browser/BrowserWorkerRunner";
import { Effect, Layer, Metric } from "effect";
import { FetchHttpClient, HttpClient, HttpClientResponse } from "effect/http";
import { Otlp } from "effect/observability";
import { RpcServer } from "effect/rpc";
import { buildIndexedGraph, ReleaseCatalog, summarizeCatalog } from "./graph";
import { CatalogError, CatalogRpc, releaseSource } from "./protocol";

const loads = Metric.counter("explorer.catalog.loads", { incremental: true });
const successfulLoads = Metric.withAttributes(loads, { outcome: "success" });
const failedLoads = Metric.withAttributes(loads, { outcome: "failure" });

const download = Effect.fn("Catalog.download")(function* () {
  const client = yield* HttpClient.HttpClient;
  return yield* client.get(releaseSource).pipe(
    Effect.flatMap(HttpClientResponse.filterStatusOk),
    Effect.timeout("20 seconds"),
    Effect.provideService(HttpClient.TracerPropagationEnabled, false),
    Effect.mapError(
      () =>
        new CatalogError({
          stage: "download",
          message: "Could not download the release catalog from GitHub.",
        }),
    ),
  );
});

const loadCatalog = Effect.fn("Catalog.load")(
  function* () {
    const response = yield* download();
    const catalog = yield* HttpClientResponse.schemaBodyJson(ReleaseCatalog)(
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
      Effect.withSpan("Catalog.decode"),
    );
    const summary = yield* Effect.sync(() =>
      summarizeCatalog(catalog, buildIndexedGraph(catalog)),
    ).pipe(Effect.withSpan("Catalog.buildIndexedGraph"));
    yield* Effect.logInfo("Catalog snapshot loaded").pipe(
      Effect.annotateLogs({
        packages: summary.packages,
        links: summary.links,
      }),
    );
    return summary;
  },
  Effect.trackSuccesses(successfulLoads, () => 1),
  Effect.trackErrors(failedLoads, () => 1),
  Effect.tapError((error) =>
    Effect.logWarning("Catalog load failed").pipe(
      Effect.annotateLogs({ stage: error.stage }),
    ),
  ),
);

const endpoint = import.meta.env.VITE_OTLP_URL;
const telemetry = endpoint
  ? Otlp.layerJson({
      baseUrl: new URL(endpoint, globalThis.location.origin).href,
      resource: { serviceName: "effect-universe-explorer-worker" },
    }).pipe(Layer.provide(FetchHttpClient.layer))
  : Layer.empty;

const worker = RpcServer.layer(CatalogRpc).pipe(
  Layer.provide(
    CatalogRpc.toLayer(CatalogRpc.of({ LoadCatalog: loadCatalog })),
  ),
  Layer.provide(RpcServer.layerProtocolWorkerRunner),
  Layer.provide(BrowserWorkerRunner.layer),
  Layer.provide(FetchHttpClient.layer),
  Layer.provide(telemetry),
);

Effect.runFork(Layer.launch(worker));
