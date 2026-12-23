import { normalizePath } from "./state.ts";

export interface IgnoreMatch {
  readonly lineNumber: number;
  readonly pattern: string;
  readonly ignored: boolean;
}

function globToRegExp(glob: string): RegExp {
  let expr = "";
  let i = 0;
  while (i < glob.length) {
    const ch = glob[i];
    if (ch === "*") {
      if (glob[i + 1] === "*") {
        expr += ".*";
        i += 2;
        if (glob[i] === "/") i += 1;
      } else {
        expr += "[^/]*";
        i += 1;
      }
    } else if (ch === "?") {
      expr += "[^/]";
      i += 1;
    } else if (/[.+^${}()|[\]\\]/.test(ch)) {
      expr += `\\${ch}`;
      i += 1;
    } else {
      expr += ch;
      i += 1;
    }
  }
  return new RegExp(`^${expr}$`);
}

function matchesPattern(filePath: string, rawPattern: string): boolean {
  const dirOnly = rawPattern.endsWith("/");
  const trimmed = dirOnly ? rawPattern.slice(0, -1) : rawPattern;
  const anchored = trimmed.startsWith("/");
  const clean = anchored ? trimmed.slice(1) : trimmed;
  if (!clean) return false;

  const hasSlash = clean.includes("/");
  const matcher = globToRegExp(clean);

  if (dirOnly) {
    const parts = filePath.split("/");
    if (anchored) {
      return parts.length > 1 && matcher.test(parts[0]);
    }
    // Match directory prefix at any depth
    for (let i = 0; i < parts.length - 1; i += 1) {
      const sub = parts.slice(0, i + 1).join("/");
      if (matcher.test(parts[i]) || matcher.test(sub)) return true;
    }
    return matcher.test(filePath);
  }

  if (anchored || hasSlash) {
    return matcher.test(filePath);
  }

  const baseName = filePath.split("/").pop() ?? filePath;
  return matcher.test(baseName) || matcher.test(filePath);
}

/**
 * Evaluate a `.gitignore` file against a repo-relative path.
 * Later rules override earlier ones, supporting `#` comments, trailing `/`,
 * leading `/`, `*`, `**`, `?`, and `!` negation.
 */
export function matchIgnoreRule(
  rawPath: string,
  gitignoreContent: string | undefined,
): IgnoreMatch | null {
  if (!gitignoreContent) return null;
  const filePath = normalizePath(rawPath);
  const lines = gitignoreContent.replace(/\r\n/g, "\n").split("\n");
  let lastMatch: IgnoreMatch | null = null;

  for (let i = 0; i < lines.length; i += 1) {
    const trimmed = lines[i].trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const isNegated = trimmed.startsWith("!");
    const pattern = isNegated ? trimmed.slice(1) : trimmed;
    if (!pattern) continue;

    if (matchesPattern(filePath, pattern)) {
      lastMatch = {
        lineNumber: i + 1,
        pattern: trimmed,
        ignored: !isNegated,
      };
    }
  }

  return lastMatch;
}

export function isIgnored(
  rawPath: string,
  gitignoreContent: string | undefined,
): boolean {
  return matchIgnoreRule(rawPath, gitignoreContent)?.ignored === true;
}
