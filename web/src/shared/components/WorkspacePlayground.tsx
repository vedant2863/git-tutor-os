"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { MessageSquare, Rocket, RotateCcw } from "lucide-react";
import {
  useGitRepo,
  type CommitHash,
  type GitRepoState,
} from "@/features/git-engine";
import { CommitDetails, CommitGraph } from "@/features/dag-graph";
import {
  ALL_LABS,
  evaluateLab,
  getDefaultLab,
  getLabById,
  LabSidebar,
  type LabEvaluationSummary,
} from "@/features/labs";
import {
  dispatchMentorRpc,
  explainRepoState,
  getNextHint,
  MentorPanel,
  respondOffline,
  type HintLevel,
  type MentorMessage,
} from "@/features/mentor";
import {
  createEmptyProgress,
  getCompletedLabIds,
  loadBrowserProgress,
  recordAttempt,
  recordLabCompletion,
  saveBrowserProgress,
  type ProgressSnapshot,
} from "@/features/progress";
import {
  createInitialDeployState,
  createReleaseFromTag,
  deployToRender,
  ReleasesCiPanel,
  rollbackRender,
  type DeployEnvironment,
  type ReleaseRecord,
  type RenderDeploymentState,
} from "@/features/releases-ci";
import {
  GitTerminal,
  type CommandSuggestion,
  type TerminalEntry,
} from "@/features/terminal";
import {
  ConflictEditor,
  ThreeZonePanel,
} from "@/features/workspace-inspector";

function makeEntry(
  id: string,
  kind: TerminalEntry["kind"],
  text: string,
): TerminalEntry {
  return { id, kind, text, timestamp: Date.now() };
}

