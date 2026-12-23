import type { ProgressSnapshot } from "../types.ts";
import {
  createEmptyProgress,
  deserializeProgress,
  serializeProgress,
} from "./store.ts";

const STORAGE_KEY = "git-tutor-os:progress:v1";

export function loadBrowserProgress(): ProgressSnapshot {
  if (typeof window === "undefined") return createEmptyProgress();
  try {
    return deserializeProgress(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return createEmptyProgress();
  }
}

export function saveBrowserProgress(snapshot: ProgressSnapshot): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, serializeProgress(snapshot));
  } catch {
    // Ignore storage quota or private-mode failures
  }
}
