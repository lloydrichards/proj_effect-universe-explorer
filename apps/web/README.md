# Explorer SPA

- `src/catalog/protocol.ts` defines the worker RPC and upstream source.
- `src/catalog/catalog.worker.ts` owns catalog I/O, decoding, graph work and telemetry.
- `src/catalog/graph.ts` builds the indexed package projection. `src/catalog/repositories.ts` builds the repository projection.
- `src/catalog/layout.ts` computes and packs the starting component layouts.
- `src/explorer/` owns search, the inspector, canvas painting and the D3 zoom transform. The force-motion worker retunes the layout as controls change.

Run `bun run dev` from this directory, or use the commands in the [project README](../../README.md).
