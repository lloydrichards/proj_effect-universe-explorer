---
version: 1
slug: "src-design-system-graph-guide-tsx"
primary_target: "src/design-system/graph-guide.tsx"
related_targets: ["src/design-system/graph.css","src/design-system/graph-marks.tsx","src/design-system/sample-map.tsx","src/design-system/sample-layout.ts"]
---

# Graph style guide

Read mode within the Explorer design system. Demonstrate the drawing rules with the same SVG marks and D3 force layout used in the floating prototype. Use sample data and keep the production SPA intact.

## Direction contract

THESIS — Make a dependency legible from arrowhead to declaring release.

OWN-WORLD — Keep the HUD frame, type and grid. Diamonds send mint arrows into a cyan target. Violet squares receive arrows from it. Neutral circles retain the surrounding network. In dense graphs, keep labels on the traced link when space allows.

STORY — Inspect a declaration, select a neighbor, isolate one direction, pan across fixed nodes, then change force spacing. Compare the same marks in the floating workspace.

FIRST VIEWPORT — Lead with a working graph, selection and direction controls, and a readable example of evidence. Follow with SVG specimens, input and motion rules.

FORM — seed: none (pinned). Extend the incumbent guide in code.

## Motion

Let the user change spacing to see the graph settle once. Keep edges attached during interpolation. Selection and filtering only change emphasis. Pan from any target. Never run the simulation during idle time. Limit synchronous solving to the guide fixtures and skip interpolation with reduced motion.
