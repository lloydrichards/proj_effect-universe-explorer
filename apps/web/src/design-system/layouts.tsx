import { Array as Arr, Option, String as Str } from "effect";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Button } from "./atoms";
import { ExplorerLayout, Icon, layouts, type Layout } from "./layout-parts";
import { SampleMap, type MapActions } from "./sample-map";
import { samples, lenses, type Sample, type Lens } from "./sample-graph";

import { defaultForces } from "../explorer/force-motion";
import type { GraphScope } from "../catalog/protocol";
import { initialClusters } from "./sample-layout";
import { SampleInspector } from "./sample-inspector";
import { panels, ToolPanel, type Panel } from "./workspace-tools";

export function layoutFromHash(hash: string) {
  return Option.getOrElse(
    Arr.findFirst(
      layouts,
      (layout) => hash === `#layouts/${Str.toLowerCase(layout)}`,
    ),
    () => "Floating" as const,
  );
}

type Selection = {
  graph: Sample;
  selected: number | undefined;
  onSelect: (id: number) => void;
  onOpen: () => void;
};

function Finder({ graph, selected, onSelect, onOpen }: Selection) {
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const repos = graph.scope === "repositories";
  const label = repos ? "Find a repository" : "Find a package";
  const matches = Arr.filter(graph.nodes, ({ name }) =>
    Str.includes(name, Str.toLowerCase(Str.trim(query))),
  );
  function choose(id: number) {
    onSelect(id);
    setQuery("");
    input.current?.focus();
    setOpen(false);
  }
  return (
    <search
      className="package-finder surface"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && (open || query)) {
          e.preventDefault();
          e.stopPropagation();
          input.current?.focus();
          setQuery("");
          setOpen(false);
        }
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (matches[0]) choose(matches[0].id);
        }}
      >
        <Icon name="search" />
        <input
          type="search"
          placeholder={label}
          aria-label={label}
          ref={input}
          value={query}
          onFocus={() => {
            onOpen();
            setOpen(true);
          }}
          onClick={() => setOpen(true)}
          onChange={(e) => {
            setOpen(true);
            setQuery(e.currentTarget.value);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              if (open)
                e.currentTarget
                  .closest("search")
                  ?.querySelector("button")
                  ?.focus();
              setOpen(true);
            }
          }}
        />
      </form>
      <div className="package-index" data-open={open}>
        <div role="status">
          {matches.length
            ? `${repos ? "Repositories" : "Packages"} (${matches.length})`
            : "No matches. Try “api”."}
        </div>
        {Arr.map(matches, ({ id, name }) => (
          <button
            key={id}
            type="button"
            aria-pressed={selected === id}
            onClick={() => choose(id)}
          >
            <Icon name="box" />
            {name}
          </button>
        ))}
      </div>
    </search>
  );
}

function LensTools({
  lens,
  change,
}: {
  lens: Lens;
  change: (lens: Lens) => void;
}) {
  return (
    <div className="lens-tools surface" role="group" aria-label="Graph lens">
      {Arr.map(lenses, (item) => (
        <Button
          key={item}
          aria-pressed={item === lens}
          onClick={() => change(item)}
        >
          <Icon name={item} />
          {item}
        </Button>
      ))}
    </div>
  );
}

const narrow = window.matchMedia("(max-width: 57.999rem)");
function subscribeWidth(update: () => void) {
  narrow.addEventListener("change", update);
  return () => narrow.removeEventListener("change", update);
}