function makeMentorMsg(
  role: MentorMessage["role"],
  text: string,
  extra?: Partial<Pick<MentorMessage, "hintLevel" | "suggestedCommand" | "highlightRef">>,
): MentorMessage {
  return {
    id: `${role}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    role,
    text,
    timestamp: Date.now(),
    ...extra,
  };
}

function initialSelectedFile(state: GitRepoState): string | null {
  if (state.conflictFiles.length > 0) return state.conflictFiles[0];
  const files = Object.keys(state.workingDir).sort();
  return files[0] ?? null;
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Interactive Git Tutor OS workspace connecting all 8-phase labs, progress
 * persistence, DAG graph, terminal (with Tab ghost-text suggestions), 3-zone
 * inspector, conflict editor, Releases & Render CI/CD, and Ducky Mentor.
 */
export function WorkspacePlayground() {
  const defaultLab = useMemo(() => getDefaultLab(), []);
  const initialRepo = useMemo(() => defaultLab.createInitialState(), [defaultLab]);

  const [activeLabId, setActiveLabId] = useState<string>(defaultLab.id);
  const activeLab = useMemo(
    () => getLabById(activeLabId) ?? defaultLab,
    [activeLabId, defaultLab],
  );

  const { state, history, runCommand, loadState } = useGitRepo(initialRepo);

  const [selectedCommit, setSelectedCommit] = useState<CommitHash | null>(
    initialRepo.refs.headCommit,
  );
  const [highlightedRef, setHighlightedRef] = useState<string | null>(null);
  const [suggestion, setSuggestion] = useState<CommandSuggestion | null>(null);
  const [selectedPath, setSelectedPath] = useState<string | null>(
    initialSelectedFile(initialRepo),
  );
  const [evaluation, setEvaluation] = useState<LabEvaluationSummary | null>(null);
  const [progress, setProgress] = useState<ProgressSnapshot>(() =>
    createEmptyProgress(),
  );
  const [showReleases, setShowReleases] = useState(false);
  const [showMentor, setShowMentor] = useState(true);
  const [hintLevel, setHintLevel] = useState<HintLevel>(1);
  const [mentorMessages, setMentorMessages] = useState<readonly MentorMessage[]>([
    makeMentorMsg(
      "mentor",
      `Hi! I'm Ducky. We're resuming your paused rebase conflict in rebase-demo.txt. Ask me anything or tap Next Hint — I'll nudge you one step at a time.`,
    ),
  ]);
  const [releases, setReleases] = useState<readonly ReleaseRecord[]>([]);
  const [deployState, setDeployState] = useState<RenderDeploymentState>(() =>
    createInitialDeployState(),
  );
  const [entries, setEntries] = useState<readonly TerminalEntry[]>([
    makeEntry(
      "welcome-1",
      "system",
      `Loaded Phase ${defaultLab.phase}: ${defaultLab.title}. Inspect the conflict, edit, stage, and run 'git rebase --continue' (or explore '--skip' / '--abort').`,
    ),
  ]);

  useEffect(() => {
    setProgress(loadBrowserProgress());
  }, []);

  const appendEntry = useCallback(
    (kind: TerminalEntry["kind"], text: string) => {
      setEntries((prev) => [
        ...prev,
        makeEntry(`${kind}-${prev.length}-${Date.now()}`, kind, text),
      ]);
    },
    [],
  );

  const loadLab = useCallback(
    (labId: string) => {
      const target = getLabById(labId);
      if (!target) return;
      const fresh = target.createInitialState();
      setActiveLabId(target.id);
      loadState(fresh);
      setSelectedCommit(fresh.refs.headCommit);
      setHighlightedRef(null);
      setSuggestion(null);
      setSelectedPath(initialSelectedFile(fresh));
      setEvaluation(null);
      setHintLevel(1);
      setMentorMessages([
        makeMentorMsg(
          "mentor",
          `Switched to Phase ${target.phase}: ${target.title}. Tap Next Hint whenever you want a nudge!`,
        ),
      ]);
      setReleases([]);
      setDeployState(createInitialDeployState());
      setShowReleases(target.phase === 5 || target.phase === 6);
      setEntries([
        makeEntry(
          `lab-${target.id}-${Date.now()}`,
          "system",
          `Loaded Phase ${target.phase}: ${target.title}. ${target.goal}`,
        ),
      ]);
    },
    [loadState],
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
      if (suggestion && raw.trim() === suggestion.command) {
        setSuggestion(null);
      }
    },
    [runCommand, suggestion],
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

  const handleRunChecks = useCallback(() => {
    const summary = evaluateLab(activeLab, state);
    setEvaluation(summary);
    setProgress((prev) => {
      const next = summary.allPassed
        ? recordLabCompletion(prev, activeLab.id, todayIsoDate())
        : recordAttempt(prev, activeLab.id, hintLevel);
      saveBrowserProgress(next);
      return next;
    });
    appendEntry(
      "system",
      summary.allPassed
        ? `Checks passed (${summary.passed}/${summary.total}) — saved to progress!`
        : `Checks: ${summary.passed}/${summary.total} passed. Review failing items in the Labs panel.`,
    );
  }, [activeLab, state, hintLevel, appendEntry]);

  const rpcHandlers = useMemo(
    () => ({
      onHighlightCommit: (ref: string) => setHighlightedRef(ref),
      onSuggestCommand: (command: string, description: string) =>
        setSuggestion({ command, ghostSuffix: command, description }),
      onRunChecks: handleRunChecks,
      onOpenLab: loadLab,
    }),
    [handleRunChecks, loadLab],
  );

  const applyMentorReply = useCallback(
    (reply: ReturnType<typeof getNextHint>, usedLevel: HintLevel) => {
      setMentorMessages((prev) => [
        ...prev,
        makeMentorMsg("mentor", reply.text, {
          hintLevel: reply.hintKind ? usedLevel : undefined,
          suggestedCommand: reply.suggestedCommand,
          highlightRef: reply.highlightRef,
        }),
      ]);
      setHintLevel(reply.nextLevel);
      if (reply.highlightRef) {
        dispatchMentorRpc("highlight_commit", { ref: reply.highlightRef }, rpcHandlers);
      }
      if (reply.suggestedCommand) {
        dispatchMentorRpc(
          "suggest_command",
          { command: reply.suggestedCommand, description: "Ducky hint — press Tab to accept" },
          rpcHandlers,
        );
      }
    },
    [rpcHandlers],
  );

  const handleRequestHint = useCallback(() => {
    const reply = getNextHint(activeLab, hintLevel, state);
    applyMentorReply(reply, hintLevel);
  }, [activeLab, hintLevel, state, applyMentorReply]);

  const handleExplainState = useCallback(() => {
    const text = explainRepoState(state);
    setMentorMessages((prev) => [...prev, makeMentorMsg("mentor", text)]);
    if (state.refs.headCommit) {
      dispatchMentorRpc("highlight_commit", { ref: state.refs.headCommit }, rpcHandlers);
    }
  }, [state, rpcHandlers]);

  const handleMentorMessage = useCallback(
    (raw: string) => {
      setMentorMessages((prev) => [...prev, makeMentorMsg("user", raw)]);
      const reply = respondOffline(activeLab, hintLevel, state, raw);
      applyMentorReply(reply, hintLevel);
    },
    [activeLab, hintLevel, state, applyMentorReply],
  );

  const handleCreateRelease = useCallback(
    (tagName: string) => {
      const res = createReleaseFromTag(state, tagName, releases);
      if (!res.ok) {
        appendEntry("stderr", res.error);
        return;
      }
      setReleases(res.releases);
      appendEntry("system", `Created GitHub Release ${res.release.title}.`);
    },
    [state, releases, appendEntry],
  );

  const handleDeploy = useCallback(
    (environment: DeployEnvironment, version: string) => {
      const res = deployToRender(deployState, environment, version);
      setDeployState(res.nextState);
      appendEntry(
        res.ok ? "system" : "stderr",
        res.ok
          ? `CI passed — deployed ${version} to Render (${environment}).`
          : `CI failed — deployment of ${version} blocked.`,
      );
    },
    [deployState, appendEntry],
  );

  const handleRollback = useCallback(
    (environment: DeployEnvironment, version: string) => {
      const res = rollbackRender(deployState, environment, version);
      if (!res.ok) {
        appendEntry("stderr", res.error ?? "Rollback failed.");
        return;
      }
      setDeployState(res.nextState);
      appendEntry("system", `Rolled back Render (${environment}) to ${version}.`);
    },
    [deployState, appendEntry],
  );

  const activeFileContent =
    selectedPath && Object.hasOwn(state.workingDir, selectedPath)
      ? state.workingDir[selectedPath]
      : "";

  const completedLabIds = useMemo(() => getCompletedLabIds(progress), [progress]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-ink-primary">
            Git Tutor OS — 8-Phase Interactive Labs
          </h1>
          <p className="text-xs text-ink-muted">
            Phase {activeLab.phase}: {activeLab.summary}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowMentor((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-400 ${
              showMentor
                ? "border-amber-400/60 bg-amber-500/15 text-amber-300"
                : "border-border-subtle bg-surface-raised text-ink-secondary hover:border-border-strong hover:text-ink-primary"
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
            Ducky
          </button>
          <button
            type="button"
            onClick={() => setShowReleases((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-400 ${
              showReleases
                ? "border-cobalt-400/60 bg-cobalt-500/15 text-cobalt-300"
                : "border-border-subtle bg-surface-raised text-ink-secondary hover:border-border-strong hover:text-ink-primary"
            }`}
          >
            <Rocket className="h-3.5 w-3.5" aria-hidden="true" />
            Releases &amp; CI
          </button>
          <button
            type="button"
            onClick={() => loadLab(activeLab.id)}
            className="inline-flex items-center gap-1.5 rounded-md border border-border-subtle bg-surface-raised px-3 py-1.5 text-xs font-medium text-ink-secondary transition-colors hover:border-border-strong hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-400"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset Active Lab
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[290px_1fr]">
        <LabSidebar
          labs={ALL_LABS}
          activeLab={activeLab}
          evaluation={evaluation}
          completedLabIds={completedLabIds}
          streakDays={progress.streak.currentDays}
          onSelectLab={loadLab}
          onRunChecks={handleRunChecks}
          onResetLab={() => loadLab(activeLab.id)}
          className="xl:max-h-[840px]"
        />

        <div className="flex min-w-0 flex-col gap-4">
          {showMentor && (
            <MentorPanel
              messages={mentorMessages}
              currentHintLevel={hintLevel}
              onSendMessage={handleMentorMessage}
              onRequestHint={handleRequestHint}
              onExplainState={handleExplainState}
              onRunChecks={handleRunChecks}
            />
          )}

          {showReleases && (
            <ReleasesCiPanel
              state={state}
              releases={releases}
              deployState={deployState}
              onCreateRelease={handleCreateRelease}
              onDeploy={handleDeploy}
              onRollback={handleRollback}
            />
          )}

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_280px]">
            <CommitGraph
              state={state}
              selectedCommit={selectedCommit}
              highlightedRef={highlightedRef}
              onSelectCommit={setSelectedCommit}
              className="min-h-[260px]"
            />
            <CommitDetails
              state={state}
              commitHash={selectedCommit}
              onSelectParent={setSelectedCommit}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.2fr_260px_1fr]">
            <GitTerminal
              state={state}
              entries={entries}
              history={history}
              suggestion={suggestion}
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
      </div>
    </div>
  );
}
