"""CLI entrypoint for the Git Tutor OS mentor agent scaffold.

Feature 1 ships the layered foundation and readiness diagnostics without
requiring LiveKit optional dependencies or API keys at install time.
"""

from __future__ import annotations

import argparse
from dataclasses import dataclass
import importlib.util
import sys
from typing import Callable, Sequence

from ducky_agent.config.settings import AgentSettings
from ducky_agent.tools.contracts import TOOL_NAMES

OPTIONAL_VOICE_MODULES: tuple[tuple[str, str], ...] = (
    ("livekit.agents", "livekit-agents"),
)


@dataclass(frozen=True, slots=True)
class ReadinessReport:
    """Snapshot describing whether the local environment is ready for voice mode."""

    mode: str
    ready_for_voice: bool
    missing_dependencies: tuple[str, ...]
    missing_env_vars: tuple[str, ...]
    registered_tools: tuple[str, ...]
    notes: tuple[str, ...]


def _safe_find_spec(module_name: str, finder: Callable[[str], object | None]) -> object | None:
    """Look up an optional module without raising when its parent package is absent."""
    try:
        return finder(module_name)
    except ModuleNotFoundError:
        return None


def check_runtime_readiness(
    settings: AgentSettings | None = None,
    *,
    find_spec: Callable[[str], object | None] | None = None,
) -> ReadinessReport:
    """Inspect optional voice dependencies and LiveKit credentials without side effects."""
    resolved_settings = AgentSettings.from_env() if settings is None else settings
    finder = importlib.util.find_spec if find_spec is None else find_spec

    missing_deps = tuple(
        package_name
        for module_name, package_name in OPTIONAL_VOICE_MODULES
        if _safe_find_spec(module_name, finder) is None
    )
    missing_env = resolved_settings.missing_livekit_env_vars
    ready = not missing_deps and not missing_env

    notes: list[str] = [
        "Feature 1 foundation scaffold: pure domain, services, and RPC tool contracts are active.",
    ]
    if missing_deps:
        notes.append('Install optional voice extras with: pip install -e ".[voice]"')
    if missing_env:
        notes.append("Copy agent/.env.example to agent/.env.local and fill in LiveKit credentials.")
    if ready:
        notes.append(
            "Voice prerequisites are present; full LiveKit worker runtime lands in a later feature branch."
        )

    return ReadinessReport(
        mode="voice_ready" if ready else "foundation_scaffold",
        ready_for_voice=ready,
        missing_dependencies=missing_deps,
        missing_env_vars=missing_env,
        registered_tools=TOOL_NAMES,
        notes=tuple(notes),
    )


def format_readiness_report(report: ReadinessReport) -> str:
    """Render a concise human-readable readiness report for terminal output."""
    lines = [
        f"ducky-agent status: {report.mode}",
        f"voice_ready: {'yes' if report.ready_for_voice else 'no'}",
        f"tool_contracts: {', '.join(report.registered_tools)}",
        (
            f"missing_dependencies: {', '.join(report.missing_dependencies)}"
            if report.missing_dependencies
            else "missing_dependencies: none"
        ),
        (
            f"missing_env_vars: {', '.join(report.missing_env_vars)}"
            if report.missing_env_vars
            else "missing_env_vars: none"
        ),
    ]
    for note in report.notes:
        lines.append(f"note: {note}")
    return "\n".join(lines)


def build_parser() -> argparse.ArgumentParser:
    """Build the CLI argument parser for ``ducky_agent.agent.worker``."""
    parser = argparse.ArgumentParser(
        prog="python -m ducky_agent.agent.worker",
        description="Git Tutor OS Ducky mentor agent (Feature 1 foundation scaffold).",
    )
    parser.add_argument(
        "--check",
        action="store_true",
        help="Print readiness diagnostics and exit without starting a LiveKit worker.",
    )
    parser.add_argument(
        "command",
        nargs="?",
        choices=("dev",),
        help="Optional worker mode. In Feature 1, 'dev' validates voice prerequisites.",
    )
    return parser


def main(argv: Sequence[str] | None = None) -> int:
    """Run the mentor agent CLI entrypoint and return a process exit code."""
    parser = build_parser()
    args = parser.parse_args(argv)

    try:
        settings = AgentSettings.from_env()
    except ValueError as exc:
        print(f"configuration error: {exc}", file=sys.stderr)
        return 2

    report = check_runtime_readiness(settings)
    print(format_readiness_report(report))

    if args.check or args.command is None:
        return 0

    if not report.ready_for_voice:
        print(
            "dev mode cannot start LiveKit voice yet: install optional voice deps and set LiveKit env vars.",
            file=sys.stderr,
        )
        return 1

    print(
        "LiveKit voice worker runtime is not wired yet in Feature 1 (foundation scaffold only).",
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
