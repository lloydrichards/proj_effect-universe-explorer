import type {
  CatalogLayout,
  ClusterWeighting,
  DependencyKind,
} from "../catalog/protocol";
import { dependencyWeight } from "../catalog/dependency-weights";
import { corePullDefault } from "../catalog/force-settings";
import type { ClusterView } from "./cluster-view";
import type { Lens } from "./lenses";

export type BridgeLayout = "regions" | "map" | "spread" | "bands";
export type BridgeSprings = "graph" | "equal" | "runtime" | "peers";

const bridgeWeights = {
  runtime: {
    runtime: 100,
    "required-peer": 45,
    "optional-runtime": 30,
    "optional-peer": 10,
  },
  peers: {
    runtime: 38,
    "required-peer": 100,
    "optional-runtime": 18,
    "optional-peer": 40,
  },
} satisfies Record<"runtime" | "peers", Record<DependencyKind, number>>;

export function springWeight(
  kinds: ReadonlyArray<DependencyKind>,
  profile: BridgeSprings,
  weighting: ClusterWeighting,
) {
  if (profile === "equal" || (profile === "graph" && weighting === "equal"))
    return 1;
  const weights =
    profile === "graph" ? dependencyWeight : bridgeWeights[profile];
  let strongest = 0;
  for (const kind of kinds) strongest = Math.max(strongest, weights[kind]);
  return kinds.length ? strongest / 100 : 1;
}

export type ForceSettings = {
  readonly pinCore: boolean;
  readonly corePull: number;
  readonly repulsion: number;
  readonly groupSpacing: number;
  readonly showCoreLinks: boolean;
  readonly bridgeLayout: BridgeLayout;
  readonly bridgeSpacing: number;
  readonly bridgeSprings: BridgeSprings;
  readonly linkPull: number;
};

export const defaultForces: ForceSettings = {
  pinCore: true,
  corePull: corePullDefault,
  repulsion: 38,
  groupSpacing: 24,
  showCoreLinks: false,
  bridgeLayout: "regions",
  bridgeSpacing: 36,
  bridgeSprings: "graph",
  linkPull: 100,
};

export type ForceUpdate = Omit<
  ForceSettings,
  "showCoreLinks" | "bridgeSpacing"
> & {
  readonly lens: Lens;
  readonly depth: number;
  readonly compactBands: boolean;
  readonly projectOnly: boolean;
  readonly largestComponent: boolean;
  readonly weighting: ClusterWeighting;
  readonly selected?: number | undefined;
  readonly pieces?: ReadonlyArray<ReadonlyArray<number>> | undefined;
};

export function forceUpdate(
  settings: ForceSettings,
  lens: Lens,
  clusters: ClusterView,
  selected?: number,
  pieces?: ReadonlyArray<ReadonlyArray<number>>,
  compact = false,
): ForceUpdate {
  const clustering = lens === "clusters";
  const splitting = lens === "bridges" && (pieces?.length ?? 0) > 1;
  const bridgeView = lens === "bridges";
  const bridgeLayout = bridgeView && !splitting ? settings.bridgeLayout : "map";
  let bridgeSprings = bridgeView ? settings.bridgeSprings : "graph";
  if (bridgeView && bridgeSprings === "graph" && clusters.weighting === "equal")
    bridgeSprings = "equal";
  const linkPull = bridgeView ? settings.linkPull : 100;
  let groupSpacing = 0;
  if (clustering || splitting) groupSpacing = settings.groupSpacing;
  else if (bridgeLayout !== "map") groupSpacing = settings.bridgeSpacing;
  const projectOnly = clustering && clusters.projectOnly === true;
  return {
    lens,
    bridgeLayout,
    projectOnly,
    largestComponent: projectOnly && clusters.area === "largest",
    compactBands: bridgeLayout === "bands" && compact,
    bridgeSprings,
    linkPull,
    pinCore: settings.pinCore,
    corePull: bridgeView || projectOnly ? 0 : settings.corePull,
    repulsion: settings.repulsion,
    groupSpacing,
    depth: clustering ? clusters.detail : 0,
    weighting: bridgeSprings === "graph" ? clusters.weighting : "equal",
    selected: splitting ? selected : undefined,
    pieces: splitting ? pieces : undefined,
  };
}

export function forceKey(options: ForceUpdate) {
  return `${options.lens}:${options.depth}:${options.weighting}:${options.pinCore}:${options.corePull}:${options.repulsion}:${options.groupSpacing}:${options.selected}:${options.bridgeLayout}:${options.bridgeSprings}:${options.linkPull}:${options.compactBands}:${options.projectOnly}:${options.largestComponent}`;
}

export type MotionMessage =
  | {
      readonly kind: "init";
      readonly graph: Pick<CatalogLayout, "nodes" | "links" | "linkKinds">;
    }
  | {
      readonly kind: "cancel";
    }
  | {
      readonly kind: "update";
      readonly revision: number;
      readonly options: ForceUpdate;
      readonly start: Float32Array;
      readonly reduced: boolean;
    };

export type MotionFrame = {
  readonly revision: number;
  readonly positions: Float32Array;
  readonly done: boolean;
};
