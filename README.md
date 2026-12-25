# Effect Universe Explorer

A frontend-only React SPA for exploring the Effect ecosystem's declared package dependencies. Stack Effect bootstrapped the workspace with Bun, TypeScript 7, Vite+, Effect RPC and a browser worker.

```sh
bun install --frozen-lockfile
bun run dev
```

Open [localhost:3000](http://127.0.0.1:3000). The worker fetches the [upstream release catalog](https://github.com/jpowersdev/effect-universe/blob/main/data/releases.json) on page load. Search for a package or select it on the force map to inspect dependency declarations and indexed consumers. Use **Center** to move to the selected package at the current zoom. **Clear selection**, Escape, or empty map space clears the highlight in place.

```sh
bun run check
bun run test
bun run build
bun run preview
```

Use Bun 1.4.2 and Node 24 or newer for the workspace tooling. Deploy the static output in `apps/web/dist`. See the [explorer plan](.docs/development/explorer.md) and the [local telemetry guide](.docs/development/telemetry.md).