export function LayoutExamples({
  layout,
  light,
}: {
  layout: Layout;
  light: boolean;
}) {
  const [scope, setScope] = useState<GraphScope>("indexed");
  const graph = samples[scope];
  const [id, setId] = useState<number | undefined>(0);
  const selected = id === undefined ? undefined : graph.nodes[id];
  const [lens, setLens] = useState<Lens>("Dependencies");
  const [forces, setForces] = useState(defaultForces);
  const [clusters, setClusters] = useState(initialClusters);
  const [preview, setPreview] = useState(false);
  const [visible, setVisible] = useState(true);
  const [panel, setPanel] = useState<Panel>();
  const map = useRef<MapActions>(null);
  const root = useRef<HTMLDivElement>(null);
  const projection = { graph, selected, lens, forces, clusters, preview };
  const expanded = layout === "Split";
  const compact = useSyncExternalStore(subscribeWidth, () => narrow.matches);
  const covered = Boolean(panel) && (compact || expanded);

  function select(next: number | undefined) {
    setId(next);
    setPreview(false);
    setPanel(undefined);
    setVisible(next !== undefined || lens !== "Dependencies");
    if (next === undefined) setClusters({ ...clusters, group: undefined });
  }
  function changeLens(next: Lens) {
    setLens(next);
    setPreview(false);
    if (next !== "Dependencies" || selected) setVisible(true);
    if (panel !== "Layout") setPanel(undefined);
  }
  function hide() {
    setVisible(false);
    root.current?.querySelector<HTMLButtonElement>("#inspect-toggle")?.focus();
  }
  function closeTool() {
    setPanel(undefined);
    root.current
      ?.querySelector<HTMLButtonElement>(
        '[aria-controls="tool-panel"][aria-expanded="true"]',
      )
      ?.focus();
  }
  function expand() {
    window.location.hash = expanded ? "layouts/floating" : "layouts/split";
    setPanel(undefined);
  }
  function reload() {
    setId(0);
    setPreview(false);
    setVisible(true);
    setClusters({ ...clusters, group: undefined });
  }
  useEffect(() => {
    function dismiss(e: KeyboardEvent) {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (panel) closeTool();
      else if (expanded && visible) expand();
      else if (selected || clusters.group !== undefined) select(undefined);
      else if (visible) hide();
    }
    window.addEventListener("keydown", dismiss);
    return () => window.removeEventListener("keydown", dismiss);
  });
  return (
    <div
      className="hud layout-lab"
      data-theme={light ? "light" : "dark"}
      ref={root}
    >
      <header className="workspace-header">
        <a href="#top" title="Design guide" aria-label="Design guide">
          <Icon name="back" />
        </a>
        <h1>
          Effect Universe <span>Explorer</span>
        </h1>
        <select
          aria-label="Graph scope"
          value={scope}
          onChange={(e) => {
            setScope(
              e.currentTarget.value === "repositories"
                ? "repositories"
                : "indexed",
            );
            reload();
            setPanel(undefined);
          }}
        >
          <option value="indexed">Indexed packages</option>
          <option value="repositories">Repositories</option>
        </select>
        <div className="header-tools">
          {Arr.map(panels, (name) => (
            <Button
              key={name}
              aria-expanded={panel === name}
              aria-controls="tool-panel"
              onClick={() => setPanel(panel === name ? undefined : name)}
            >
              <Icon name={name} />
              {name}
            </Button>
          ))}
          <Button
            id="inspect-toggle"
            aria-expanded={visible && !covered}
            aria-controls="inspector"
            onClick={() => {
              setPanel(undefined);
              setVisible(!visible || covered);
            }}
          >
            <Icon name="Inspect" />
            Inspect
          </Button>
        </div>
      </header>
      <ExplorerLayout
        layout={layout}
        covered={covered}
        finder={
          <Finder
            key={scope}
            graph={graph}
            selected={id}
            onSelect={select}
            onOpen={() => setPanel(undefined)}
          />
        }
        tools={<LensTools lens={lens} change={changeLens} />}
        panel={
          panel && (
            <ToolPanel
              panel={panel}
              close={closeTool}
              projection={projection}
              setClusters={setClusters}
              setForces={setForces}
              onReload={reload}
            />
          )
        }
        canvas={
          <>
            <SampleMap
              actions={map}
              projection={projection}
              onSelect={select}
            />
            <Button
              className="clear-selection"
              disabled={!selected && clusters.group === undefined}
              onClick={() => select(undefined)}
            >
              <Icon name="close" />
              Clear selection
            </Button>
          </>
        }
        inspector={
          visible && (
            <SampleInspector
              projection={projection}
              expanded={expanded}
              onExpand={expand}
              onHide={hide}
              onCenter={() => map.current?.center()}
              onSelect={(next) => {
                select(next);
                root.current
                  ?.querySelector<HTMLHeadingElement>(".inspector-heading h2")
                  ?.focus({ preventScroll: true });
              }}
              onGroup={(group) =>
                setClusters({
                  ...clusters,
                  group: clusters.group === group ? undefined : group,
                })
              }
              onPreview={() => setPreview(!preview)}
              onMap={() => {
                setVisible(false);
                map.current?.focus();
              }}
              onLayout={() => setPanel("Layout")}
            />
          )
        }
      />
    </div>
  );
}
