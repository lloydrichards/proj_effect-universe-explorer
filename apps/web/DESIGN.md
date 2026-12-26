---
name: Effect Universe Explorer HUD
description: A heads-up display for tracing package declarations in either direction.
colors:
  accent: "#89d5e4"
  on-accent: "#102329"
  consumer: "#78cdb8"
  dependency: "#b5adf0"
  ready: "#9ecd99"
  error: "#ed97a0"
  focus: "#f4d592"
  ground: "#14171c"
  panel: "#1b1f25"
  hover: "#24333c"
  line: "#323942"
  border: "#626e7d"
  ink: "#e1e6ec"
  muted: "#a1aab6"
typography:
  display:
    fontFamily: "Chakra Petch, system-ui, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Chakra Petch, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.2
  title:
    fontFamily: "Chakra Petch, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.2
  body:
    fontFamily: "system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.55
  control:
    fontFamily: "system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.4
  label:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.5
    letterSpacing: "0.08em"
  metric:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: "1.5rem"
    fontWeight: 500
    lineHeight: 1.2
rounded:
  control: "5px"
spacing:
  unit: "0.25rem"
  action-gap: "0.5rem"
  field-inset: "0.75rem"
  row-gap: "1rem"
  frame-inset: "1.5rem"
  section-inset: "2rem"
  target: "2.75rem"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
    padding: "0.5rem 1rem"
  button-secondary:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
    padding: "0.5rem 1rem"
  button-quiet:
    backgroundColor: "transparent"
    textColor: "{colors.accent}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
    padding: "0.5rem 1rem"
  button-hover:
    backgroundColor: "{colors.hover}"
    textColor: "{colors.ink}"
  button-active:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.ground}"
  button-disabled:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.muted}"
  field:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0.5rem 0.75rem"
    width: "100%"
  choice:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0.5rem 0.75rem"
    typography: "{typography.control}"
  choice-checked:
    backgroundColor: "{colors.hover}"
    textColor: "{colors.accent}"
  frame:
    backgroundColor: "{colors.panel}"
    padding: "{spacing.frame-inset}"
  navigation:
    textColor: "{colors.muted}"
  graph-key-consumer:
    textColor: "{colors.consumer}"
  graph-key-selected:
    textColor: "{colors.accent}"
  graph-key-dependency:
    textColor: "{colors.dependency}"
  metric:
    typography: "{typography.metric}"
    textColor: "{colors.ink}"
  status-ready:
    textColor: "{colors.ready}"
  status-pending:
    textColor: "{colors.accent}"
  status-empty:
    textColor: "{colors.muted}"
  status-error:
    textColor: "{colors.error}"
---

# Design System: Effect Universe Explorer HUD

## Overview

### The dependency plot

An incoming arrow starts at a consumer of the selected package. An outgoing arrow ends at a dependency it declares. The target stays still as the developer filters the view. A plain-language caption names the packages on each visible path.

This system applies to the opt-in [HUD guide](design-system.html) and its [React atoms](src/design-system/atoms.tsx). The existing Explorer SPA has its own styles. See the [integration guide](../../.docs/development/design-system.md) for setup and shadcn references.

### Visual cues

- Fine cyan brackets frame the plot. A ring and four short ticks locate the selected point.
- Diamonds and squares distinguish the two ends of a declaration.
- Short instructions sit beside controls. Package identifiers and counts use fixed-width type.

## Colors

The frontmatter records the default dark theme. Each color key maps to a `--hud-` property in [tokens.css](src/design-system/tokens.css). Read these properties from the `.hud` container so themes apply to SVG and controls together.

### Primary

Cyan marks the selected node, checked filter and primary action. Use `on-accent` for text on a solid accent fill. The pale yellow focus outline remains distinct from selection.

### Secondary

Mint marks consumers and violet marks dependencies. Green signals a ready result and rose signals an error. Pending messages use the accent with a dotted ring.

**The Direction Rule.** Point every arrow from consumer to dependency. Follow the curve with the arrowhead and pointer target. Use Flow for branching paths, Arc to separate reciprocal links and Straight for comparison. Repeat the relationship in text so it survives a change of palette.

### Neutral

