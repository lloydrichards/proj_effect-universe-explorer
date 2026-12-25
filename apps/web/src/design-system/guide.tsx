import { Array as Arr, String as Str } from "effect";
import { useLayoutEffect, useState, useSyncExternalStore } from "react";
import { createRoot } from "react-dom/client";
import {
  Button,
  Checkbox,
  Metric,
  SearchField,
  SelectField,
  Slider,
  Status,
} from "./atoms";
import { Relationship } from "./relationship";
import { LayoutExamples, layoutFromHash } from "./layouts";
import "./guide.css";
import { EdgeStyleProvider } from "./edge-style";
import { GraphGuide } from "./graph-guide";

const colors = [
  ["ground", "Canvas"],
  ["panel", "Surface"],
  ["ink", "Text"],
  ["muted", "Secondary text"],
  ["accent", "Selection"],
  ["consumer", "Consumer"],
  ["dependency", "Dependency"],
  ["ready", "Ready"],
  ["error", "Error"],
  ["focus", "Focus"],
] as const;

function Example({ children }: { children: string }) {
  return (
    <details>
      <summary>React example</summary>
      <pre>
        <code>{children}</code>
      </pre>
    </details>
  );
}

function Foundations() {
  return (
    <section id="foundations">
      <h2>Foundations</h2>
      <p>
        Reserve cyan for the current selection and primary actions. Pair every
        relationship color with a shape and a direction. Arrows point from
        consumer to dependency.
      </p>
      <ul className="palette">
        {Arr.map(colors, ([token, label]) => (
          <li key={token}>
            <span style={{ backgroundColor: `var(--hud-${token})` }} />
            {label}
            <code>--hud-{token}</code>
          </li>
        ))}
      </ul>
      <div className="specimen">
        <div>
          <h3>Typography</h3>
          <p>
            Use Chakra Petch for headings, system sans for instructions and
            JetBrains Mono for package names, versions and counts.
          </p>
        </div>
        <div className="type-sample">
          <strong>Package inspector</strong>
          <span>Inspect declarations across releases.</span>
          <code>@demo/store &nbsp; ^2.4.0</code>
        </div>
      </div>
      <div className="specimen">
        <div>
          <h3>Spacing</h3>
          <p>
            Start with a 4 px unit. Keep related fields close and leave at least
            44 px for each control’s hit area.
          </p>
        </div>
        <div className="scale">
          {Arr.map([4, 8, 12, 16, 24, 32], (size) => (
            <code key={size}>
              <i style={{ height: `${size / 16}rem` }} />
              {size}
            </code>
          ))}
        </div>
      </div>
    </section>
  );
}

const scopes = {
  packages: ["@demo/api", "@demo/cli", "@demo/db", "@demo/store", "effect"],
  repositories: ["demo/apps", "demo/storage", "effect-ts/effect"],
};

function SearchExample() {
  const [query, setQuery] = useState("");
  const [repos, setRepos] = useState(false);
  const [selection, setSelection] = useState("");
  const items = repos ? scopes.repositories : scopes.packages;
  const matches = Arr.filter(items, (item) =>
    Str.includes(item, Str.toLowerCase(Str.trim(query))),
  );
  return (
    <div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (matches[0]) setSelection(matches[0]);
        }}
      >
        <div className="fields">
          <SelectField
            label="Graph scope"
            value={repos ? "repos" : "packages"}
            onChange={(event) => {
              setRepos(event.currentTarget.value === "repos");
              setQuery("");
              setSelection("");
            }}
          >
            <option value="packages">Indexed packages</option>
            <option value="repos">Repositories</option>
          </SelectField>
          <SearchField
            label={repos ? "Find a repository" : "Find a package"}
            value={query}
            placeholder={repos ? "demo/apps" : "@demo/store"}
            onChange={(event) => {
              setQuery(event.currentTarget.value);
              setSelection("");
            }}
          />
        </div>
        <div className="actions">
          <Button type="submit" variant="primary" disabled={!matches.length}>
            Select first match
          </Button>
          <Button disabled={!selection} onClick={() => setSelection("")}>
            Clear selection
          </Button>
          <Button
            variant="quiet"
            onClick={() => {
              setQuery("");
              setRepos(false);
              setSelection("");
            }}
          >
            Reset
          </Button>
        </div>
      </form>
      <div role="status">
        {selection ? <Status tone="ready">Selected {selection}</Status> : null}
        {!selection && matches.length ? (
          <Status tone="ready">
            {matches.length} {matches.length === 1 ? "match" : "matches"}. First
            result is {matches[0]}.
          </Status>
        ) : null}
        {!matches.length ? (
          <Status tone="empty">No matches. Try “demo” or change scope.</Status>
        ) : null}
      </div>
      <Example>{`<SelectField label="Graph scope">
  <option>Indexed packages</option>
  <option>Repositories</option>
</SelectField>
<SearchField label="Find a package" name="package" />
<Button type="submit" variant="primary">Select first match</Button>`}</Example>
    </div>
  );
}

function LayoutExample() {
  const [projectOnly, setProjectOnly] = useState(false);
  const [pull, setPull] = useState(20);
  return (
    <div>
      <Slider
        label="Core pull"
        unit="%"
        min={0}
        max={100}
        step={5}
        value={pull}
        disabled={projectOnly}
        onChange={(e) => setPull(e.currentTarget.valueAsNumber)}
      />
      <Checkbox
        label="Project links only"
        checked={projectOnly}
        onChange={(e) => setProjectOnly(e.currentTarget.checked)}
      />
      <Example>{`<Slider label="Core pull" unit="%" min={0} max={100} step={5}
  value={pull} disabled={projectOnly}
  onChange={e => setPull(e.currentTarget.valueAsNumber)} />
<Checkbox label="Project links only" checked={projectOnly}
  onChange={e => setProjectOnly(e.currentTarget.checked)} />`}</Example>
    </div>
  );
}

