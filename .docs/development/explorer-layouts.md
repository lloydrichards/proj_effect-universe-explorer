# How to structure the Explorer

Run `bun run dev` from the workspace root and open the [floating prototype](http://127.0.0.1:3000/design-system.html#layouts/floating). **Use one canvas and one inspector.** Trace a link in the side panel. Choose **Expand** to compare release ranges in a [wide inspector](http://127.0.0.1:3000/design-system.html#layouts/split). **Collapse** returns to the side panel with the same selection.

## Try a change review

1. Start at `@demo/store`. In **Consumers**, open the additional declaration for `@demo/api`. Three consumers account for four declarations.
2. Zoom in and drag the map. Choose **Expand** and scroll the inspector. API 1.7.0 declares `^2.0.0` and 1.8.2 declares `^2.3.0`. The release belongs to the consumer in both rows.
3. Follow `@demo/api`. Its dependency list includes `external-lib` outside the index. Choose **Center** to bring the selected node into view at the current zoom.
4. Close the inspector with **×**. The selection survives. Reopen it with **Inspect**, then try **Clear selection**.
5. Switch to **Repositories** and find `demo/web`. Open **Repository packages**. Use the package pair under a declaration to trace its origin.
6. Switch back to **Indexed packages**. With `@demo/store` selected, choose **Bridges** and **Preview split**. This previews the effect of removing a bridge. **Restore graph** ends that preview. The inspector can expand or collapse in either state.

## Place controls by task

| Area             | Control                                    | Responsibility                                                                                                                                                                                 |
| ---------------- | ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Header           | Scope                                      | Switch between Indexed packages and Repositories. Keep the active scope visible during reload.                                                                                                 |
| Header → Catalog | Snapshot, totals, source, Reload and Retry | Show link, component, isolation and release counts. Include unresolved identities for repositories. Keep the last valid graph if refresh fails.                                                |
| Upper left       | Search                                     | Find a package or repository in the active scope. Anchor results to the field. Enter chooses the first match. Arrow Down moves into the list.                                                  |
| Lower center     | Dependencies, Clusters, Bridges, Consumers | Change the analytical question while keeping the map mounted. Keep a short explanation by the search field.                                                                                    |
| Header → Legend  | Direction, markers, sizes and navigation   | Explain the current lens. Arrows run from consumer to dependency. Pair colors with shapes and text.                                                                                            |
| Header → Layout  | Edge style, force and lens controls        | Change paths without moving nodes. Put settings in a scrollable panel. Disable controls whose effects the current lens excludes.                                                               |
| Lower left       | Zoom out, zoom in, Fit                     | Show scale. Fit uses the area left by the open panels. Drag or use arrow keys on the focused map to pan. Scroll or pinch to zoom.                                                              |
| Header → Inspect | Show or hide evidence                      | Keep selection independent from panel visibility. Keep Center, Expand or Collapse, and Hide in the inspector header.                                                                           |
| Inspector body   | Evidence                                   | Put the selected name first. Group links by direction, reveal extra declarations on demand and expose all rows on expansion. Retain non-interactive outside-index names, pagination and Retry. |
| Lower right      | Clear selection                            | Clear node, group and split preview together. Return to the current lens overview.                                                                                                             |

The guide back arrow, simulated failure actions, sample labels and layout comparison links belong to the prototype. **Catalog** also links to the [docked index](http://127.0.0.1:3000/design-system.html#layouts/docked) for list-first tasks. Keep that comparison out of the proposed SPA navigation.

### Match the controls to the lens

| Lens         | Inspector                                                                                               | Layout                                                                                                                                     |
| ------------ | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Dependencies | Incoming consumers and outgoing dependencies with kind, declaring release and range                     | Repulsion, core pull, pin core, show core links and dependency weighting                                                                   |
| Consumers    | Ranked targets before selection, then direct consumers first. Explain sampling when arrows are capped.  | Same as Dependencies                                                                                                                       |
| Clusters     | Group membership, internal and boundary counts, group highlighting and a shortcut to edit settings      | Add group spacing, depth, full network or project links, and equal or kind-weighted pairs. Project links disable core pull and core links. |
| Bridges      | Candidates ranked by separation, piece count, detached nodes, Preview split, View map and Restore graph | Map, Spread bridges or Impact bands, dependency springs, spacing, link pull, repulsion and pin core. Split preview uses group spacing.     |

## Keep the map still

- **Size the canvas from the viewport.** Give it a stable containing block beneath the header. Position the inspector, tools and search results above it. Reserve fixed anchor positions for the toolbar and camera. Let long panels scroll inside their own bounds.
- **Separate initial framing from overlay geometry.** Choose a starting frame that gives the default inspector room. Observe only the stable map bounds. Opening, closing or expanding a panel must never cause a resize, simulation restart, fit, recenter or zoom change.
- **Move the camera on request.** A panel can cover a node. Center brings one node into the visible area without changing scale. Fit recomputes the visible area and frames the graph. Recalculate that area when the user invokes the command. Keep camera memory by scope and snapshot in the SPA.
- **Use one sheet on small screens.** Below 58rem, show evidence below the visible map. Expand vertically and retain labeled rows. A tool panel temporarily covers the sheet. Closing the tool restores the inspector. On desktop a tool and the compact inspector can coexist.
- **Preserve context.** Escape dismisses search results or a tool first, then collapses the expanded inspector, then clears selection. Opening a tool moves focus to its close button. Closing a tool or hiding the inspector returns focus to its header control. Tab skips obscured map nodes. Search still reaches every node. A link in the inspector moves focus to the new heading.

## Implementation boundary

[LayoutExamples](../../apps/web/src/design-system/layouts.tsx) coordinates the prototype. [ExplorerLayout](../../apps/web/src/design-system/layout-parts.tsx) places five slots with [CSS](../../apps/web/src/design-system/layouts.css). Keep the same map instance mounted across both inspector sizes.

| Slot        | Guide implementation                                                                   | Future SPA owner                                                   |
| ----------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `finder`    | Scope-aware finder                                                                     | PackageSearch                                                      |
| `tools`     | Lens toolbar                                                                           | LensTabs                                                           |
| `canvas`    | [Sample map](../../apps/web/src/design-system/sample-map.tsx) and Clear                | GraphCanvas, D3 camera and hit testing                             |
| `panel`     | [Catalog, Legend and Layout](../../apps/web/src/design-system/workspace-tools.tsx)     | App snapshot state, map legend, ForcePanel and cluster settings    |
| `inspector` | [Compact and expanded evidence](../../apps/web/src/design-system/sample-inspector.tsx) | PackageInspector, ClusterPanel, bridge preview and detail requests |

The [local fixture](../../apps/web/src/design-system/sample-graph.ts) has 15 packages, 16 releases and 13 repositories. It uses the Explorer’s graph, repository, inspection and bridge helpers. The [D3 force layout](../../apps/web/src/design-system/sample-layout.ts) uses illustrative anchors and cluster memberships. See the [graph style guide](explorer-graph.md) for shared SVG marks, camera behavior and motion. Refresh and failure previews are local. The guide makes no live catalog requests and runs no production workers.

Before adoption, test a long scoped name, an empty consumer list, a high-degree target and a scope switch during loading. After panning and zooming, record node centers, scale and toolbar bounds. Toggle each panel and switch between inspector sizes. All recorded positions should stay fixed. Repeat with keyboard and touch, then verify Center and Fit with panels open. See the [graph contract](explorer.md) and [component guide](design-system.md).
