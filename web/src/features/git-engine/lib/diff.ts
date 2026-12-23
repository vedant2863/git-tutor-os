import type { ConflictKind } from "../types.ts";
import {
  CONFLICT_END_PREFIX,
  CONFLICT_MID_LINE,
  CONFLICT_START_PREFIX,
} from "./state.ts";

export interface DiffLine {
  readonly kind: "context" | "add" | "remove";
  readonly text: string;
}

export interface ThreeWayFileMergeResult {
  readonly conflict: boolean;
  readonly conflictKind?: ConflictKind;
  readonly deleted: boolean;
  readonly content: string;
}

export interface ThreeWayTreeMergeResult {
  readonly mergedTree: Readonly<Record<string, string>>;
  readonly conflictFiles: readonly string[];
  readonly conflictKinds: Readonly<Record<string, ConflictKind>>;
}

function splitLines(text: string): string[] {
  if (text.length === 0) return [];
  const normalized = text.replace(/\r\n/g, "\n");
  const lines = normalized.split("\n");
  if (lines.length > 0 && lines[lines.length - 1] === "") {
    lines.pop();
  }
  return lines;
}

/** LCS-based line diff returning context, removed, and added lines. */
export function diffLines(oldText: string, newText: string): readonly DiffLine[] {
  const a = splitLines(oldText);
  const b = splitLines(newText);
  const m = a.length;
  const n = b.length;

  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array<number>(n + 1).fill(0),
  );

  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      if (a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      out.push({ kind: "context", text: a[i] });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      out.push({ kind: "remove", text: a[i] });
      i += 1;
    } else {
      out.push({ kind: "add", text: b[j] });
      j += 1;
    }
  }

  while (i < m) {
    out.push({ kind: "remove", text: a[i] });
    i += 1;
  }
  while (j < n) {
    out.push({ kind: "add", text: b[j] });
    j += 1;
  }

  return out;
}

export function formatUnifiedDiff(
  path: string,
  oldText: string | null,
  newText: string | null,
): string {
  if (oldText === newText) return "";

  const header: string[] = [`diff --git a/${path} b/${path}`];
  if (oldText === null) {
    header.push("new file mode 100644");
    header.push("--- /dev/null");
    header.push(`+++ b/${path}`);
  } else if (newText === null) {
    header.push("deleted file mode 100644");
    header.push(`--- a/${path}`);
    header.push("+++ /dev/null");
  } else {
    header.push(`--- a/${path}`);
    header.push(`+++ b/${path}`);
  }

  const lines = diffLines(oldText ?? "", newText ?? "");
  const oldCount = lines.filter((l) => l.kind !== "add").length;
  const newCount = lines.filter((l) => l.kind !== "remove").length;
  const oldStart = oldCount === 0 ? 0 : 1;
  const newStart = newCount === 0 ? 0 : 1;
  header.push(`@@ -${oldStart},${oldCount} +${newStart},${newCount} @@`);

  for (const line of lines) {
    const prefix =
      line.kind === "add" ? "+" : line.kind === "remove" ? "-" : " ";
    header.push(`${prefix}${line.text}`);
  }

  return header.join("\n");
}

export function diffTrees(
  oldTree: Readonly<Record<string, string>>,
  newTree: Readonly<Record<string, string>>,
  filterPaths?: readonly string[],
): string {
  const pathSet =
    filterPaths && filterPaths.length > 0
      ? new Set(filterPaths)
      : new Set([...Object.keys(oldTree), ...Object.keys(newTree)]);

  const chunks: string[] = [];
  for (const path of [...pathSet].sort()) {
    const oldVal = Object.hasOwn(oldTree, path) ? oldTree[path] : null;
    const newVal = Object.hasOwn(newTree, path) ? newTree[path] : null;
    const formatted = formatUnifiedDiff(path, oldVal, newVal);
    if (formatted) chunks.push(formatted);
  }
  return chunks.join("\n");
}

export function buildConflictContent(
  oursContent: string,
  theirsContent: string,
  theirsLabel: string,
  oursLabel = "HEAD",
): string {
  const oursNorm = oursContent.endsWith("\n")
    ? oursContent
    : oursContent.length > 0
      ? `${oursContent}\n`
      : "";
  const theirsNorm = theirsContent.endsWith("\n")
    ? theirsContent
    : theirsContent.length > 0
      ? `${theirsContent}\n`
      : "";
  return [
    `${CONFLICT_START_PREFIX} ${oursLabel}`,
    `${oursNorm}${CONFLICT_MID_LINE}`,
    `${theirsNorm}${CONFLICT_END_PREFIX} ${theirsLabel}`,
  ].join("\n");
}

export function threeWayMergeFile(
  base: string | undefined,
  ours: string | undefined,
  theirs: string | undefined,
  theirsLabel: string,
  oursLabel = "HEAD",
): ThreeWayFileMergeResult {
  if (ours === theirs) {
    return ours === undefined
      ? { conflict: false, deleted: true, content: "" }
      : { conflict: false, deleted: false, content: ours };
  }

  if (ours === base) {
    return theirs === undefined
      ? { conflict: false, deleted: true, content: "" }
      : { conflict: false, deleted: false, content: theirs };
  }

  if (theirs === base) {
    return ours === undefined
      ? { conflict: false, deleted: true, content: "" }
      : { conflict: false, deleted: false, content: ours };
  }

  const conflictKind: ConflictKind =
    base === undefined && ours !== undefined && theirs !== undefined
      ? "add/add"
      : "content";

  return {
    conflict: true,
    conflictKind,
    deleted: false,
    content: buildConflictContent(
      ours ?? "",
      theirs ?? "",
      theirsLabel,
      oursLabel,
    ),
  };
}

export function threeWayMergeTrees(
  baseTree: Readonly<Record<string, string>>,
  oursTree: Readonly<Record<string, string>>,
  theirsTree: Readonly<Record<string, string>>,
  theirsLabel: string,
  oursLabel = "HEAD",
): ThreeWayTreeMergeResult {
  const allPaths = new Set([
    ...Object.keys(baseTree),
    ...Object.keys(oursTree),
    ...Object.keys(theirsTree),
  ]);

  const mergedTree: Record<string, string> = {};
  const conflictFiles: string[] = [];
  const conflictKinds: Record<string, ConflictKind> = {};

  for (const path of [...allPaths].sort()) {
    const base = Object.hasOwn(baseTree, path) ? baseTree[path] : undefined;
    const ours = Object.hasOwn(oursTree, path) ? oursTree[path] : undefined;
    const theirs = Object.hasOwn(theirsTree, path)
      ? theirsTree[path]
      : undefined;

    const merged = threeWayMergeFile(
      base,
      ours,
      theirs,
      theirsLabel,
      oursLabel,
    );
    if (merged.conflict) {
      conflictFiles.push(path);
      conflictKinds[path] = merged.conflictKind ?? "content";
      mergedTree[path] = merged.content;
    } else if (!merged.deleted) {
      mergedTree[path] = merged.content;
    }
  }

  return { mergedTree, conflictFiles, conflictKinds };
}
