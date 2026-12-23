# workspace-terminal Specification

## Purpose

Provides an interactive in-browser Git terminal with ghost-text single-command completion, a visual Working Directory / Staging / HEAD inspector, and an inline conflict marker resolver wired together into the live workspace page.

## Requirements

### Requirement: Context-Aware Terminal Prompt and Ghost-Text Completion
The terminal SHALL derive its prompt from `GitRepoState` (active branch, detached hash, and conflict/bisect mode) and compute a ghost-text suffix accepted via `Tab` when a mentor suggestion extends the current input.

#### Scenario: Showing active rebase mode in prompt
- **WHEN** `state.conflict.operation` is `"rebase"` on branch `feat`
- **THEN** the prompt displays `(REBASING)` alongside the active ref label

#### Scenario: Accepting a single-command ghost suggestion with Tab
- **WHEN** the active suggestion is `git rebase --continue` and the user has typed `git reb`
- **THEN** `getGhostSuffix` returns `ase --continue` and pressing `Tab` fills the full command into the input without submitting it automatically

### Requirement: Conflict Marker Parsing and Resolution
The workspace inspector SHALL parse `<<<<<<<`, `=======`, and `>>>>>>>` conflict blocks cleanly and resolve individual blocks to `current`, `incoming`, or `both` without mutating unrelated lines.

#### Scenario: Resolving a content conflict block
- **WHEN** a file contains one conflict block with current line `main` and incoming line `feat`
- **THEN** resolving with `"current"`, `"incoming"`, or `"both"` removes the conflict markers and outputs the chosen content while keeping surrounding lines intact

### Requirement: Three-Zone Repository Classification
`classifyRepoZones(state)` SHALL categorize every file across `working-dir`, `staging`, and `head` zones and surface conflict, modified, untracked, staged, and deleted statuses deterministically.

#### Scenario: File modified after staging
- **WHEN** a file is committed, modified in `workingDir`, and staged in `stagingIndex`
- **THEN** `classifyRepoZones` lists it in both `head` and `staging` with status `"staged"`

### Requirement: Connected Live Workspace Page
`web/src/app/page.tsx` SHALL mount the live workspace connecting the Git engine, DAG graph, commit details, terminal, 3-zone inspector, and conflict editor so learners can run commands immediately on `http://localhost:3000`.

#### Scenario: Running a command in the playground
- **WHEN** a learner runs `echo "hi" > note.txt`, `git add note.txt`, and `git commit -m "init"` in the terminal
- **THEN** the DAG graph, 3-zone inspector, and terminal output all update immediately in sync
