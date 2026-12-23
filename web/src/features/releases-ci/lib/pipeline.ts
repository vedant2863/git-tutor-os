import type {
  CiRun,
  CiStage,
  DeployEnvironment,
  RenderDeploymentState,
} from "../types.ts";

export function createInitialDeployState(): RenderDeploymentState {
  return {
    development: {
      environment: "development",
      activeVersion: null,
      history: [],
    },
    production: {
      environment: "production",
      activeVersion: null,
      history: [],
    },
    ciRuns: [],
  };
}

/** Deterministically simulate a GitHub Actions CI/CD workflow run. */
export function runCiPipeline(
  ref: string,
  environment: DeployEnvironment,
  options: { readonly failTests?: boolean; readonly timestamp?: number } = {},
): CiRun {
  const timestamp = options.timestamp ?? Date.now();
  const failTests = Boolean(options.failTests);

  const stages: CiStage[] = [
    {
      name: "lint",
      status: "passed",
      durationMs: 4200,
      summary: "Lint and formatting passed.",
    },
    {
      name: "test",
      status: failTests ? "failed" : "passed",
      durationMs: 8900,
      summary: failTests
        ? "Test suite failed — deployment blocked."
        : "All checks passed.",
    },
    {
      name: "build",
      status: failTests ? "pending" : "passed",
      durationMs: failTests ? 0 : 14100,
      summary: failTests ? "Skipped due to test failure." : `Built artifact for ${ref}.`,
    },
    {
      name: "deploy",
      status: failTests ? "pending" : "passed",
      durationMs: failTests ? 0 : 11200,
      summary: failTests
        ? "Skipped due to test failure."
        : `Deployed ${ref} to Render (${environment}).`,
    },
  ];

  return {
    id: `ci-${ref}-${environment}-${timestamp}`,
    ref,
    environment,
    status: failTests ? "failed" : "passed",
    stages,
    triggeredAt: timestamp,
  };
}

/** Deploy a version tag or branch to a simulated Render environment via CI. */
export function deployToRender(
  current: RenderDeploymentState,
  environment: DeployEnvironment,
  version: string,
  options: { readonly failTests?: boolean; readonly timestamp?: number } = {},
): { readonly ok: boolean; readonly run: CiRun; readonly nextState: RenderDeploymentState } {
  const timestamp = options.timestamp ?? Date.now();
  const run = runCiPipeline(version, environment, {
    failTests: options.failTests,
    timestamp,
  });

  if (run.status === "failed") {
    return {
      ok: false,
      run,
      nextState: {
        ...current,
        ciRuns: [run, ...current.ciRuns],
      },
    };
  }

  const envState = current[environment];
  return {
    ok: true,
    run,
    nextState: {
      ...current,
      [environment]: {
        ...envState,
        activeVersion: version,
        history: [
          { version, action: "deploy", timestamp },
          ...envState.history,
        ],
      },
      ciRuns: [run, ...current.ciRuns],
    },
  };
}

/** Instantly roll back a Render environment to a previously deployed version. */
export function rollbackRender(
  current: RenderDeploymentState,
  environment: DeployEnvironment,
  targetVersion: string,
  timestamp = Date.now(),
): { readonly ok: boolean; readonly error?: string; readonly nextState: RenderDeploymentState } {
  const envState = current[environment];
  const seen = envState.history.some((entry) => entry.version === targetVersion);
  if (!seen) {
    return {
      ok: false,
      error: `Version '${targetVersion}' has not been deployed to ${environment}.`,
      nextState: current,
    };
  }

  return {
    ok: true,
    nextState: {
      ...current,
      [environment]: {
        ...envState,
        activeVersion: targetVersion,
        history: [
          { version: targetVersion, action: "rollback", timestamp },
          ...envState.history,
        ],
      },
    },
  };
}
