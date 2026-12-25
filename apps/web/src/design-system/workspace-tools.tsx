import { useLayoutEffect, useRef, useState } from "react";
import { defaultForces, type ForceSettings } from "../explorer/force-motion";
import type { ClusterView } from "../explorer/cluster-view";
import {
  Button,
  Checkbox,
  GraphKey,
  SelectField,
  Slider,
  Status,
} from "./atoms";
import { edgeStyles } from "./edge-path";
import { EdgeOptions, useEdgeStyle } from "./edge-style";
import { Icon } from "./layout-parts";
import type { Projection } from "./sample-layout";
import { initialClusters, groupSamples } from "./sample-layout";

export const panels = ["Catalog", "Legend", "Layout"] as const;
export type Panel = (typeof panels)[number];

type SettingsProps = {
  projection: Projection;
  setForces: (settings: ForceSettings) => void;
  setClusters: (settings: ClusterView) => void;
};

function LayoutControls({ projection, setForces, setClusters }: SettingsProps) {
  const { forces, clusters, lens, preview, graph } = projection;
  const [, setStyle] = useEdgeStyle();
  const bridges = lens === "Bridges";
  const grouping = lens === "Clusters";
  const projectOnly = grouping && clusters.projectOnly;
  const layouts = ["map", "spread", "bands"] as const;
  const springs = ["graph", "equal", "runtime", "peers"] as const;
  function slider(
    key:
      | "repulsion"
      | "corePull"
      | "bridgeSpacing"
      | "groupSpacing"
      | "linkPull",
    label: string,
    max: number,
    step: number,
    disabled = false,
  ) {
    return (
      <Slider
        label={label}
        value={forces[key]}
        unit={key === "corePull" || key === "linkPull" ? "%" : ""}
        min={key === "repulsion" ? 10 : 0}
        max={max}
        step={step}
        disabled={disabled}
        onChange={(event) =>
          setForces({ ...forces, [key]: event.currentTarget.valueAsNumber })
        }
      />
    );
  }
  return (
    <div className="force-options">
      <div className="hud-field">
        Edge style
        <EdgeOptions />
      </div>
      {bridges && (
        <>
          <SelectField
            label="Bridge layout"
            disabled={preview}
            value={forces.bridgeLayout}
            onChange={(e) =>
              setForces({
                ...forces,
                bridgeLayout: layouts[e.currentTarget.selectedIndex] ?? "map",
              })
            }
          >
            <option value="map">Map</option>
            <option value="spread">Spread bridges</option>
            <option value="bands">Impact bands</option>
          </SelectField>
          <SelectField
            label="Dependency springs"
            value={forces.bridgeSprings}
            onChange={(e) =>
              setForces({
                ...forces,
                bridgeSprings:
                  springs[e.currentTarget.selectedIndex] ?? "graph",
              })
            }
          >
            <option value="graph">Match graph</option>
            <option value="equal">Equal</option>
            <option value="runtime">Runtime first</option>
            <option value="peers">Peer first</option>
          </SelectField>
          {slider(
            "bridgeSpacing",
            "Bridge spacing",
            100,
            4,
            preview || forces.bridgeLayout === "map",
          )}
          {slider("linkPull", "Link pull", 160, 5)}
        </>
      )}
      {grouping && (
        <>
          <SelectField
            label="Cluster links"
            value={projectOnly ? "projects" : "all"}
            onChange={(e) =>
              setClusters({
                ...clusters,
                projectOnly: e.currentTarget.value === "projects",
                group: undefined,
              })
            }
          >
            <option value="all">Full network</option>
            <option value="projects">Project links only</option>
          </SelectField>
          <SelectField
            label="Link weighting"
            value={clusters.weighting}
            onChange={(e) =>
              setClusters({
                ...clusters,
                weighting:
                  e.currentTarget.value === "weighted" ? "weighted" : "equal",
                group: undefined,
              })
            }
          >
            <option value="equal">Equal per pair</option>
            <option value="weighted">By dependency kind</option>
          </SelectField>
          {clusters.weighting === "weighted" && (
            <p>
              Runtime 1.00 · Required peer 0.75 · Optional runtime 0.50 ·
              Optional peer 0.10
            </p>
          )}
        </>
      )}
      {slider("repulsion", "Repulsion", 100, 1)}
      {(!bridges || preview) &&
        slider("groupSpacing", "Group spacing", 120, 4, !grouping && !preview)}
      {!bridges && (
        <>
          <Slider
            label={
              grouping
                ? `Cluster depth · ${groupSamples(graph, clusters).length} groups`
                : "Cluster depth"
            }
            value={clusters.detail}
            min={0}
            max={5}
            disabled={!grouping}
            onChange={(e) =>
              setClusters({
                ...clusters,
                detail: e.currentTarget.valueAsNumber,
                group: undefined,
              })
            }
          />
          {slider("corePull", "Core pull", 100, 5, projectOnly)}
        </>
      )}
      <Checkbox
        label="Pin Effect core"
        checked={forces.pinCore}
        onChange={(e) =>
          setForces({ ...forces, pinCore: e.currentTarget.checked })
        }
      />
      {!bridges && (
        <>
          <Checkbox
            label="Show core links"
            disabled={projectOnly}
            checked={!projectOnly && forces.showCoreLinks}
            onChange={(e) =>
              setForces({ ...forces, showCoreLinks: e.currentTarget.checked })
            }
          />
          {!grouping && (
            <Checkbox
              label="Weight by dependency kind"
              checked={clusters.weighting === "weighted"}
              onChange={(e) =>
                setClusters({
                  ...clusters,
                  weighting: e.currentTarget.checked ? "weighted" : "equal",
                  group: undefined,
                })
              }
            />
          )}
        </>
      )}
      <p>
        {bridges || projectOnly
          ? "Core links are excluded."
          : "Hidden core links still affect layout. Selection reveals direct links."}
      </p>
      <Button
        onClick={() => {
          setStyle(edgeStyles[0]);
          setClusters(initialClusters);
          setForces(defaultForces);
        }}
      >
        Reset settings
      </Button>
      <p>D3 uses sample anchors and illustrative groups.</p>
    </div>
  );
}

