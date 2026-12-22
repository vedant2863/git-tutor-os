"""Pure formatter turning a ``RepoSnapshot`` into concise LLM turn context."""

from __future__ import annotations

from ducky_agent.domain.models import CheckSummary, RepoSnapshot


def _format_file_group(label: str, files: tuple[str, ...], max_files: int) -> str | None:
    """Format a single working-tree zone or return None if empty."""
    if not files:
        return None
    if max_files <= 0:
        return f"{label}: {len(files)} file(s)"
    shown = list(files[:max_files])
    overflow = len(files) - len(shown)
    summary = ", ".join(shown)
    if overflow > 0:
        summary = f"{summary} (+{overflow} more)"
    return f"{label}: {summary}"


def _format_checks(checks: CheckSummary | None) -> str | None:
    """Format the active lab check summary when available."""
    if checks is None:
        return None
    base = f"Checks: {checks.passed}/{checks.total} passed"
    if checks.failing_checks:
        return f"{base} | Failing: {', '.join(checks.failing_checks)}"
    return base


def build_repo_context(
    snapshot: RepoSnapshot,
    *,
    max_commands: int = 5,
    max_files: int = 6,
) -> str:
    """Render a compact, deterministic repository snapshot for a mentor turn."""
    head_label = f"{snapshot.head_commit} (detached HEAD)" if snapshot.detached_head else snapshot.head_commit
    lines = [
        f"Lab: {snapshot.lab_id} - {snapshot.lab_title}",
        f"Branch: {snapshot.branch} | HEAD: {head_label}",
    ]

    for label, files in (
        ("Staged", snapshot.staged_files),
        ("Unstaged", snapshot.unstaged_files),
        ("Untracked", snapshot.untracked_files),
        ("Conflicts", snapshot.conflicted_files),
    ):
        formatted = _format_file_group(label, files, max_files)
        if formatted is not None:
            lines.append(formatted)

    if len(lines) == 2:
        lines.append("Workspace: clean")

    if snapshot.recent_commands and max_commands > 0:
        recent = snapshot.recent_commands[-max_commands:]
        lines.append(f"Recent commands: {'; '.join(recent)}")

    checks_line = _format_checks(snapshot.checks)
    if checks_line is not None:
        lines.append(checks_line)

    return "\n".join(lines)
