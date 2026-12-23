# dag-graph Specification

## Purpose

Computes deterministic topological DAG layouts and renders an accessible interactive SVG commit graph and commit details inspector from immutable `GitRepoState`.

## Requirements

### Requirement: Pure Topological DAG Layout
`layoutCommitGraph(state, options?)` SHALL be a pure function with zero React or DOM imports that places child commits above parents, pins `main` or `master` to lane 0 when present, and computes Bezier edges without mutating `state`.

#### Scenario: Linear and branched commit layout
- **WHEN** a repository contains commits on `main` and a diverged `feature` branch
- **THEN** `main` commits stay on lane 0, `feature` commits occupy a separate lane, and merge commits draw edges to every parent

#### Scenario: Orphan commits remain visible when requested
- **WHEN** `git reset --hard` leaves unreachable commits in `state.commits` and `showOrphans` is true
- **THEN** orphan commits are marked `isOrphan: true` with dashed parent edges so learners can understand `reflog` recovery

### Requirement: Complete Git Ref and State Decorations
Each `DagNodeLayout` SHALL expose all local branches, remote-tracking refs, tags with annotated flag, `HEAD` and detached `HEAD` status, linked worktrees, and active bisect markers (`bad`, `good`, `current`).

#### Scenario: Annotated tag and remote tracking decorations
- **WHEN** a commit carries an annotated tag `v1.0.0` and is pointed to by `origin/main`
- **THEN** its node lists both `origin/main` in `remoteBranches` and `{ name: "v1.0.0", annotated: true }` in `tags`

#### Scenario: Active bisect markers
- **WHEN** `state.bisect.active` is true
- **THEN** layout nodes reflect `isBisectBad`, `isBisectGood`, and `isBisectCurrent` accurately

### Requirement: Accessible Interactive Commit Graph and Inspector
`CommitGraph` and `CommitDetails` SHALL render semantic ref badges with both text labels and visual shapes, support click and keyboard selection, display empty and conflict states clearly, and highlight any `highlightedRef` targeted by the mentor.

#### Scenario: Empty repository state
- **WHEN** `state.commits` is empty
- **THEN** `CommitGraph` renders a clear empty state explaining that the first commit will appear once created

#### Scenario: Selecting and inspecting a commit
- **WHEN** a learner clicks or presses Enter on a commit node
- **THEN** `CommitDetails` shows its hash, parents, author, message, tag annotation (if annotated), and changed files relative to its first parent
