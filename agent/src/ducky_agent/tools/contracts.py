"""Typed dataclass and protocol contracts for future LiveKit RPC tools.

These contracts keep the tool surface explicit and testable before the LiveKit
voice transport is wired up in a later feature branch.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Mapping, Protocol, runtime_checkable

from ducky_agent.domain.models import HintLevel

TOOL_NAMES: tuple[str, ...] = (
    "highlight_commit",
    "suggest_command",
    "run_checks",
    "open_lab",
)


@dataclass(frozen=True, slots=True)
class HighlightCommitRequest:
    """Payload asking the frontend DAG graph to highlight a commit node."""

    commit_hash: str
    label: str = ""


@dataclass(frozen=True, slots=True)
class SuggestCommandRequest:
    """Payload offering a single Git command suggestion in the terminal."""

    command: str
    reason: str
    hint_level: HintLevel = HintLevel.SINGLE_COMMAND


@dataclass(frozen=True, slots=True)
class RunChecksRequest:
    """Payload asking the frontend to re-evaluate the active Git lab checks."""

    lab_id: str


@dataclass(frozen=True, slots=True)
class OpenLabRequest:
    """Payload asking the frontend to load a specific Git lab."""

    lab_id: str


@dataclass(frozen=True, slots=True)
class ToolResult:
    """Uniform response returned by any frontend-backed mentor RPC tool."""

    ok: bool
    tool: str
    message: str = ""
    data: Mapping[str, object] = field(default_factory=dict)


@runtime_checkable
class GitTutorTools(Protocol):
    """Protocol implemented by the LiveKit RPC bridge in a later feature."""

    async def highlight_commit(self, request: HighlightCommitRequest) -> ToolResult:
        """Highlight a commit in the learner's DAG visualization."""
        ...

    async def suggest_command(self, request: SuggestCommandRequest) -> ToolResult:
        """Show a ghost-text or suggested Git command in the learner terminal."""
        ...

    async def run_checks(self, request: RunChecksRequest) -> ToolResult:
        """Trigger verification checks for the active Git lab."""
        ...

    async def open_lab(self, request: OpenLabRequest) -> ToolResult:
        """Navigate the learner workspace to the requested Git lab."""
        ...
