import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";

export const releaseSource =
  "https://raw.githubusercontent.com/jpowersdev/effect-universe/main/data/releases.json";

export const indexSource =
  "https://raw.githubusercontent.com/jpowersdev/effect-universe/main/data/index.json";

const GraphScope = Schema.Literals(["indexed", "repositories"]);
export type GraphScope = typeof GraphScope.Type;

export const CatalogSummary = Schema.Struct({
  generatedAt: Schema.String,
  packages: Schema.Int,
  releases: Schema.Int,
  links: Schema.Int,
  connectedGroups: Schema.Int,
  isolatedPackages: Schema.Int,
  unknownRepositories: Schema.Int,
});
export type CatalogSummary = typeof CatalogSummary.Type;

const BridgeImpact = Schema.Struct({
  parts: Schema.Int,
  detached: Schema.Int,
});
export type BridgeImpact = typeof BridgeImpact.Type;

const BridgeSplit = Schema.Struct({
  pieces: Schema.Array(Schema.Array(Schema.Int)),
});
export type BridgeSplit = typeof BridgeSplit.Type;

const ClusterGroup = Schema.Struct({
  id: Schema.Int,
  anchor: Schema.String,
  packages: Schema.Int,
  internalLinks: Schema.Int,
  boundaryLinks: Schema.Int,
});
export type ClusterGroup = typeof ClusterGroup.Type;

const ClusterLevels = Schema.Struct({
  coarse: Schema.Array(ClusterGroup),
  fine: Schema.Array(ClusterGroup),
  depths: Schema.Array(Schema.Array(ClusterGroup)),
});
export type ClusterLevels = typeof ClusterLevels.Type;

export type ClusterWeighting = "equal" | "weighted";

const ClusterComparison = Schema.Struct({
  equal: ClusterLevels,
  weighted: ClusterLevels,
});
export type ClusterComparison = typeof ClusterComparison.Type;

const Membership = Schema.Array(Schema.Int);
const ClusterMembership = Schema.Struct({
  equal: Membership,
  weighted: Membership,
});
const LayoutNode = Schema.Struct({
  id: Schema.Int,
  name: Schema.String,
  consumers: Schema.Int,
  isolated: Schema.Boolean,
  external: Schema.optionalKey(Schema.Boolean),
  core: Schema.optionalKey(Schema.Boolean),
  repository: Schema.optionalKey(Schema.Boolean),
  bridge: Schema.optionalKey(BridgeImpact),
  clusters: Schema.optionalKey(ClusterMembership),
  projectClusters: Schema.optionalKey(ClusterMembership),
  x: Schema.Finite,
  y: Schema.Finite,
});
export type LayoutNode = typeof LayoutNode.Type;

const DependencyKind = Schema.Literals([
  "runtime",
  "required-peer",
  "optional-peer",
  "optional-runtime",
]);
export type DependencyKind = typeof DependencyKind.Type;

const LayoutLink = Schema.Tuple([Schema.Int, Schema.Int]);
const Area = Schema.Struct({
  x: Schema.Finite,
  y: Schema.Finite,
  width: Schema.Finite,
  height: Schema.Finite,
});

const TopologyCircle = Schema.Struct({
  x: Schema.Finite,
  y: Schema.Finite,
  r: Schema.Finite,
  group: Schema.Int,
  members: Schema.Array(Schema.Int),
});
const topologyFields = {
  points: Schema.Array(Schema.Struct({ x: Schema.Finite, y: Schema.Finite })),
  groups: Schema.Array(TopologyCircle),
  areas: Schema.Array(Schema.Struct({ ...Area.fields, label: Schema.String })),
};
const TopologyLayout = Schema.Struct(topologyFields);
export type TopologyLayout = typeof TopologyLayout.Type;

const ConsumerFamilies = Schema.Struct({
  ...topologyFields,
  links: Schema.Array(
    Schema.Struct({
      source: Schema.Int,
      target: Schema.Int,
      shared: Schema.Int,
      similarity: Schema.Finite,
    }),
  ),
});

export const CatalogLayout = Schema.Struct({
  summary: CatalogSummary,
  scope: GraphScope,
  nodes: Schema.Array(LayoutNode),
  links: Schema.Array(LayoutLink),
  linkKinds: Schema.Array(Schema.Array(DependencyKind)),
  clusters: ClusterComparison,
  projectClusters: ClusterComparison,
  isolates: Schema.optionalKey(Area),
  bridgeRegions: TopologyLayout,
  consumerFamilies: ConsumerFamilies,
});
export type CatalogLayout = typeof CatalogLayout.Type;

export const Declaration = Schema.Struct({
  version: Schema.String,
  range: Schema.String,
  sourcePackage: Schema.optionalKey(Schema.String),
  targetPackage: Schema.optionalKey(Schema.String),
  kind: DependencyKind,
});
export type Declaration = typeof Declaration.Type;

const Dependency = Schema.Struct({
  id: Schema.optionalKey(Schema.Int),
  name: Schema.String,
  declarations: Schema.Array(Declaration),
});
export type Dependency = typeof Dependency.Type;

const PackageDetails = Schema.Struct({
  releases: Schema.Int,
  members: Schema.optionalKey(Schema.Array(Schema.String)),
  dependencies: Schema.Array(Dependency),
  consumers: Schema.Array(Dependency),
});
export type PackageDetails = typeof PackageDetails.Type;

export class CatalogError extends Schema.TaggedError<
  CatalogError,
  { readonly brand: unique symbol }
>()("CatalogError", {
  stage: Schema.Literals(["download", "decode", "inspect"]),
  message: Schema.String,
}) {}

export class CatalogRpc extends RpcGroup.make(
  Rpc.make("LoadCatalog", {
    payload: { scope: GraphScope, refresh: Schema.Int },
    success: CatalogLayout,
    error: CatalogError,
  }),
  Rpc.make("InspectPackage", {
    payload: { id: Schema.Int, generatedAt: Schema.String, scope: GraphScope },
    success: PackageDetails,
    error: CatalogError,
  }),
  Rpc.make("InspectBridgeSplit", {
    payload: { id: Schema.Int, generatedAt: Schema.String, scope: GraphScope },
    success: BridgeSplit,
    error: CatalogError,
  }),
) {}
