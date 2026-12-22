export type ModuleStatus = "scaffolded" | "planned" | "optional";

export type FeatureKey =
  | "git-engine"
  | "dag-graph"
  | "labs"
  | "terminal"
  | "workspace-inspector"
  | "mentor"
  | "progress";

export interface FeatureModuleSpec {
  readonly key: FeatureKey;
  readonly name: string;
  readonly path: string;
  readonly summary: string;
  readonly status: ModuleStatus;
  readonly targetBranch: string;
  readonly track: "core" | "workspace" | "guidance";
}

export interface HealthPayload {
  readonly status: "ok";
  readonly service: "git-tutor-os-web";
  readonly mode: "foundation";
}
