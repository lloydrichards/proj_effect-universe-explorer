import * as BrowserWorker from "@effect/platform-browser/BrowserWorker";
import { Layer } from "effect";
import { AtomRpc } from "effect/reactivity";
import { RpcClient } from "effect/rpc";
import { CatalogRpc, type GraphScope } from "./protocol";

class CatalogClient extends AtomRpc.Service<CatalogClient>()("CatalogClient", {
  group: CatalogRpc,
  protocol: RpcClient.layerProtocolWorker({ size: 1, concurrency: 1 }).pipe(
    Layer.provide(
      BrowserWorker.layer(
        () =>
          new Worker(new URL("./catalog.worker.ts", import.meta.url), {
            type: "module",
          }),
      ),
    ),
  ),
}) {}

export const catalogLayout = (scope: GraphScope, refresh: number) =>
  CatalogClient.query(
    "LoadCatalog",
    { scope, refresh },
    { timeToLive: "10 minutes" },
  );

export const packageDetails = (
  id: number,
  generatedAt: string,
  scope: GraphScope,
) =>
  CatalogClient.query(
    "InspectPackage",
    { id, generatedAt, scope },
    { timeToLive: "1 minute" },
  );

export const bridgeSplitDetails = (
  id: number,
  generatedAt: string,
  scope: GraphScope,
) =>
  CatalogClient.query(
    "InspectBridgeSplit",
    { id, generatedAt, scope },
    { timeToLive: "1 minute" },
  );
