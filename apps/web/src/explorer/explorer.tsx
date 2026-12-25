import { useAtomValue } from "@effect/atom-react";
import { Array as Arr, Option } from "effect";
import { useEffect, useState } from "react";
import { bridgeSplitDetails } from "../catalog/client";
import type { CatalogLayout, LayoutNode } from "../catalog/protocol";
import { clusterGroups, type ClusterView } from "./cluster-view";
import { ForcePanel } from "./force-panel";
import type { ForceSettings } from "./force-motion";
import { GraphCanvas } from "./graph-canvas";
import { LensTabs } from "./lens-tabs";
import type { Lens } from "./lenses";
import type { ViewportMemory } from "./map-camera";
import { PackageInspector } from "./package-inspector";
import { PackageSearch } from "./package-search";

type Pieces = ReadonlyArray<ReadonlyArray<number>>;

type SplitResult = {
  readonly id: number;
  readonly snapshot: string;
  readonly pieces?: Pieces;
  readonly status: string;
};

function BridgePreview({
  node,
  layout,
  onResult,
}: {
  node: LayoutNode;
  layout: CatalogLayout;
  onResult: (result: SplitResult) => void;
}) {
  const result = useAtomValue(
    bridgeSplitDetails(node.id, layout.summary.generatedAt, layout.scope),
  );
  useEffect(() => {
    if (result._tag === "Success") {
      onResult({
        id: node.id,
        snapshot: `${layout.summary.generatedAt}:${layout.scope}`,
        pieces: result.value.pieces,
        status: `${result.value.pieces.length} pieces after removing ${node.name}`,
      });
    } else if (result._tag === "Failure") {
      onResult({
        id: node.id,
        snapshot: `${layout.summary.generatedAt}:${layout.scope}`,
        status: "Bridge split unavailable",
      });
    }
  }, [layout, node, onResult, result]);
  return null;
}

export function Explorer({
  layout,
  memory,
  lens,
  onLens,
  forces,
  onForces,
  clusterOptions,
  onClusterOptions,
  selectedName,
  onSelection,
}: {
  layout: CatalogLayout;
  memory: Map<string, ViewportMemory>;
  lens: Lens;
  onLens: (lens: Lens) => void;
  forces: ForceSettings;
  onForces: (forces: ForceSettings) => void;
  clusterOptions: Omit<ClusterView, "group">;
  onClusterOptions: (view: Omit<ClusterView, "group">) => void;
  selectedName: string | undefined;
  onSelection: (name: string | undefined) => void;
}) {
  const [group, setGroup] = useState<number>();
  const area = layout.projectClusters.equal.depths[0]?.length
    ? (clusterOptions.area ?? "all")
    : "all";
  const clusterView: ClusterView = {
    ...clusterOptions,
    area,
    projectOnly: area === "largest" || clusterOptions.projectOnly === true,
    group,
  };
  function updateClusterOptions(options: Omit<ClusterView, "group">) {
    onClusterOptions(options);
    setGroup(undefined);
  }
  const [split, setSplit] = useState(false);
  const [splitResult, setSplitResult] = useState<SplitResult>();
  const selected = Option.getOrUndefined(
    Arr.findFirst(layout.nodes, (node) => node.name === selectedName),
  );
  const hasSelection =
    selected !== undefined ||
    (lens === "clusters" && clusterView.group !== undefined);

  function select(id: number | undefined) {
    const node = Option.getOrUndefined(
      Arr.findFirst(layout.nodes, (candidate) => candidate.id === id),
    );
    onSelection(node?.name);
    setSplit(false);
  }

  function clearSelection() {
    select(undefined);
    if (lens === "clusters") setGroup(undefined);
  }

  const bridged = lens === "bridges" && selected?.bridge ? selected : undefined;
  const groups = clusterGroups(layout, clusterView);
  const memoryKey = `${layout.summary.generatedAt}:${layout.scope}`;

  const bridgeResult =
    bridged?.id === splitResult?.id && splitResult?.snapshot === memoryKey
      ? splitResult
      : undefined;
  const regionMap = lens === "bridges" && forces.bridgeLayout === "regions";
  const activeSplit = split ? bridgeResult : undefined;

  return (
    <section
      className="explorer"
      aria-label="Explore dependencies"
      onKeyDown={(event) => {
        if (event.key === "Escape" && hasSelection) {
          event.preventDefault();
          clearSelection();
        }
      }}
    >
      <LensTabs
        lens={lens}
        onChange={(next) => {
          onLens(next);
          setSplit(false);
        }}
      />
      <div role="tabpanel" aria-labelledby={`lens-${lens}`}>
        <div className="explorer-toolbar">
          <PackageSearch
            nodes={layout.nodes}
            repositories={layout.scope === "repositories"}
            onSelect={select}
          />
          <div className="selection-tools">
            <a
              className="inspector-jump"
              href="#package-inspector"
              aria-hidden={!selected && lens === "dependencies"}
            >
              Inspect ↓
            </a>
            <button
              type="button"
              onClick={clearSelection}
              disabled={!hasSelection}
            >
              Clear selection
            </button>
          </div>
        </div>
        {(split || regionMap) && bridged ? (
          <BridgePreview
            node={bridged}
            layout={layout}
            onResult={setSplitResult}
          />
        ) : null}

        {lens !== "consumers" ? (
          <ForcePanel
            settings={forces}
            onChange={onForces}
            lens={lens}
            depth={clusterView.detail}
            groupCount={groups.length}
            projectOnly={
              lens === "clusters" && clusterView.projectOnly === true
            }
            onDepth={(detail) =>
              updateClusterOptions({ ...clusterOptions, detail })
            }
            weighting={clusterView.weighting}
            onWeighting={(weighting) =>
              updateClusterOptions({ ...clusterOptions, weighting })
            }
            split={activeSplit?.pieces !== undefined}
          />
        ) : null}
        <div className="explorer-grid">
          <GraphCanvas
            layout={layout}
            lens={lens}
            clusterView={clusterView}
            onClusterArea={(area) =>
              updateClusterOptions({ ...clusterOptions, area })
            }
            selected={selected}
            onSelect={select}
            forces={forces}
            splitPieces={activeSplit?.pieces}
            detachedBranches={
              regionMap ? bridgeResult?.pieces?.slice(1) : undefined
            }
            memory={memory}
            memoryKey={memoryKey}
          />
          <PackageInspector
            node={selected}
            nodes={layout.nodes}
            lens={lens}
            generatedAt={layout.summary.generatedAt}
            scope={layout.scope}
            consumerLinks={layout.consumerFamilies.links}
            clusterControls={{
              view: clusterView,
              groups,
              onProjectOnly: (projectOnly) =>
                updateClusterOptions({ ...clusterOptions, projectOnly }),
              onWeighting: (weighting) =>
                updateClusterOptions({ ...clusterOptions, weighting }),
              onGroup: (id) => setGroup(id === group ? undefined : id),
            }}
            onSelect={select}
            bridgePreview={
              bridged
                ? {
                    active: split,
                    status: split
                      ? (activeSplit?.status ?? "Calculating bridge split…")
                      : undefined,
                    onToggle: () => {
                      setSplit(!split);
                    },
                  }
                : undefined
            }
          />
        </div>
      </div>
    </section>
  );
}