function Catalog({
  projection,
  onReload,
}: {
  projection: Projection;
  onReload: () => void;
}) {
  const [state, setState] = useState<"ready" | "error" | "reloaded">("ready");
  const { summary, scope } = projection.graph;
  const repos = scope === "repositories";
  return (
    <>
      <p>
        Sample snapshot ·{" "}
        <time dateTime={summary.generatedAt}>18 Dec 2026 UTC</time>
      </p>
      <dl>
        <dt>{repos ? "Repositories" : "Indexed packages"}</dt>
        <dd>{summary.packages}</dd>
        <dt>Dependency links</dt>
        <dd>{summary.links}</dd>
        <dt>Connected groups</dt>
        <dd>{summary.connectedGroups}</dd>
        <dt>Isolated {repos ? "repositories" : "packages"}</dt>
        <dd>{summary.isolatedPackages}</dd>
        <dt>Retained releases</dt>
        <dd>{summary.releases}</dd>
        {repos && (
          <>
            <dt>Unresolved identities</dt>
            <dd>{summary.unknownRepositories}</dd>
          </>
        )}
      </dl>
      <div role="status">
        {state === "error" && (
          <Status tone="error">
            Sample refresh failed. Previous snapshot retained.
          </Status>
        )}
        {state === "reloaded" && (
          <Status tone="ready">Local sample reloaded.</Status>
        )}
      </div>
      <Button
        onClick={() => {
          onReload();
          setState("reloaded");
        }}
      >
        {state === "error" ? "Retry" : "Reload catalog"}
      </Button>
      {state !== "error" && (
        <Button onClick={() => setState("error")}>Preview failure</Button>
      )}
      <p>
        Reload uses local sample data. The live Explorer reads the{" "}
        <a
          href="https://raw.githubusercontent.com/jpowersdev/effect-universe/main/data/releases.json"
          target="_blank"
          rel="noreferrer"
        >
          upstream release JSON
        </a>
        .
      </p>
      <p>
        Compare the <a href="#layouts/docked">docked index</a> or return to the{" "}
        <a href="#layouts/floating">floating canvas</a>.
      </p>
    </>
  );
}

function Legend({ projection }: { projection: Projection }) {
  return (
    <div className="legend-list">
      <GraphKey kind="selected">Selected node</GraphKey>
      <GraphKey kind="consumer">Consumer · incoming</GraphKey>
      <GraphKey kind="dependency">Dependency · outgoing</GraphKey>
      <a href="#graph">Graph style guide</a>
      <p>Arrows run from consumer to dependency. Gray nodes provide context.</p>
      {projection.lens === "Bridges" && (
        <p>
          Dotted rings identify bridges. The score counts nodes separated from
          the largest piece. Core links are excluded.
        </p>
      )}
      {projection.lens === "Clusters" && (
        <p>
          Dashed links cross groups. Select a group in the inspector to
          highlight its members.
        </p>
      )}
      {projection.lens === "Consumers" && (
        <p>
          Numbers count distinct direct consumers. Open the inspector for the
          complete list.
        </p>
      )}
      <p>
        In the full catalog, marker size shows{" "}
        {projection.lens === "Bridges"
          ? "separation count (1, 5, 20, 80)"
          : "direct consumers (1, 2–4, 5–11, 12+)"}{" "}
        and isolated nodes form a grid. This small sample uses fixed markers.
      </p>
      <p>
        Drag or use arrow keys to pan. Scroll or pinch to zoom. Fit and Center
        use the visible space between panels.
      </p>
    </div>
  );
}

export function ToolPanel({
  panel,
  close,
  onReload,
  ...settings
}: SettingsProps & {
  panel: Panel;
  close: () => void;
  onReload: () => void;
}) {
  const closeButton = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    closeButton.current?.focus({ preventScroll: true });
  }, [panel]);
  return (
    <section
      id="tool-panel"
      className="tool-panel surface"
      aria-labelledby="tool-title"
    >
      <div className="panel-bar">
        <h2 id="tool-title">
          {panel === "Layout" ? "Layout controls" : panel}
        </h2>
        <Button ref={closeButton} aria-label={`Close ${panel}`} onClick={close}>
          <Icon name="close" />
        </Button>
      </div>
      <div className="tool-body" key={panel}>
        {panel === "Catalog" && (
          <Catalog projection={settings.projection} onReload={onReload} />
        )}
        {panel === "Legend" && <Legend projection={settings.projection} />}
        {panel === "Layout" && <LayoutControls {...settings} />}
      </div>
    </section>
  );
}