function Controls() {
  return (
    <section id="controls">
      <h2>Controls</h2>
      <div className="specimen">
        <div>
          <h3>Search and actions</h3>
          <p>
            Give the field a visible name. Keep one primary action per task. Try
            “store” or “missing” in this sample index.
          </p>
        </div>
        <SearchExample />
      </div>
      <div className="specimen">
        <div>
          <h3>Layout settings</h3>
          <p>
            Show the value with its unit. Project links exclude Effect core, so
            selecting them disables core pull and keeps its last value.
          </p>
        </div>
        <LayoutExample />
      </div>
      <div className="specimen">
        <div>
          <h3>Relationship filters</h3>
          <p>
            Use the <a href="#relationships">diagram’s radio group</a> to filter
            one view. Use tabs when each choice owns a panel.
          </p>
        </div>
        <div>
          Tab into the group, then use the arrow keys to change direction.
          <Example>{`<Frame>
  <ChoiceGroup label="Show relationships"
    options={["All links", "Consumers", "Dependencies"] as const}
    value={filter} onChange={setFilter} />
  <GraphKey kind="consumer">Consumer</GraphKey>
</Frame>`}</Example>
        </div>
      </div>
    </section>
  );
}

function Readouts() {
  return (
    <section id="readouts">
      <h2>Readouts and feedback</h2>
      <div className="specimen">
        <div>
          <h3>Metrics</h3>
          <p>
            Keep scope and units next to counts. These sample totals describe
            the full diagram, even when links are dimmed.
          </p>
        </div>
        <div>
          <dl className="row">
            <Metric label="Packages" value={5} />
            <Metric label="Consumers" value={2} />
            <Metric label="Dependencies" value={2} />
          </dl>
          <Example>{`<dl>
  <Metric label="Consumers" value={2} />
</dl>`}</Example>
        </div>
      </div>
      <div className="specimen">
        <div>
          <h3>Catalog status</h3>
          <p>
            Keep the latest usable snapshot visible. Announce progress politely
            and name the recovery action when a request fails.
          </p>
        </div>
        <div>
          <div className="states">
            <Status tone="pending">Loading release catalog…</Status>
            <Status tone="ready">Catalog loaded</Status>
            <Status tone="empty">No direct consumers in this index</Status>
            <Status tone="error">
              Refresh failed. Retry to update the snapshot.
            </Status>
          </div>
          <Example>{`<div role="status">
  <Status tone="ready">Catalog loaded</Status>
</div>`}</Example>
        </div>
      </div>
    </section>
  );
}

function subscribeHash(update: () => void) {
  window.addEventListener("hashchange", update);
  return () => window.removeEventListener("hashchange", update);
}

function Guide() {
  const [light, setLight] = useState(false);
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash);
  const graph = Str.startsWith(hash, "#graph");
  useLayoutEffect(() => {
    if (
      hash === "#graph" ||
      hash === "#graph/dense" ||
      hash === "#top" ||
      hash === "" ||
      Str.startsWith(hash, "#layouts")
    )
      window.scrollTo(0, 0);
    else document.getElementById(Str.slice(hash, 1))?.scrollIntoView();
  }, [hash]);
  if (Str.startsWith(hash, "#layouts"))
    return <LayoutExamples layout={layoutFromHash(hash)} light={light} />;
  return (
    <div className="hud guide" data-theme={light ? "light" : "dark"}>
      <header>
        <div className="wrap row">
          <a className="brand" href="#top">
            <svg
              width="34"
              height="34"
              viewBox="0 0 34 34"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              aria-hidden="true"
            >
              <path d="M17 2 32 10 17 18 2 10Z M2 16l15 8 15-8M2 22l15 8 15-8" />
            </svg>
            Effect Universe Explorer
          </a>
          <nav aria-label="On this page">
            {graph ? (
              <>
                <a href="#top">Design system</a>
                <a href="#graph/nodes">Nodes</a>
                <a href="#graph/edges">Edges</a>
                <a href="#graph/interaction">Interaction</a>
                <a href="#graph/motion">Motion</a>
              </>
            ) : (
              <>
                <a href="#relationships">Relationships</a>
                <a href="#foundations">Foundations</a>
                <a href="#controls">Controls</a>
                <a href="#readouts">Readouts</a>
                <a href="#graph" className="layout-link">
                  Graph guide
                </a>
                <a href="#layouts/floating" className="layout-link">
                  Layouts
                </a>
              </>
            )}
          </nav>
          <Button onClick={() => setLight(!light)}>
            <svg
              aria-hidden="true"
              width="16"
              height="16"
              viewBox="0 0 16 16"
              stroke="currentColor"
              fill="none"
            >
              <circle cx="8" cy="8" r="7" />
              <path d="M8 1a7 7 0 0 0 0 14Z" fill="currentColor" />
            </svg>
            {light ? "Dark" : "Light"} theme
          </Button>
        </div>
      </header>
      {graph ? (
        <GraphGuide />
      ) : (
        <main className="wrap">
          <h1>Explorer design system</h1>
          <p>
            Use these components to show who depends on a package and what it
            declares. Filter the sample graph to trace each direction.
          </p>
          <section id="relationships" aria-label="Graph relationships">
            <Relationship />
          </section>
          <Foundations />
          <Controls />
          <Readouts />
          <footer className="row">
            <code>src/design-system/atoms.tsx</code>
            <a href="#top">Back to top</a>
          </footer>
        </main>
      )}
    </div>
  );
}

const root = document.getElementById("guide");
if (root)
  createRoot(root).render(
    <EdgeStyleProvider>
      <Guide />
    </EdgeStyleProvider>,
  );
