import * as BrowserWorker from "@effect/platform-browser/BrowserWorker";
import { Layer } from "effect";
import { AtomRpc } from "effect/reactivity";
import { RpcClient } from "effect/rpc";
import { CatalogRpc } from "./protocol";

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

export const catalogSummary = CatalogClient.query("LoadCatalog", undefined);
