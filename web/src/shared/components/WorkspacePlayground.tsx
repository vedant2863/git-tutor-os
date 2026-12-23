"use client";

import { useCallback, useMemo, useState } from "react";
import { RotateCcw } from "lucide-react";
import {
  createInitializedRepo,
  executeCommand,
  useGitRepo,
  type CommitHash,
  type GitRepoState,
} from "@/features/git-engine";
import { CommitDetails, CommitGraph } from "@/features/dag-graph";
import { GitTerminal, type TerminalEntry } from "@/features/terminal";
import {
  ConflictEditor,
  ThreeZonePanel,
} from "@/features/workspace-inspector";

function buildStarterRepo(): GitRepoState {
  let state = createInitializedRepo({
    workingDir: {
      "README.md": "# Git Tutor OS Sandbox\nPractice any Git command safely.\n",
    },
  });
  for (const cmd of [
    "git add README.md",
    'git commit -m "chore: initial sandbox commit"',
    "git switch -c feature/demo",
    'echo "console.log(\\"hello git\\");" > app.js',
    "git add app.js",
    'git commit -m "feat: add starter app file"',
    "git switch main",
  ]) {
    state = executeCommand(state, cmd).nextState;
  }
  return state;
}

function makeEntry(
  id: string,
  kind: TerminalEntry["kind"],
  text: string,
): TerminalEntry {
  return { id, kind, text, timestamp: Date.now() };
}

/**
 * Interactive Git playground connecting engine, DAG graph, commit details,
 * terminal, 3-zone inspector, and conflict editor.
 */
export function WorkspacePlayground() {
  const initialState = useMemo(() => buildStarterRepo(), []);
  const { state, history, runCommand, loadState } = useGitRepo(initialState);

  const [selectedCommit, setSelectedCommit] = useState<CommitHash | null>(
    initialState.refs.headCommit,
  );
  const [selectedPath, setSelectedPath] = useState<string | null>("README.md");
  const [entries, setEntries] = useState<readonly TerminalEntry[]>([
    makeEntry(
      "welcome-1",
      "system",
      "Git Tutor OS live sandbox ready. Try `git status`, `git merge feature/demo`, `git log --oneline --graph`, or `help`.",
    ),
  ]);

  const appendEntry = useCallback(
    (kind: TerminalEntry["kind"], text: string) => {
      setEntries((prev) => [
        ...prev,
        makeEntry(`${kind}-${prev.length}-${Date.now()}`, kind, text),
      ]);
    },
    [],
  );

  const handleRunCommand = useCallback(
    (raw: string) => {
      const result = runCommand(raw);
      setEntries((prev) => {
        const next: TerminalEntry[] = [
          ...prev,
          makeEntry(`cmd-${prev.length}-${Date.now()}`, "command", `$ ${raw}`),
        ];
        if (result.stdout) {
          next.push(
            makeEntry(`out-${next.length}-${Date.now()}`, "stdout", result.stdout),
          );
        }
        if (result.stderr) {
          next.push(
            makeEntry(`err-${next.length}-${Date.now()}`, "stderr", result.stderr),
          );
        }
        return next;
      });
      if (result.nextState.refs.headCommit) {
        setSelectedCommit(result.nextState.refs.headCommit);
      }
      if (result.nextState.conflictFiles.length > 0) {
        setSelectedPath(result.nextState.conflictFiles[0]);
      }
    },
    [runCommand],
  );

  const handleQuickStage = useCallback(
    (path: string) => {
      handleRunCommand(`git add ${path}`);
    },
    [handleRunCommand],
  );

  const handleSaveFile = useCallback(
    (path: string, nextContent: string) => {
      const updated: GitRepoState = {
        ...state,
        workingDir: {
          ...state.workingDir,
          [path]: nextContent,
        },
      };
      loadState(updated);
      const stillConflicted =
        nextContent.includes("<<<<<<<") || nextContent.includes(">>>>>>>");
      appendEntry(
        "system",
        stillConflicted
          ? `Saved ${path} (conflict markers still present).`
          : `Saved ${path}. Run 'git add ${path}' to stage your changes.`,
      );
    },
    [state, loadState, appendEntry],
  );

  const handleReset = useCallback(() => {
    const fresh = buildStarterRepo();
    loadState(fresh);
    setSelectedCommit(fresh.refs.headCommit);
    setSelectedPath("README.md");
    setEntries([
      makeEntry("reset-1", "system", "Sandbox reset to clean starter state."),
    ]);
  }, [loadState]);

  const activeFileContent =
    selectedPath && Object.hasOwn(state.workingDir, selectedPath)
      ? state.workingDir[selectedPath]
      : "";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-ink-primary">
            Interactive Git Workspace
          </h1>
          <p className="text-xs text-ink-muted">
            Safe in-browser sandbox — live DAG graph, 3-zone inspector, conflict resolver, and Git terminal.
          </p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1.5 rounded-md border border-border-subtle bg-surface-raised px-3 py-1.5 text-xs font-medium text-ink-secondary transition-colors hover:border-border-strong hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-400"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset Sandbox
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_300px]">
        <CommitGraph
          state={state}
          selectedCommit={selectedCommit}
          onSelectCommit={setSelectedCommit}
          className="min-h-[260px]"
        />
        <CommitDetails
          state={state}
          commitHash={selectedCommit}
          onSelectParent={setSelectedCommit}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.25fr_300px_1fr]">
        <GitTerminal
          state={state}
          entries={entries}
          history={history}
          onRunCommand={handleRunCommand}
          onClear={() => setEntries([])}
          className="min-h-[300px]"
        />
        <ThreeZonePanel
          state={state}
          selectedPath={selectedPath}
          onSelectFile={setSelectedPath}
          onQuickStage={handleQuickStage}
          className="min-h-[300px]"
        />
        <ConflictEditor
          path={selectedPath}
          content={activeFileContent}
          onSave={handleSaveFile}
          className="min-h-[300px]"
        />
      </div>
    </div>
  );
}
