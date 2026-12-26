# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Effect developers tracing dependencies and assessing changes are the primary audience. They need to find direct consumers and inspect declared ranges before deciding what to investigate.

## Product Purpose

Effect Universe Explorer helps people answer three questions. What does a package declare? Who depends on it? Which projects connect otherwise separate groups? A useful answer can be traced back to a release and a declared range.

## Positioning

The Explorer combines two projections of a public release catalog with a map and an inspector. It distinguishes declared dependencies from observed runtime use. A direct consumer count describes the index. It cannot establish download volume or compatibility.

## Operating Context

Find a package or repository by name or on the map. Select it to inspect links in place. Center explicitly, or clear with Escape, empty map space or Clear selection. Compare Dependencies, Clusters, Bridges and Consumers while keeping your place. Each scope remembers its camera.

## Capabilities and Constraints

- A browser worker fetches and projects the catalog. Reload can fail while an earlier snapshot is still visible.
- Directed links run from consumer to dependency. Preserve the declaring version, dependency kind and range, including declarations outside the map.
- Indexed packages includes Effect core. Repositories groups known GitHub identities. State how many identities are unresolved. Keep the source and UTC snapshot date available.
- Bridges excludes shared core links. Hiding core links in the overview can leave their layout forces active. Explain each difference where the setting is used.
- A map can sample arrows. The inspector carries the complete direct list.

## Brand Commitments

Retain the name Effect Universe Explorer and the graph vocabulary above. The requested direction for the new design system is [HUD / Sci-Fi FUI](https://www.uistyleguide.com/style/hud-scifi-fui). The existing SPA has its own styling until integration.

## Evidence on Hand

Use the [graph contract](../../.docs/development/explorer.md), [upstream release catalog](https://github.com/jpowersdev/effect-universe/blob/main/data/releases.json), and [test fixtures](test/graph.test.ts). Label examples and distinguish snapshot counts from current upstream values.

## Product Principles

- Keep selection independent of camera movement.
- Name the scope and measurement before comparing counts.
- Make every relationship inspectable in text.
- Distinguish layout experiments from changes to the underlying evidence.

## Accessibility & Inclusion

Preserve keyboard search and lens navigation, reduced motion, forced colors and equivalent ways to inspect relationships without relying on canvas color.
