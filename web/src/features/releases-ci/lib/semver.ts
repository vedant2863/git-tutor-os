import type { BumpKind, SemVer } from "../types.ts";

const SEMVER_RE = /^v(\d+)\.(\d+)\.(\d+)$/;

/** Parse strict `vMAJOR.MINOR.PATCH` string or return `null`. */
export function parseSemVer(raw: string): SemVer | null {
  const match = SEMVER_RE.exec(raw.trim());
  if (!match) return null;
  return {
    major: Number.parseInt(match[1], 10),
    minor: Number.parseInt(match[2], 10),
    patch: Number.parseInt(match[3], 10),
  };
}

export function formatSemVer(ver: SemVer): string {
  return `v${ver.major}.${ver.minor}.${ver.patch}`;
}

export function bumpSemVer(raw: string, kind: BumpKind): string | null {
  const parsed = parseSemVer(raw);
  if (!parsed) return null;
  if (kind === "major") {
    return formatSemVer({ major: parsed.major + 1, minor: 0, patch: 0 });
  }
  if (kind === "minor") {
    return formatSemVer({ major: parsed.major, minor: parsed.minor + 1, patch: 0 });
  }
  return formatSemVer({
    major: parsed.major,
    minor: parsed.minor,
    patch: parsed.patch + 1,
  });
}

export function explainBump(kind: BumpKind): string {
  if (kind === "major") return "Breaking changes incompatible with previous version";
  if (kind === "minor") return "Backwards-compatible new features";
  return "Backwards-compatible bug fixes";
}
