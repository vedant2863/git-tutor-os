"""Typed RPC tool contracts shared between the mentor agent and frontend."""

from ducky_agent.tools.contracts import (
    GitTutorTools,
    HighlightCommitRequest,
    OpenLabRequest,
    RunChecksRequest,
    SuggestCommandRequest,
    TOOL_NAMES,
    ToolResult,
)

__all__ = [
    "GitTutorTools",
    "HighlightCommitRequest",
    "OpenLabRequest",
    "RunChecksRequest",
    "SuggestCommandRequest",
    "TOOL_NAMES",
    "ToolResult",
]
