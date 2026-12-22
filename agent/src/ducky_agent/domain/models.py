"""Domain models for Git lab snapshots, checks, hints, and mentor notes."""

from __future__ import annotations

from dataclasses import dataclass, field
from enum import IntEnum
from typing import Mapping


class HintLevel(IntEnum):
    """Four-step progressive hint ladder for Git labs."""

    GUIDING_QUESTION = 1
    CONCEPT_NAME = 2
    WORKFLOW_IDEA = 3
    SINGLE_COMMAND = 4

    @property
    def label(self) -> str:
        """Return the canonical snake_case label for this hint level."""
        labels = {
            HintLevel.GUIDING_QUESTION: "guiding_question",
            HintLevel.CONCEPT_NAME: "concept_name",
            HintLevel.WORKFLOW_IDEA: "workflow_idea",
            HintLevel.SINGLE_COMMAND: "single_command",
        }
        return labels[self]


@dataclass(frozen=True, slots=True)
class CheckSummary:
    """Aggregated pass/fail summary of the active Git lab verification checks."""

    passed: int
    failed: int
    failing_checks: tuple[str, ...] = ()

    def __post_init__(self) -> None:
        if self.passed < 0:
            raise ValueError(f"passed must be non-negative, got {self.passed}.")
        if self.failed < 0:
            raise ValueError(f"failed must be non-negative, got {self.failed}.")

    @property
    def total(self) -> int:
        """Return the total number of executed lab checks."""
        return self.passed + self.failed

    @property
    def all_passed(self) -> bool:
        """Return True when at least one check ran and none failed."""
        return self.total > 0 and self.failed == 0


@dataclass(frozen=True, slots=True)
class RepoSnapshot:
    """Point-in-time summary of the learner's in-browser Git repository."""

    lab_id: str
    lab_title: str
    branch: str
    head_commit: str
    detached_head: bool = False
    staged_files: tuple[str, ...] = ()
    unstaged_files: tuple[str, ...] = ()
    untracked_files: tuple[str, ...] = ()
    conflicted_files: tuple[str, ...] = ()
    recent_commands: tuple[str, ...] = ()
    checks: CheckSummary | None = None


@dataclass(frozen=True, slots=True)
class LabMentorNote:
    """Mentor guidance metadata for a single Git lab (content populated in later feature)."""

    lab_id: str
    goal: str
    key_concepts: tuple[str, ...] = ()
    common_pitfalls: tuple[str, ...] = ()
    hints: Mapping[HintLevel, str] = field(default_factory=dict)

    def hint_for(self, level: HintLevel) -> str | None:
        """Return the scripted hint text for ``level`` if present."""
        return self.hints.get(level)
