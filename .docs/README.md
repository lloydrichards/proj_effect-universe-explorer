# Project guides

For installation and package locations, see the [project README](../README.md).

For version-matched Effect APIs and coding conventions, see [Effect guidance](agents/effect-guidance.md).

## Commands

Run commands from the project root unless noted. For package-specific commands, see each workspace README.

| Command              | Purpose                                               |
| -------------------- | ----------------------------------------------------- |
| `bun run check`      | Check workspace types and run the configured linter   |
| `bun run build`      | Build workspaces that define a `build` script         |
| `bun run type-check` | Check workspace TypeScript                            |
| `bun run lint`       | Lint source files                                     |
| `bun run format`     | Format files                                          |
| `bun run test`       | Run tests from a package that defines a `test` script |

## Guides

Run `rg --files .docs` from the workspace root to find project guides. You can edit the link labels and descriptions. Keep the Guides heading and link destinations so `stack-effect add` can find the entries.

- [Explorer plan](development/explorer.md) — Data contract, graph decisions, and implementation order.
- [Explorer design system](development/design-system.md) — Preview the HUD components, compose controls and evaluate shadcn registries.
- [Graph style guide](development/explorer-graph.md) — Draw SVG nodes and arrows, apply D3 forces and verify graph interactions.
- [Explorer layouts](development/explorer-layouts.md) — Try the floating canvas, expand the inspector and review the SPA control map.
- [Telemetry](development/telemetry.md) — Inspect traces, metrics, and logs with the tools installed in this project.
- [Testing](agents/testing.md) — Set up and run Vitest tests in a package.
