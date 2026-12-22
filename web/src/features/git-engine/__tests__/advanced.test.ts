import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";
import { executeCommand } from "../lib/execute.ts";
import { toRepoSnapshot } from "../lib/snapshot.ts";
import { createInitializedRepo, makeCommit } from "../lib/state.ts";
import type { GitRepoState } from "../types.ts";

function run(state: GitRepoState, command: string) {
  const before = structuredClone(state);
  const res = executeCommand(state, command);
  assert.deepEqual(
    state,
    before,
    `input state must never be mutated by: ${command}`,
  );
  return res;
}

function runOk(state: GitRepoState, command: string): GitRepoState {
  const res = run(state, command);
  assert.equal(res.ok, true, `expected ok for "${command}", stderr: ${res.stderr}, stdout: ${res.stdout}`);
  return res.nextState;
}

function buildLinearRepoWithBadCommit(): {
  state: GitRepoState;
  hashes: string[];
  culpritHash: string;
} {
  let state = createInitializedRepo();
  const hashes: string[] = [];
  let parent: string | null = null;

  for (let i = 0; i < 6; i += 1) {
    const isBad = i >= 3;
    const { commit, nextSeq } = makeCommit(state, {
      message: `commit ${i}`,
      parents: parent ? [parent] : [],
      tree: { "status.txt": isBad ? "BROKEN\n" : "OK\n" },
      isBad,
    });
    parent = commit.hash;
    hashes.push(commit.hash);
    state = {
      ...state,
      commits: { ...state.commits, [commit.hash]: commit },
      refs: {
        ...state.refs,
        headBranch: "main",
        headCommit: commit.hash,
        branches: { main: commit.hash },
      },
      worktrees: state.worktrees.map((wt) =>
        wt.isMain ? { ...wt, commitHash: commit.hash } : wt,
      ),
      workingDir: { ...commit.tree },
      stagingIndex: { ...commit.tree },
      nextSeq,
    };
  }
  return { state, hashes, culpritHash: hashes[3] };
}

function parsePythonRepoSnapshotFields(): string[] {
  const modelsPath = resolve(
    import.meta.dirname,
    "../../../../../agent/src/ducky_agent/domain/models.py",
  );
  const source = readFileSync(modelsPath, "utf8");
  const classMatch = /class RepoSnapshot:([\s\S]*?)(?:\n\n|\n@dataclass|$)/.exec(source);
  assert.ok(classMatch, "RepoSnapshot dataclass must exist in models.py");
  const fields: string[] = [];
  for (const line of classMatch[1].split("\n")) {
    const fieldMatch = /^\s{4}([a-z_]+)\s*:/.exec(line);
    if (fieldMatch) fields.push(fieldMatch[1]);
  }
  return fields;
}

