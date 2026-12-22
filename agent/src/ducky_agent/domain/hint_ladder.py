"""Pure 4-step hint ladder state machine that prevents skipping straight to commands."""

from __future__ import annotations

from ducky_agent.domain.models import HintLevel

HINT_ORDER: tuple[HintLevel, ...] = (
    HintLevel.GUIDING_QUESTION,
    HintLevel.CONCEPT_NAME,
    HintLevel.WORKFLOW_IDEA,
    HintLevel.SINGLE_COMMAND,
)


class HintLadder:
    """Tracks hint progression for a single active Git lab session.

    Progression is strictly ordered:
        guiding_question (1) -> concept_name (2) -> workflow_idea (3) -> single_command (4)

    Requests above the next unlocked step are clamped so the mentor never jumps
    straight to handing out a single Git command before guiding the learner.
    """

    def __init__(self, lab_id: str) -> None:
        self._lab_id = lab_id
        self._current_level: HintLevel | None = None

    @property
    def lab_id(self) -> str:
        """Return the active lab identifier tracked by this ladder."""
        return self._lab_id

    @property
    def current_level(self) -> HintLevel | None:
        """Return the highest hint level unlocked so far, or None before the first hint."""
        return self._current_level

    def next_allowed_level(self) -> HintLevel:
        """Return the highest level the learner is allowed to receive right now."""
        if self._current_level is None:
            return HintLevel.GUIDING_QUESTION
        current_index = HINT_ORDER.index(self._current_level)
        next_index = min(current_index + 1, len(HINT_ORDER) - 1)
        return HINT_ORDER[next_index]

    def next_hint(self) -> HintLevel:
        """Advance exactly one step along the ladder and return the new level."""
        level = self.next_allowed_level()
        self._current_level = level
        return level

    def request_level(self, requested: HintLevel) -> HintLevel:
        """Handle a requested level without allowing skips past the next step.

        Revisiting an already-unlocked earlier level returns that level without
        downgrading the learner's unlocked progress.
        """
        max_allowed = self.next_allowed_level()
        if requested > max_allowed:
            self._current_level = max_allowed
            return max_allowed
        if self._current_level is None or requested > self._current_level:
            self._current_level = requested
        return requested

    def can_reveal_command(self) -> bool:
        """Return True only once the learner has progressed to ``single_command``."""
        return self._current_level == HintLevel.SINGLE_COMMAND

    def remaining_steps(self) -> int:
        """Return how many higher hint levels remain unrevealed."""
        if self._current_level is None:
            return len(HINT_ORDER)
        return len(HINT_ORDER) - 1 - HINT_ORDER.index(self._current_level)

    def reset(self, lab_id: str | None = None) -> None:
        """Reset progression for a retry or transition to a new Git lab."""
        if lab_id is not None:
            self._lab_id = lab_id
        self._current_level = None
