import type { CommitHash, GitRepoState } from "../../git-engine/types.ts";
import type { ReleaseRecord } from "../types.ts";

function collectAncestors(state: GitRepoState, start: CommitHash): CommitHash[] {
  const visited = new Set<CommitHash>();
  const ordered: CommitHash[] = [];
  const stack: CommitHash[] = [start];

  while (stack.length > 0) {
    const hash = stack.pop()!;
    if (visited.has(hash) || !Object.hasOwn(state.commits, hash)) continue;
    visited.add(hash);
    ordered.push(hash);
    const parents = state.commits[hash].parents;
    for (let i = parents.length - 1; i >= 0; i -= 1) {
      stack.push(parents[i]);
    }
  }
  return ordered;
}

/** Generate release changelog notes from commits between `previousTag` and `tagName`. */
export function generateChangelog(
  state: GitRepoState,
  tagName: string,
  previousTagHash?: CommitHash | null,
): string {
  const targetHash = state.refs.tags[tagName];
  if (!targetHash) return "";

  const excluded = new Set(
    previousTagHash ? collectAncestors(state, previousTagHash) : [],
  );
  const commits = collectAncestors(state, targetHash)
    .filter((hash) => !excluded.has(hash))
    .map((hash) => state.commits[hash]);

  if (commits.length === 0) {
    return `## ${tagName}\n\nNo new commits since previous release.`;
  }

  const features: string[] = [];
  const fixes: string[] = [];
  const other: string[] = [];

  for (const commit of commits) {
    const line = `- ${commit.message} (${commit.shortHash})`;
    if (/^feat(\(.+\))?:/i.test(commit.message)) {
      features.push(line);
    } else if (/^fix(\(.+\))?:/i.test(commit.message)) {
      fixes.push(line);
    } else {
      other.push(line);
    }
  }

  const sections: string[] = [`## ${tagName}`];
  if (features.length > 0) sections.push(`### Features\n${features.join("\n")}`);
  if (fixes.length > 0) sections.push(`### Bug Fixes\n${fixes.join("\n")}`);
  if (other.length > 0) sections.push(`### Changes\n${other.join("\n")}`);
  return sections.join("\n\n");
}

export type CreateReleaseResult =
  | { readonly ok: true; readonly release: ReleaseRecord; readonly releases: readonly ReleaseRecord[] }
  | { readonly ok: false; readonly error: string };

/** Create a simulated GitHub Release from an existing Git tag. */
export function createReleaseFromTag(
  state: GitRepoState,
  tagName: string,
  existingReleases: readonly ReleaseRecord[],
  customTitle?: string,
  timestamp = Date.now(),
): CreateReleaseResult {
  if (!Object.hasOwn(state.refs.tags, tagName)) {
    return { ok: false, error: `Tag '${tagName}' does not exist locally.` };
  }
  if (existingReleases.some((r) => r.tagName === tagName)) {
    return { ok: false, error: `Release '${tagName}' already exists.` };
  }

  const commitHash = state.refs.tags[tagName];
  const tagMeta = state.refs.tagObjects?.[tagName];
  const previous =
    existingReleases.length > 0
      ? existingReleases[existingReleases.length - 1]
      : null;

  const release: ReleaseRecord = {
    tagName,
    commitHash,
    title: customTitle?.trim() || `${tagName}${tagMeta?.annotated && tagMeta.message ? ` — ${tagMeta.message}` : ""}`,
    notes: generateChangelog(state, tagName, previous?.commitHash ?? null),
    annotated: Boolean(tagMeta?.annotated),
    createdAt: timestamp,
  };

  return {
    ok: true,
    release,
    releases: [...existingReleases, release],
  };
}
