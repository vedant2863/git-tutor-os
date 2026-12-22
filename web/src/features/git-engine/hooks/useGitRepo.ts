"use client";

import { useCallback, useState } from "react";
import type { GitCommandResult, GitRepoState } from "../types.ts";
import { executeCommand } from "../lib/execute.ts";
import { createEmptyRepo } from "../lib/state.ts";

export interface UseGitRepoResult {
  readonly state: GitRepoState;
  readonly history: readonly string[];
  readonly lastResult: GitCommandResult | null;
  readonly run: (rawInput: string) => GitCommandResult;
  readonly loadState: (nextState: GitRepoState) => void;
  readonly resetRepo: (initialState?: GitRepoState) => void;
}

export function useGitRepo(initialState?: GitRepoState): UseGitRepoResult {
  const [state, setState] = useState<GitRepoState>(
    () => initialState ?? createEmptyRepo(),
  );
  const [history, setHistory] = useState<readonly string[]>([]);
  const [lastResult, setLastResult] = useState<GitCommandResult | null>(null);

  const run = useCallback(
    (rawInput: string): GitCommandResult => {
      const trimmed = rawInput.trim();
      const result = executeCommand(state, rawInput);
      setState(result.nextState);
      setLastResult(result);
      if (trimmed) {
        setHistory((prev) => [...prev, trimmed]);
      }
      return result;
    },
    [state],
  );

  const loadState = useCallback((nextState: GitRepoState) => {
    setState(nextState);
    setLastResult(null);
  }, []);

  const resetRepo = useCallback((nextInitial?: GitRepoState) => {
    setState(nextInitial ?? createEmptyRepo());
    setHistory([]);
    setLastResult(null);
  }, []);

  return {
    state,
    history,
    lastResult,
    run,
    loadState,
    resetRepo,
  };
}