describe("git-engine advanced commands & RepoSnapshot contract", () => {
  it("recovers lost commits via reflog after git reset --hard", () => {
    let state = createInitializedRepo();
    state = runOk(state, 'echo "v1" > file.txt');
    state = runOk(state, "git add .");
    state = runOk(state, 'git commit -m "initial"');
    const c1 = state.refs.headCommit!;

    state = runOk(state, 'echo "precious work" > lost.txt');
    state = runOk(state, "git add .");
    state = runOk(state, 'git commit -m "important commit"');
    const lostHash = state.refs.headCommit!;

    state = runOk(state, "git reset --hard HEAD~1");
    assert.equal(state.refs.headCommit, c1);
    assert.equal(Object.hasOwn(state.workingDir, "lost.txt"), false);

    const reflog = run(state, "git reflog");
    assert.equal(reflog.ok, true);
    assert.match(reflog.stdout, new RegExp(lostHash.slice(0, 7)));
    assert.match(reflog.stdout, /important commit/);

    // Recover via reset --hard <hash>
    const recovered = runOk(state, `git reset --hard ${lostHash}`);
    assert.equal(recovered.refs.headCommit, lostHash);
    assert.equal(run(recovered, "cat lost.txt").stdout, "precious work\n");

    // Also recover onto a new branch via switch -c
    const branched = runOk(state, `git switch -c recover ${lostHash}`);
    assert.equal(branched.refs.headBranch, "recover");
    assert.equal(branched.refs.headCommit, lostHash);
    assert.equal(run(branched, "cat lost.txt").stdout, "precious work\n");

    // reflog -n limits output lines
    const limited = run(recovered, "git reflog -n 2");
    assert.equal(limited.stdout.split("\n").length, 2);
  });

  it("finds the exact culprit commit with git bisect binary search and resets", () => {
    const { state: initial, hashes, culpritHash } = buildLinearRepoWithBadCommit();
    let state = runOk(initial, `git bisect start HEAD ${hashes[0]}`);
    assert.equal(state.bisect?.active, true);

    let steps = 0;
    while (state.bisect && !state.bisect.culprit && steps < 10) {
      steps += 1;
      const currentHash = state.bisect.current!;
      const isBad = Boolean(state.commits[currentHash]?.isBad);
      state = runOk(state, isBad ? "git bisect bad" : "git bisect good");
    }

    assert.equal(state.bisect?.culprit, culpritHash);
    assert.equal(state.meta.bisectCulprit, culpritHash);

    const status = run(state, "git bisect log");
    assert.equal(status.ok, true);
    assert.match(status.stdout, new RegExp(`culprit: ${culpritHash.slice(0, 7)}`));

    state = runOk(state, "git bisect reset main");
    assert.equal(state.bisect, null);
    assert.equal(state.refs.headBranch, "main");
    assert.equal(state.refs.detached, false);
    assert.equal(state.refs.headCommit, hashes.at(-1));
  });

  it("manages linked worktrees with add, list, and remove", () => {
    let state = createInitializedRepo();
    state = runOk(state, 'echo "main" > main.txt');
    state = runOk(state, "git add .");
    state = runOk(state, 'git commit -m "init"');

    assert.match(run(state, "git worktree list").stdout, /\/repo\s+.*\[main\]/);

    state = runOk(state, "git worktree add -b hotfix /wt/hotfix");
    assert.equal(state.worktrees.length, 2);
    assert.ok(Object.hasOwn(state.refs.branches, "hotfix"));
    assert.match(run(state, "git worktree list").stdout, /\/wt\/hotfix\s+.*\[hotfix\]/);

    // Duplicate path and removing main worktree must fail
    assert.equal(run(state, "git worktree add /wt/hotfix").ok, false);
    assert.equal(run(state, "git worktree remove /repo").ok, false);

    // Branch already checked out in main worktree cannot be added to another
    assert.equal(run(state, "git worktree add /wt/dup main").ok, false);

    state = runOk(state, "git worktree remove /wt/hotfix");
    assert.equal(state.worktrees.length, 1);
  });

  it("supports remote add, fetch, pull, push, and --force-with-lease", () => {
    let state = createInitializedRepo();
    state = runOk(state, 'echo "v1" > readme.md');
    state = runOk(state, "git add .");
    state = runOk(state, 'git commit -m "v1"');
    const c1 = state.refs.headCommit!;

    state = runOk(
      state,
      "git remote add origin https://example.com/learner/repo.git",
    );
    assert.equal(run(state, "git remote").stdout, "origin");
    assert.match(run(state, "git remote -v").stdout, /origin\thttps:\/\/example\.com\/learner\/repo\.git \(fetch\)/);
    assert.equal(run(state, "git remote add origin https://dup.example").ok, false);

    // Initial push with -u
    const pushRes = run(state, "git push -u origin main");
    assert.equal(pushRes.ok, true);
    assert.match(pushRes.stdout, /set up to track 'origin\/main'/);
    state = pushRes.nextState;
    assert.equal(state.remotes.origin.branches.main, c1);
    assert.equal(state.remotes.origin.trackingBranch, "main");

    // Fetch updates lastFetch
    state = runOk(state, "git fetch origin");
    assert.ok(state.remotes.origin.lastFetch);

    // Simulate remote moving ahead -> pull fast-forwards
    const { commit: remoteCommit, nextSeq } = makeCommit(state, {
      message: "remote commit",
      parents: [c1],
      tree: { "readme.md": "v2-remote\n" },
    });
    state = {
      ...state,
      commits: { ...state.commits, [remoteCommit.hash]: remoteCommit },
      remotes: {
        ...state.remotes,
        origin: {
          ...state.remotes.origin,
          branches: { main: remoteCommit.hash },
        },
      },
      nextSeq,
    };

    state = runOk(state, "git pull origin main");
    assert.equal(state.refs.headCommit, remoteCommit.hash);
    assert.equal(state.meta.lastPullType, "fast-forward");
    assert.equal(run(state, "cat readme.md").stdout, "v2-remote\n");

    // Diverge locally from remote -> normal push rejected, --force-with-lease succeeds
    const { commit: localCommit, nextSeq: seq2 } = makeCommit(state, {
      message: "rewritten local commit",
      parents: [c1],
      tree: { "readme.md": "v2-local\n" },
    });
    state = {
      ...state,
      commits: { ...state.commits, [localCommit.hash]: localCommit },
      refs: {
        ...state.refs,
        headCommit: localCommit.hash,
        branches: { main: localCommit.hash },
      },
      workingDir: { ...localCommit.tree },
      stagingIndex: { ...localCommit.tree },
      nextSeq: seq2,
    };

    const rejected = run(state, "git push origin main");
    assert.equal(rejected.ok, false);
    assert.match(rejected.stderr, /non-fast-forward/);

    const leased = run(state, "git push --force-with-lease origin main");
    assert.equal(leased.ok, true);
    assert.match(leased.stdout, /forced update/);
    assert.equal(leased.nextState.remotes.origin.branches.main, localCommit.hash);
    assert.equal(leased.nextState.meta.forcePushed, true);
    assert.equal(leased.nextState.meta.lastPushForceWithLease, true);
  });

  it("produces RepoSnapshot matching agent/src/ducky_agent/domain/models.py", () => {
    const pyFields = parsePythonRepoSnapshotFields();
    const expectedTsFields = [
      "lab_id",
      "lab_title",
      "branch",
      "head_commit",
      "detached_head",
      "staged_files",
      "unstaged_files",
      "untracked_files",
      "conflicted_files",
      "recent_commands",
    ];

    // Every TS snapshot field must exist in Python RepoSnapshot in the same order;
    // the only extra Python field is the optional `checks: CheckSummary | None = None`.
    assert.deepEqual(
      pyFields.filter((f) => f !== "checks"),
      expectedTsFields,
    );

    let state = createInitializedRepo();
    state = runOk(state, 'echo "base" > tracked.txt');
    state = runOk(state, "git add tracked.txt");
    state = runOk(state, 'git commit -m "base"');
    state = runOk(state, 'echo "staged" > staged.txt');
    state = runOk(state, "git add staged.txt");
    state = runOk(state, 'echo "modified" > tracked.txt');
    state = runOk(state, 'echo "new" > untracked.txt');

    const snapshot = toRepoSnapshot(state, {
      labId: "lab-01",
      labTitle: "First Commit",
      maxRecentCommands: 3,
    });

    assert.deepEqual(Object.keys(snapshot), expectedTsFields);
    assert.equal(snapshot.lab_id, "lab-01");
    assert.equal(snapshot.lab_title, "First Commit");
    assert.equal(snapshot.branch, "main");
    assert.equal(snapshot.head_commit, state.refs.headCommit);
    assert.equal(snapshot.detached_head, false);
    assert.deepEqual(snapshot.staged_files, ["staged.txt"]);
    assert.deepEqual(snapshot.unstaged_files, ["tracked.txt"]);
    assert.deepEqual(snapshot.untracked_files, ["untracked.txt"]);
    assert.deepEqual(snapshot.conflicted_files, []);
    assert.equal(snapshot.recent_commands.length, 3);
  });
});
