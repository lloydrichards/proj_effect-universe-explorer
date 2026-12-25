import { useAtomValue } from "@effect/atom-react";
import { Cause, Option, String as Str } from "effect";
import { catalogLayout } from "./catalog/client";
import { coreName } from "./catalog/force-settings";
import { useRef, useState } from "react";
import type { ViewportMemory } from "./explorer/map-camera";
import {
  releaseSource,
  type CatalogLayout,
  type GraphScope,
} from "./catalog/protocol";
import { Explorer } from "./explorer/explorer";
import { defaultForces, type ForceSettings } from "./explorer/force-motion";
import type { ClusterView } from "./explorer/cluster-view";
import type { Lens } from "./explorer/lenses";

const formatNumber = new Intl.NumberFormat();
const formatDate = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeZone: "UTC",
});

const scopeLabel: Readonly<Record<GraphScope, string>> = {
  indexed: "Indexed packages",
  repositories: "Repositories",
};

const scopeCaption: Readonly<Record<GraphScope, string>> = {
  indexed: "Indexed packages and Effect core",
  repositories: "Known GitHub repositories",
};

export default function App() {
  const [scope, setScope] = useState<GraphScope>("indexed");
  const [refresh, setRefresh] = useState(0);
  const [selectedName, setSelectedName] = useState<string>();
  const [lens, setLens] = useState<Lens>("dependencies");
  const [forces, setForces] = useState<ForceSettings>(defaultForces);
  const [clusterOptions, setClusterOptions] = useState<
    Omit<ClusterView, "group">
  >({ area: "largest", detail: 3, projectOnly: true, weighting: "equal" });
  const memory = useRef(new Map<string, ViewportMemory>());
  const result = useAtomValue(catalogLayout(scope, refresh));
  function reload() {
    memory.current.clear();
    setRefresh((value) => value + 1);
  }
  const error =
    result._tag === "Failure"
      ? Cause.findErrorOption(result.cause)
      : Option.none();
  const nextLayout =
    result._tag === "Success" && !result.waiting ? result.value : undefined;
  const [lastLayout, setLastLayout] = useState<CatalogLayout>();
  if (nextLayout && nextLayout !== lastLayout) setLastLayout(nextLayout);
  const layout = nextLayout ?? lastLayout;
  const visibleScope = layout?.scope ?? scope;
  const shownSelection =
    selectedName === coreName("indexed") ||
    selectedName === coreName("repositories")
      ? coreName(visibleScope)
      : selectedName;
  const summary = layout?.summary;
  const loading = result._tag === "Initial" || result.waiting;
  const changingScope = loading && layout && layout.scope !== scope;
  const status = changingScope
    ? `Opening ${Str.toLowerCase(scopeLabel[scope])}…`
    : "Loading release catalog and placing packages…";
  let reloadLabel = result._tag === "Failure" ? "Retry" : "Reload catalog";
  if (changingScope) reloadLabel = "Opening view…";

  return (
    <main>
      <header>
        <div>
          <h1>Effect Universe Explorer</h1>
          <p className="scope">
            {scopeCaption[visibleScope]} · All retained releases
          </p>
        </div>
        <div className="scope-tools">
          <label>
            <span>Graph scope</span>
            <select
              value={scope}
              onChange={(event) => {
                const next = event.currentTarget.value;
                if (next !== "indexed" && next !== "repositories") return;
                setScope(next);
              }}
            >
              <option value="indexed">{scopeLabel.indexed}</option>
              <option value="repositories">{scopeLabel.repositories}</option>
            </select>
          </label>
          <button type="button" disabled={loading} onClick={reload}>
            {reloadLabel}
          </button>
        </div>
      </header>

      {layout && summary ? (
        <>
          <dl className="stats">
            <div>
              <dt>
                {visibleScope === "repositories" ? "Repositories" : "Packages"}
              </dt>
              <dd>{formatNumber.format(summary.packages)}</dd>
            </div>
            <div>
              <dt>Dependency links</dt>
              <dd>{formatNumber.format(summary.links)}</dd>
            </div>
            <div>
              <dt>Connected groups</dt>
              <dd>{formatNumber.format(summary.connectedGroups)}</dd>
            </div>
            <div>
              <dt>
                {visibleScope === "repositories"
                  ? "Isolated repositories"
                  : "Isolated packages"}
              </dt>
              <dd>{formatNumber.format(summary.isolatedPackages)}</dd>
            </div>
            <div>
              <dt>Retained releases</dt>
              <dd>{formatNumber.format(summary.releases)}</dd>
            </div>
          </dl>
          <Explorer
            key={`${summary.generatedAt}:${visibleScope}`}
            layout={layout}
            memory={memory.current}
            lens={lens}
            onLens={setLens}
            forces={forces}
            onForces={setForces}
            clusterOptions={clusterOptions}
            onClusterOptions={setClusterOptions}
            selectedName={shownSelection}
            onSelection={setSelectedName}
          />
          {visibleScope === "repositories" ? (
            <p className="scope scope-note">
              {formatNumber.format(summary.unknownRepositories)} indexed
              packages have unresolved repository identities. Connections count
              distinct repo pairs.
            </p>
          ) : null}
          <footer>
            <time dateTime={summary.generatedAt}>
              {formatDate.format(Date.parse(summary.generatedAt))} UTC
            </time>
            <a href={releaseSource}>Upstream release JSON</a>
          </footer>
        </>
      ) : null}

      {result._tag === "Failure" && !loading ? (
        <p role="alert">
          {Option.isSome(error) && error.value._tag === "CatalogError"
            ? error.value.message
            : "The catalog worker could not complete the request."}
        </p>
      ) : null}
      <p role="status">{loading ? status : ""}</p>
    </main>
  );
}
