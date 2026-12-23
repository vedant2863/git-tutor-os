export type BumpKind = "major" | "minor" | "patch";

export interface SemVer {
  readonly major: number;
  readonly minor: number;
  readonly patch: number;
}

export interface ReleaseRecord {
  readonly tagName: string;
  readonly commitHash: string;
  readonly title: string;
  readonly notes: string;
  readonly annotated: boolean;
  readonly createdAt: number;
}

export type CiStageName = "lint" | "test" | "build" | "deploy";

export type CiStageStatus = "pending" | "passed" | "failed";

export interface CiStage {
  readonly name: CiStageName;
  readonly status: CiStageStatus;
  readonly durationMs: number;
  readonly summary: string;
}

export type DeployEnvironment = "development" | "production";

export interface CiRun {
  readonly id: string;
  readonly ref: string;
  readonly environment: DeployEnvironment;
  readonly status: "passed" | "failed";
  readonly stages: readonly CiStage[];
  readonly triggeredAt: number;
}

export interface DeployHistoryEntry {
  readonly version: string;
  readonly action: "deploy" | "rollback";
  readonly timestamp: number;
}

export interface EnvironmentDeployState {
  readonly environment: DeployEnvironment;
  readonly activeVersion: string | null;
  readonly history: readonly DeployHistoryEntry[];
}

export interface RenderDeploymentState {
  readonly development: EnvironmentDeployState;
  readonly production: EnvironmentDeployState;
  readonly ciRuns: readonly CiRun[];
}
