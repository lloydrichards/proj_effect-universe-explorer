# Explorer SPA

- `src/catalog/protocol.ts` defines the worker RPC and upstream source.
- `src/catalog/catalog.worker.ts` owns catalog I/O, decoding, graph work and telemetry.
- `src/catalog/graph.ts` builds the indexed package projection. `src/catalog/repositories.ts` builds the repository projection.
- `src/catalog/layout.ts` computes and packs the starting component layouts.
- `src/explorer/` owns search, the inspector, canvas painting and the D3 zoom transform. The force-motion worker retunes the layout as controls change.

Run `bun run dev` from this directory, or use the commands in the [project README](../../README.md).

## Design system

Open the [interactive graph guide](http://127.0.0.1:3000/design-system.html#graph) and read the [SVG and D3 implementation guide](../../.docs/development/explorer-graph.md) for node and edge roles, input and motion.

Try the [floating canvas and expandable inspector](http://127.0.0.1:3000/design-system.html#layouts/floating) and read the [SPA hierarchy recommendations](../../.docs/development/explorer-layouts.md).

Open the [interactive guide](http://127.0.0.1:3000/design-system.html) during development. It runs independently of the Explorer with sample data. See [product context](PRODUCT.md), [visual guidelines](DESIGN.md) and the [component and registry guide](../../.docs/development/design-system.md).
