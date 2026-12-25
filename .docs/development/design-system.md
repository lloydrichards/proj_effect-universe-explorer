# Explorer design system

Run `bun run dev` from the workspace root and open the [interactive guide](http://127.0.0.1:3000/design-system.html). Filter the sample graph by direction, switch themes and expand **React example** beneath a control. The examples run locally without a catalog, worker or network connection to upstream.

Start with [product context](../../apps/web/PRODUCT.md) for the audience and graph semantics, then [visual guidelines](../../apps/web/DESIGN.md) for the HUD system. The [Explorer plan](explorer.md) defines what each lens measures.

## Use the kit

Open the [interactive graph guide](http://127.0.0.1:3000/design-system.html#graph) and read the [SVG and D3 implementation guide](explorer-graph.md) for node and edge roles, input and motion.

Try the [330-package density example](http://127.0.0.1:3000/design-system.html#graph/dense) to check label visibility and edge emphasis. Use the same mint consumer diamonds, cyan selection and violet dependency squares in the workspace.

For full-screen compositions, open [Layouts](http://127.0.0.1:3000/design-system.html#layouts/floating). The [layout guide](explorer-layouts.md) covers the SPA hierarchy, inspector states, camera behavior and the five reusable layout slots.

The standalone [HTML entry](../../apps/web/design-system.html) loads [guide.tsx](../../apps/web/src/design-system/guide.tsx) during development. The production build starts at `index.html` and omits this guide. Leave the SPA entry and global stylesheet alone when adding specimens.

Import [the primitives](../../apps/web/src/design-system/atoms.tsx) from a sibling directory under `src`. The module imports its [component styles](../../apps/web/src/design-system/atoms.css) and [tokens](../../apps/web/src/design-system/tokens.css). Apply `className="hud"` to an ancestor. Dark is the default. Add `data-theme="light"` to the same ancestor for light. Keep `guide.css` and the sample graph local to the guide.

```tsx
import { Button, GraphKey, Metric } from "../design-system/atoms";

export function ConsumerSummary({
  count,
  onCenter,
}: {
  count: number;
  onCenter: () => void;
}) {
  return (
    <section className="hud" aria-label="Consumer summary">
      <GraphKey kind="consumer">Incoming declaration</GraphKey>
      <dl>
        <Metric label="Direct indexed consumers" value={count} />
      </dl>
      <Button variant="primary" onClick={onCenter}>
        Center selected package
      </Button>
    </section>
  );
}
```

### Choose a component

| Component     | Use in the Explorer                                                      | Behavior the caller owns                                                                                                                            |
| ------------- | ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Button`      | Primary for the next action, secondary for alternatives, quiet for reset | Defaults to `type="button"`. Set `type="submit"` deliberately. Disable duplicate requests while loading.                                            |
| `SearchField` | Package or repository query with a visible label                         | Ranking, results, keyboard navigation, focus return and match announcements. Escape closes results before it clears map selection.                  |
| `SelectField` | Graph scope or force preset                                              | Supply native options. Keep the visible scope tied to the displayed snapshot during a load.                                                         |
| `Checkbox`    | Show core links, pin core or exclude core links                          | Explain what changes in the model. Hiding links may leave their forces active.                                                                      |
| `Slider`      | Repulsion, spacing or core pull                                          | Pass a numeric value, limits, step and optional unit. Read `currentTarget.valueAsNumber`. Preserve the prior setting while disabled.                |
| `ChoiceGroup` | Mutually exclusive filters in one view                                   | Provide unique string options, one selected value and an accessible group label. Use the existing lens tabs for tab panels.                         |
| `Metric`      | Label and value in a definition list                                     | Wrap in `dl`. Format counts and distinguish missing data from zero.                                                                                 |
| `Status`      | Pending, ready, empty or error text                                      | Place changing text in a stable `role="status"` region. Reserve `role="alert"` for failures needing immediate attention. Include a recovery action. |
| `GraphKey`    | Consumer, selected package or dependency legend                          | Supply readable text. Match the legend to actual marks and provide the full relationship list outside the drawing.                                  |
| `Frame`       | A single bounded plot or inspector                                       | Add a named figure or section and its heading. Keep focus outlines and popovers clear of the corners.                                               |

### Preserve meaning during future adoption

- **Search and inspection** — Keep identifiers and version ranges copyable. For a declaration show the consumer, declaring release, kind, range and target. Keep outside-index entries visible as text.
- **Map and canvas** — Read computed tokens from the themed ancestor when the theme changes. Map incoming to `--hud-consumer`, outgoing to `--hud-dependency` and selected to `--hud-accent`. The inspector lists all direct consumers even when arrows are sampled. Keep cluster membership separate from direction. A categorical cluster palette remains a future integration decision.
- **Empty and failed loads** — Distinguish an empty search, zero direct consumers and a failed refresh. On refresh failure identify the displayed snapshot, keep its UTC date visible and offer Retry.
- **Fonts** — The [local Latin subsets and licenses](../../apps/web/src/design-system/fonts/) come from Fontsource packages `@fontsource/chakra-petch` and `@fontsource-variable/jetbrains-mono` version 5.3.1. Retain their license files when redistributing. Fallback stacks handle other scripts.

## Registry shortlist

The [HUD / Sci-Fi FUI reference](https://www.uistyleguide.com/style/hud-scifi-fui) informs the hairlines, plot grid and corner brackets. Keep the drawing surface quiet while developers read long identifiers. Avoid scanning overlays, glow on body text and synthetic telemetry.

| Source                                             | Inspect                                                                                                                                                                                 | Decision                                                                                                                                                                     |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [The Gridcn](https://thegridcn.com/components)     | [HUD Corner Frame](https://thegridcn.com/r/hud-corner-frame.json) and [HUD Frame](https://thegridcn.com/r/hud-frame.json)                                                               | Closest visual fit. Study how the corner marks frame a region. Keep the local CSS frame and avoid requiring a [theme preset](https://thegridcn.com/docs/install).            |
| [SCIFICN/UI](https://github.com/baxy5/scificn-ui)  | [Panel](https://scificn.dev/r/panel.json), badge and alert variants                                                                                                                     | Useful reference for hierarchy and state labels. The panel declares the registry utility `utils`. The library expects global styles and Tailwind. Use as visual inspiration. |
| [shadcn/ui](https://ui.shadcn.com/docs/components) | [Native Select](https://ui.shadcn.com/docs/components/native-select), [Combobox](https://ui.shadcn.com/docs/components/combobox) and [Tabs](https://ui.shadcn.com/docs/components/tabs) | Start here when a new interaction needs composite keyboard behavior. Compare focus and dismissal behavior against the Explorer before adopting a dependency.                 |

The kit uses the existing React and Effect dependencies. No registry code, preset, Tailwind configuration or global reset was installed. The [shadcn CLI](https://ui.shadcn.com/docs/cli#view) can inspect items by URL without a namespace setup. Run these in a scratch directory.

```sh
bunx shadcn@latest view https://thegridcn.com/r/hud-corner-frame.json
bunx shadcn@latest view https://thegridcn.com/r/hud-frame.json
bunx shadcn@latest view https://scificn.dev/r/panel.json
```

Before copying code, check the source license, imports, transitive registry items, file targets, CSS and aliases. For an installation trial, use a disposable shadcn project and review `add --dry-run` there. Keep only behavior that earns its dependency cost and map its visual roles to the existing tokens.

## Verify changes

1. Run `bun run check`, `bun run test` and `bun run build` from the workspace root.
2. In the guide, switch themes, navigate the direction group with arrow keys and check that the caption follows. Verify marker shapes and readable labels with forced colors. Reduced motion should remove transitions.
3. Search for `store`, press Enter, clear selection and search for `missing`. Change scope and verify the query resets. Move core pull with the keyboard. Toggle project links twice and check that the value survives.
4. At narrow widths and 200% zoom, open every example. Keep controls, code and long identifiers within the document. Recheck the production build for unintended guide imports.