Use the graphite ground behind the plot, panel behind its controls and hover for interactive feedback. Use line for dividers and the stronger border for controls. Ink carries headings and field values. Muted carries instructions and secondary labels.

### Light and forced colors

Set `data-theme="light"` on the same container to switch to white panels, deep teal selection and violet focus. In forced colors, the surface becomes `Canvas`, selection and dependencies share `LinkText`, and focus uses `Highlight`. Keep the selected radio underline, node shapes and written status intact.

## Typography

Chakra Petch at weight 600 distinguishes the page title, section headings and specimen titles. System sans keeps instructions and controls familiar. Limit explanatory paragraphs to 68ch.

JetBrains Mono sets graph labels, code and metrics. Use uppercase and wide tracking for metric labels. Keep package names and version ranges in their original case. Tabular numerals align changing values.

## Layout

Build spacing from a quarter rem. Keep one unit between a field and its label, two between related actions, and four between adjacent fields. Give controls a minimum height of 2.75rem (44px at a 16px root).

The guide centers a 70rem column with gutters that scale from 1rem to 4rem. Specimens divide available width 2:3 between guidance and examples, with an 8% gap.

| Maximum width | Guide behavior                                                                                                                     |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| 62rem         | Navigation wraps under the masthead. Swatches move from five columns to three.                                                     |
| 52rem         | Specimens stack. The graph reads from top to bottom with consumers above the selection.                                            |
| 38rem         | Fields stack, swatches form two columns and filters take the full row. The page title drops to 1.5rem and the frame inset to 1rem. |

## Elevation & Depth

Panels use a small tonal step and thin rules without shadows. The introductory diagram uses a 2rem grid. The interactive graph uses faint dots at 24px intervals. Filtering fades the other direction to 14% opacity and leaves the positions fixed. Control fills, borders and graph opacity transition over 160ms. Reduced motion makes these changes immediate.

## Shapes

Controls have a 5px radius. A `Frame` has square corners and two cyan brackets at top left and bottom right. Keep the graph symbols in sync with the legend, including the ring and center dot for selection, diamond for consumer and square for dependency.

## Density

The [interactive guide](design-system.html#graph/dense) compares the same store declaration in two sample networks. At normal zoom, label the selected package and its direct neighbors. In the dense view, show the selected name and the other end of the traced link when space allows. Keep names on neutral backplates and make both full identifiers available in the declaration strip. Draw background links first, then the direct neighborhood and selection. See the [SVG rules](../../.docs/development/explorer-graph.md) for measurements.

## Components

### Buttons and navigation

Use `Button` with `variant="primary"` for the main action, the default secondary style for a companion action and `quiet` for Reset. Set `type="submit"` explicitly for form submission. Hover brings up an accent border, pressing reverses ink and ground, and disabled buttons recede. Keyboard focus draws a 2px outline with a 3px offset.

The guide's navigation uses ordinary section links. Their muted text turns cyan and gains an underline on hover.

### Fields and filters

- `SearchField` and `SelectField` keep a visible label above the value. Set `aria-invalid="true"` to mark an invalid field with the error border.
- `Slider` pairs its numeric value with a unit in both the readout and `aria-valuetext`. When a `Checkbox` makes a setting irrelevant, disable the slider and preserve its value.
- `ChoiceGroup` uses native radios to filter a single view. Tab into the group and use arrow keys to switch. The checked option uses a tinted surface with a cyan outline and label. Keep solid cyan fills for primary actions.

### Readouts and relationships

- Put `Metric` inside a description list (`<dl>`). Keep the scope close to the count and say whether a filter changes the total.
- `Status` pairs a marker with text. Use `ready` for completed matches and `pending` while the catalog loads. Wrap changing messages in a persistent `role="status"` region. Include a recovery action when a refresh fails.
- Put `GraphKey` labels alongside the plot in a `Frame`. The [sample diagram](src/design-system/relationship.tsx) updates a polite live caption when the filter changes.

## Do's and Don'ts

- **Do** give each task one primary action.
- **Do** label example data and state what each count measures.
- **Do** check the selected filter and link direction with forced colors enabled.
- **Don't** rely on color alone to distinguish a consumer from a dependency.
- **Don't** move the graph when a filter only changes emphasis.
- **Don't** clear a usable snapshot when a refresh fails.
