import type { ParsedCommand, ShellRedirect } from "../types.ts";

const DEFAULT_VALUE_FLAGS = new Set([
  "m",
  "message",
  "author",
  "n",
  "max-count",
  "onto",
  "format",
  "pretty",
]);

/**
 * Tokenize a shell command line supporting single/double quotes,
 * backslash escapes, and unquoted `>` / `>>` redirection operators.
 */
export function tokenize(raw: string): string[] {
  const tokens: string[] = [];
  let current = "";
  let hasToken = false;
  let quote: "'" | '"' | null = null;

  const flush = () => {
    if (hasToken) {
      tokens.push(current);
      current = "";
      hasToken = false;
    }
  };

  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];

    if (quote) {
      if (ch === quote) {
        quote = null;
        continue;
      }
      if (quote === '"' && ch === "\\" && i + 1 < raw.length) {
        const next = raw[i + 1];
        if (next === "n") {
          current += "\n";
        } else if (next === "t") {
          current += "\t";
        } else {
          current += next;
        }
        i += 1;
        continue;
      }
      current += ch;
      continue;
    }

    if (ch === "'" || ch === '"') {
      quote = ch;
      hasToken = true;
      continue;
    }

    if (ch === "\\" && i + 1 < raw.length) {
      const next = raw[i + 1];
      current += next === "n" ? "\n" : next;
      hasToken = true;
      i += 1;
      continue;
    }

    if (/\s/.test(ch)) {
      flush();
      continue;
    }

    if (ch === ">") {
      flush();
      if (raw[i + 1] === ">") {
        tokens.push(">>");
        i += 1;
      } else {
        tokens.push(">");
      }
      continue;
    }

    current += ch;
    hasToken = true;
  }

  flush();
  return tokens;
}

/**
 * Detect trailing `>` or `>>` redirection from a tokenized shell command.
 * Preserves redirection operators only when unquoted (call `tokenize` carefully).
 */
export function extractRedirect(raw: string): ShellRedirect | null {
  let quote: "'" | '"' | null = null;
  let redirectIndex = -1;
  let operator: ">" | ">>" = ">";

  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    if (quote) {
      if (ch === quote) quote = null;
      else if (quote === '"' && ch === "\\" && i + 1 < raw.length) i += 1;
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      continue;
    }
    if (ch === "\\" && i + 1 < raw.length) {
      i += 1;
      continue;
    }
    if (ch === ">") {
      redirectIndex = i;
      if (raw[i + 1] === ">") {
        operator = ">>";
        i += 1;
      } else {
        operator = ">";
      }
    }
  }

  if (redirectIndex === -1) return null;

  const opLen = operator.length;
  const before = raw.slice(0, redirectIndex).trim();
  const after = raw.slice(redirectIndex + opLen).trim();
  const targetTokens = tokenize(after);
  if (targetTokens.length === 0) return null;

  return {
    operator,
    target: targetTokens[0],
    beforeTokens: tokenize(before),
  };
}

/**
 * Parse positional arguments and flags (long `--foo`, `--foo=bar`, short `-a`,
 * combined short flags `-am "msg"`, and `--` end-of-options).
 */
export function parseArgs(
  args: readonly string[],
  valueFlags: ReadonlySet<string> = DEFAULT_VALUE_FLAGS,
): {
  readonly positionals: string[];
  readonly flags: Record<string, boolean | string>;
} {
  const positionals: string[] = [];
  const flags: Record<string, boolean | string> = {};
  let afterDoubleDash = false;

  for (let i = 0; i < args.length; i += 1) {
    const token = args[i];

    if (afterDoubleDash) {
      positionals.push(token);
      continue;
    }

    if (token === "--") {
      afterDoubleDash = true;
      continue;
    }

    if (token.startsWith("--") && token.length > 2) {
      const body = token.slice(2);
      const eqIdx = body.indexOf("=");
      if (eqIdx >= 0) {
        const key = body.slice(0, eqIdx);
        flags[key] = body.slice(eqIdx + 1);
      } else if (valueFlags.has(body) && i + 1 < args.length) {
        flags[body] = args[i + 1];
        i += 1;
      } else {
        flags[body] = true;
      }
      continue;
    }

    if (token.startsWith("-") && token.length > 1) {
      const chars = token.slice(1);
      for (let j = 0; j < chars.length; j += 1) {
        const ch = chars[j];
        if (valueFlags.has(ch)) {
          const rest = chars.slice(j + 1);
          if (rest.length > 0) {
            flags[ch] = rest.startsWith("=") ? rest.slice(1) : rest;
          } else if (i + 1 < args.length) {
            flags[ch] = args[i + 1];
            i += 1;
          } else {
            flags[ch] = true;
          }
          break;
        }
        flags[ch] = true;
      }
      continue;
    }

    positionals.push(token);
  }

  return { positionals, flags };
}

export function parseCommand(raw: string): ParsedCommand {
  const trimmed = raw.trim();
  const redirect = extractRedirect(trimmed);
  const tokens = tokenize(trimmed);
  const effectiveTokens = redirect ? redirect.beforeTokens : tokens;
  const program = effectiveTokens[0] ?? "";
  const isGit = program === "git";
  const subcommand = isGit ? (effectiveTokens[1] ?? "") : "";
  const args = isGit
    ? effectiveTokens.slice(2)
    : effectiveTokens.slice(1);
  const { positionals, flags } = parseArgs(args);

  return {
    raw: trimmed,
    tokens,
    program,
    subcommand,
    args,
    positionals,
    flags,
    redirect,
  };
}

export function hasFlag(
  flags: Readonly<Record<string, boolean | string>>,
  ...names: string[]
): boolean {
  return names.some((name) => Boolean(flags[name]));
}

export function getStringFlag(
  flags: Readonly<Record<string, boolean | string>>,
  ...names: string[]
): string | undefined {
  for (const name of names) {
    const val = flags[name];
    if (typeof val === "string") return val;
  }
  return undefined;
}
