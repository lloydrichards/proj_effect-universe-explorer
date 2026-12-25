import { Array as Arr, Option } from "effect";
import { useState } from "react";
import type {
  ClusterGroup,
  ClusterWeighting,
  LayoutNode,
} from "../catalog/protocol";
import {
  clusterId,
  clusterPalette,
  inLargestProjectComponent,
  type ClusterView,
} from "./cluster-view";

export type ClusterControls = {
  readonly view: ClusterView;
  readonly groups: ReadonlyArray<ClusterGroup>;
  readonly onProjectOnly: (value: boolean) => void;
  readonly onWeighting: (weighting: ClusterWeighting) => void;
  readonly onGroup: (id: number) => void;
};

export function ClusterPanel({
  node,
  view,
  groups: entries,
  onProjectOnly,
  onWeighting,
  onGroup,
}: ClusterControls & {
  node: LayoutNode | undefined;
}) {
  const [limit, setLimit] = useState(8);
  const largest = view.area === "largest";
  const outside =
    node !== undefined && largest && !inLargestProjectComponent(node);
  const membership = node && !outside ? clusterId(node, view) : undefined;
  const entry = (id: number) =>
    Option.getOrUndefined(Arr.findFirst(entries, (group) => group.id === id));
  const highlightedId = view.group ?? membership;
  const highlighted =
    highlightedId === undefined ? undefined : entry(highlightedId);
  return (
    <section className="cluster-panel" aria-labelledby="clusters-heading">
      <h3 id="clusters-heading">
        Dependency groups <span className="list-count">{entries.length}</span>
      </h3>
      {largest ? null : (
        <label className="cluster-setting">
          <span>Cluster links</span>
          <select
            value={view.projectOnly ? "projects" : "all"}
            onChange={(event) =>
              onProjectOnly(event.currentTarget.value === "projects")
            }
          >
            <option value="all">Full network</option>
            <option value="projects">Project links only</option>
          </select>
        </label>
      )}
      <label className="cluster-setting">
        <span>Link weighting</span>
        <select
          value={view.weighting}
          onChange={(event) =>
            onWeighting(
              event.currentTarget.value === "weighted" ? "weighted" : "equal",
            )
          }
        >
          <option value="equal">Equal per pair</option>
          <option value="weighted">By dependency kind</option>
        </select>
      </label>
      {view.weighting === "weighted" ? (
        <p className="muted">
          Runtime 1.00 · Required peer 0.75 · Optional runtime 0.50 · Optional
          peer 0.10
        </p>
      ) : null}
      {highlighted ? (
        <div className="cluster-summary">
          <strong>{highlighted.anchor}</strong>
          <span>
            {highlighted.packages} packages · {highlighted.internalLinks}{" "}
            internal pairs · {highlighted.boundaryLinks} boundary pairs
          </span>
        </div>
      ) : null}
      {outside ? (
        <p className="muted">
          The selected item is outside this component. Choose All components to
          see it on the map.
        </p>
      ) : null}
      {node && !outside && membership === undefined ? (
        <p className="muted">
          This node has no links in this cluster projection.
        </p>
      ) : null}
      {node && membership !== undefined && membership !== highlightedId ? (
        <p className="muted">
          Selected package group · {entry(membership)?.anchor}
        </p>
      ) : null}
      <ol className="cluster-list">
        {Arr.map(Arr.take(entries, limit), (group, index) => (
          <li key={group.id}>
            <button
              type="button"
              aria-pressed={view.group === group.id}
              onClick={() => onGroup(group.id)}
            >
              <span
                className="cluster-key"
                aria-hidden="true"
                style={{
                  color: `var(${clusterPalette[largest ? index % clusterPalette.length : group.id] ?? "--map-isolate"})`,
                }}
              />
              <span>{group.anchor}</span>
              <span className="candidate-score">{group.packages} packages</span>
            </button>
          </li>
        ))}
      </ol>
      {entries.length > limit ? (
        <button type="button" onClick={() => setLimit(limit + 8)}>
          Show more groups
        </button>
      ) : null}
      {entries.length === 0 ? (
        <p className="muted">No connected groups in this snapshot.</p>
      ) : null}
      <p className="muted">
        Each group is named for one of its most connected packages.
      </p>
    </section>
  );
}
