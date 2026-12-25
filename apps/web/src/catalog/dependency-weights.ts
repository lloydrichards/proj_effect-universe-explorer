import type { DependencyKind } from "./protocol";

export const dependencyWeight: Readonly<Record<DependencyKind, number>> = {
  runtime: 100,
  "required-peer": 75,
  "optional-runtime": 50,
  "optional-peer": 10,
};
