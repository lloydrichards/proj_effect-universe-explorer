import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";

export const releaseSource =
  "https://raw.githubusercontent.com/jpowersdev/effect-universe/main/data/releases.json";

export const CatalogSummary = Schema.Struct({
  generatedAt: Schema.String,
  packages: Schema.Int,
  releases: Schema.Int,
  links: Schema.Int,
  connectedGroups: Schema.Int,
  isolatedPackages: Schema.Int,
});
export type CatalogSummary = typeof CatalogSummary.Type;

export class CatalogError extends Schema.TaggedError<
  CatalogError,
  { readonly brand: unique symbol }
>()("CatalogError", {
  stage: Schema.Literals(["download", "decode"]),
  message: Schema.String,
}) {}

export class CatalogRpc extends RpcGroup.make(
  Rpc.make("LoadCatalog", { success: CatalogSummary, error: CatalogError }),
) {}
