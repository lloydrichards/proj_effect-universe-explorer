import type { GraphScope } from "./protocol";

export const corePackage = "effect";
export const coreRepository = "effect-ts/effect";
export const corePullDefault = 20;

export function coreName(scope: GraphScope) {
  return scope === "repositories" ? coreRepository : corePackage;
}
