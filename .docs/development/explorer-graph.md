# Graph style guide

Run `bun run dev` and open the [interactive graph guide](http://127.0.0.1:3000/design-system.html#graph). It shares SVG marks, camera behavior and D3 force layout with the [floating workspace](http://127.0.0.1:3000/design-system.html#layouts/floating). The production Explorer still has its own canvas and worker.
![Graph guide with mint incoming links and violet outgoing links for the selected store](images/explorer-graph.png)


**Read an arrow from the declaring package to its dependency.** Choose `@demo/store`, select **Consumers** and step to the link from `@demo/api`. Two releases of the API declare different ranges for the store. Both declarations belong to one directed link and count as one direct consumer. Select `@demo/api` and choose **Dependencies**. The same arrow now appears violet. Its direction and release evidence stay the same.

## Choose an edge style

Use the style buttons above the diagram or open **Layout → Edge style** in the floating workspace. The choice follows you between examples until you reload. Changing it redraws the links in place and preserves the current declaration. Try the same style in the dense sample before judging crossings.

| Style          | When to use it                                                                      | [D3 curve](https://d3js.org/d3-shape/curve)                                                                                              |
| -------------- | ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Flow (default) | Follow branches into and out of a package. Aligned endpoints stay straight.         | `curveBumpX` gives links horizontal tangents. The vertical introduction uses `curveBumpY`. Keep the axis fixed during force transitions. |
| Arc            | Separate two declarations running in opposite directions between the same packages. | `curveNatural` passes through a midpoint offset perpendicular to the directed link by 10.5% of its trimmed span, capped at 28 px.        |
| Straight       | Compare the direct distance between endpoints. Opposing links can overlap.          | A two-point line uses D3’s default linear interpolation.                                                                                 |

[edgePath](../../apps/web/src/design-system/edge-path.ts) takes screen coordinates and endpoint clearances. Use the same path for paint and hit testing. Keep curvature independent of version count, link kind and spring strength.

## Compare density

Switch on [Dense sample](http://127.0.0.1:3000/design-system.html#graph/dense) to compare 15 and 330 synthetic packages. The additional families attach to surrounding packages and leave the initial store evidence intact. The count below the diagram includes hidden core links.

At overview zoom, use small dots and a single SVG path for background links. Draw the selected neighborhood on top. Keep the selected label and reveal the other end of the current declaration when the two marks are more than 72 screen pixels apart. Keep the source, target and ranges readable in the declaration strip at every zoom. The dense fixture uses shorter springs, smaller collision radii and 48 ticks. Treat it as a readability check. Measure a live catalog separately before choosing a renderer.

## Node and edge vocabulary

Draw at screen size using [NodeMark and EdgeMark](../../apps/web/src/design-system/graph-marks.tsx) inside a themed `.hud` ancestor. The [graph styles](../../apps/web/src/design-system/graph.css) read the existing [HUD tokens](../../apps/web/src/design-system/tokens.css). Keep the relationship, shape and text together when changing themes.

| Meaning    | SVG mark                                                | Color                                        | Relationship to the selection                                 |
| ---------- | ------------------------------------------------------- | -------------------------------------------- | ------------------------------------------------------------- |
| Context    | Single 3.5 px radius dot                                | `--hud-border` mixed with `--hud-dependency` | Surrounding network or a direction outside the current filter |
| Consumer   | 9 px mint square rotated 45°                            | `--hud-consumer`                             | Declares the selection                                        |
| Selected   | 10 px radius cyan ring, center dot and four short ticks | `--hud-accent`                               | Current package or repository                                 |
| Dependency | 9 px upright violet square                              | `--hud-dependency`                           | Declared by the selection                                     |

- **Draw edges first.** Trim the shaft at each endpoint. Keep a single forward arrowhead on a highlighted link. Measure 40% of the incoming path length or 60% of the outgoing path length. Orient the arrow along the tangent by sampling one pixel on either side with `getPointAtLength`. Suppress the arrowhead on shafts of 18 px or less.
- **Reserve width for emphasis.** Context uses 0.8 px, direct links 1.35 px and the link being read 2 px. The dense overview batches background links at 0.7 px. The 18 px transparent stroke in the guide gives the pointer a wider target. Previous and Next offer equivalent access. Line width carries no version count, popularity or spring strength.
- **Layer lens evidence.** In Clusters, use a 5 px dash and 5 px gap across groups. Keep direction and color independent of that pattern. In Bridges, add a dotted ring. In Consumers, show direct counts and highlight incoming arrows. The fixture uses fixed role sizes. Retain the production [overview size bands](../../apps/web/src/explorer/overview-size.ts) for catalog-scale counts.
- **Respect exclusions.** Hidden core links still influence positioning and appear for direct inspection. Bridges and project-only clusters exclude core springs. Outside-index declarations remain in the inspector without fabricated map targets.

## Compose SVG with D3

```tsx
import { edgePath } from "./edge-path";
import { EdgeMark, NodeMark } from "./graph-marks";

<svg viewBox="0 0 240 96" role="img" aria-label="API declares Store">
  <EdgeMark
    role="consumer"
    path={edgePath("Flow", [30, 24], [202, 72], 8, 12)}
  />
  <g transform="translate(30 24)">
    <NodeMark role="consumer" />
  </g>
  <g transform="translate(202 72)">
    <NodeMark role="selected" />
  </g>
</svg>;
```

For a live diagram, keep four responsibilities separate.

1. **Projection.** Keep stable node IDs and directed `from` and `to` IDs in the evidence model. Use [visibleEdges, edgeRole and nodeRole](../../apps/web/src/design-system/sample-layout.ts) for paint decisions. Reversing a spring for layout must never reverse a declaration.
2. **Positions.** Give D3 mutable copies of points and springs. The sample uses repeatable anchors, link distance 175, collision radius 54, charge proportional to repulsion, and 90 synchronous ticks on a stopped simulation. The small [fixture](../../apps/web/src/design-system/sample-graph.ts) has 15 packages. These values demonstrate layout controls. Keep full-catalog solving in the worker.
3. **Camera.** [SampleMap](../../apps/web/src/design-system/sample-map.tsx) owns D3 zoom, pan and per-scope memory. Project world coordinates to pixels once for the current frame. Scale the distances between points and keep labels, targets and line weights in screen pixels. Only Fit and Center should reframe around panels.
4. **Paint.** React renders one SVG from each set of positions. Key groups by node ID and links by directed pair. Recompute shafts and arrowheads from the same frame as the nodes. The full-catalog renderer can consume these visual rules without allocating thousands of focusable DOM elements.

## Interaction contract

| Input                                           | Result                                                                                                                                            |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hover or focus a node                           | Reveal the name and show a focus outline. Keep position, selection and zoom fixed.                                                                |
| Click, tap, Enter or Space                      | Select the node and update its neighborhood. The guide keeps one selection. The workspace also allows clearing.                                   |
| Point to or tap a highlighted edge in the guide | Show the source package, dependency and each declaring version, kind and range. Step through the same links with Previous and Next.               |
| Drag from a node or open space                  | Pan all nodes by the same screen delta. Use a 4 px mouse drag threshold to distinguish a click. Never write a dragged package position or pin it. |
| Arrow keys on the map                           | Pan in 40 px steps. Keep the keys available for native form controls when those have focus.                                                       |
| Wheel, pinch or zoom controls                   | Zoom from 20% to 400%. Fit restores the graph to the available area. Center preserves scale.                                                      |
| Open or expand the inspector                    | Keep the camera and node coordinates. Skip obscured targets in the tab order. Use search to reach any node.                                       |

In the standard view the invisible node target stays 44 × 44 px. In the dense overview, closely spaced marks use smaller hit areas. The full-size package menu reaches every point, and the link buttons step through every direct declaration without precise pointing. Compact marks scale to 72%. When space runs short, keep the selected name, then direct neighbor labels, then context. The package picker, search and inspector retain full names.

## Motion contract

| Trigger                                         | Behavior                                                                                                                                                                                                   |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pointer movement, selection or panel visibility | Update the camera or the relevant state directly. No force solve for a highlight. No idle movement.                                                                                                        |
| Direction filter                                | Fade unrelated edges to 14% over the 160 ms HUD transition. Preserve their geometry.                                                                                                                       |
| New force result                                | [Interpolate positions](../../apps/web/src/design-system/graph-motion.ts) for 420 ms using cubic ease-out. Interrupt from the last displayed coordinates. Cancel pending frames on replacement or unmount. |
| Reduced motion                                  | Apply settled positions immediately and disable the HUD transition. The guide’s Instant layout checkbox independently disables position interpolation.                                                     |

## Verify before integration

Run `bun run check` and `bun run --cwd apps/web test`. The [graph tests](../../apps/web/test/design-graph.test.ts) cover direction, endpoint clearance, curve geometry, visibility, deterministic layouts and core pinning. Switch between Flow, Arc and Straight while zoomed in. Check that the same declaration stays active and the pointer follows the painted curve. In the interactive guide, drag from a node, switch directions and follow a declaration. Compare Spread nodes with Instant layout on and off. Repeat with reduced motion and forced colors. Check keyboard access after opening each [workspace panel](explorer-layouts.md).

Before applying the rules to the live catalog, test dense labels, reciprocal declarations, sampled arrows, long repository names, and high-degree targets. Keep complete text evidence in the inspector. See the [Explorer contract](explorer.md) for scope, clustering and bridge analysis.
