# Explorer SPA

- `src/catalog/protocol.ts` defines the worker RPC and upstream source.
- `src/catalog/catalog.worker.ts` owns catalog I/O, decoding, graph work and telemetry.
- `src/catalog/graph.ts` builds and summarizes the indexed dependency projection.
- `src/app.tsx` renders the worker result and manages reload and retry.

Run `bun run dev` from this directory, or use the commands in the [project README](../../README.md).
