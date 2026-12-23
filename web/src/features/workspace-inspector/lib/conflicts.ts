import type { ConflictBlock } from "../types.ts";

export interface ParsedConflictBlock extends ConflictBlock {
  readonly startLine: number;
  readonly separatorLine: number;
  readonly endLine: number;
  readonly oursLabel: string;
  readonly theirsLabel: string;
}

export type ConflictChoice = "current" | "incoming" | "both";

/**
 * Parse `<<<<<<<` / `=======` / `>>>>>>>` conflict blocks in a file.
 * Zero React/DOM imports so Node unit tests run directly.
 */
export function parseConflictBlocks(
  path: string,
  content: string,
): readonly ParsedConflictBlock[] {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: ParsedConflictBlock[] = [];

  let i = 0;
  let blockIndex = 0;
  while (i < lines.length) {
    if (!lines[i].startsWith("<<<<<<<")) {
      i += 1;
      continue;
    }

    const startLine = i;
    const oursLabel = lines[i].slice(7).trim() || "HEAD";
    let separatorLine = -1;
    let endLine = -1;

    for (let j = i + 1; j < lines.length; j += 1) {
      if (separatorLine === -1 && lines[j].trim() === "=======") {
        separatorLine = j;
      } else if (separatorLine !== -1 && lines[j].startsWith(">>>>>>>")) {
        endLine = j;
        break;
      }
    }

    if (separatorLine !== -1 && endLine !== -1) {
      const theirsLabel = lines[endLine].slice(7).trim() || "incoming";
      blocks.push({
        id: `${path}#${blockIndex}`,
        path,
        startLine,
        separatorLine,
        endLine,
        oursLabel,
        theirsLabel,
        currentContent: lines.slice(startLine + 1, separatorLine).join("\n"),
        incomingContent: lines.slice(separatorLine + 1, endLine).join("\n"),
        resolution: "unresolved",
      });
      blockIndex += 1;
      i = endLine + 1;
    } else {
      i += 1;
    }
  }

  return blocks;
}

/**
 * Replace a single parsed conflict block in `content` with the chosen side.
 */
export function resolveConflictBlock(
  content: string,
  block: ParsedConflictBlock,
  choice: ConflictChoice,
): string {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const replacementLines =
    choice === "current"
      ? block.currentContent.length > 0
        ? block.currentContent.split("\n")
        : []
      : choice === "incoming"
        ? block.incomingContent.length > 0
          ? block.incomingContent.split("\n")
          : []
        : [
            ...(block.currentContent.length > 0
              ? block.currentContent.split("\n")
              : []),
            ...(block.incomingContent.length > 0
              ? block.incomingContent.split("\n")
              : []),
          ];

  const next = [
    ...lines.slice(0, block.startLine),
    ...replacementLines,
    ...lines.slice(block.endLine + 1),
  ];
  return next.join("\n");
}

/**
 * Resolve every conflict block in `content` with the same choice.
 */
export function resolveAllConflicts(
  path: string,
  content: string,
  choice: ConflictChoice,
): string {
  let current = content;
  while (true) {
    const blocks = parseConflictBlocks(path, current);
    if (blocks.length === 0) break;
    current = resolveConflictBlock(current, blocks[0], choice);
  }
  return current;
}
