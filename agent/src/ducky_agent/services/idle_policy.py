"""Pure policy deciding when the mentor should send an idle nudge."""

from __future__ import annotations

from dataclasses import dataclass

from ducky_agent.config.settings import AgentSettings


@dataclass(frozen=True, slots=True)
class IdleNudgeDecision:
    """Outcome of evaluating whether an idle mentor nudge should fire."""

    should_nudge: bool
    reason: str
    next_nudge_count: int


def should_send_idle_nudge(
    *,
    elapsed_seconds: float,
    nudges_sent: int,
    settings: AgentSettings,
    learner_speaking: bool = False,
    all_checks_passed: bool = False,
) -> IdleNudgeDecision:
    """Decide whether to trigger an idle nudge for the current Git lab.

    The policy enforces quiet mentoring: it never interrupts a speaking learner,
    never nudges after all checks pass, respects ``max_nudges_per_problem``, and
    waits until ``elapsed_seconds`` reaches ``idle_nudge_seconds``.
    """
    if all_checks_passed:
        return IdleNudgeDecision(False, "checks_passed", nudges_sent)
    if learner_speaking:
        return IdleNudgeDecision(False, "learner_speaking", nudges_sent)
    if settings.max_nudges_per_problem <= 0:
        return IdleNudgeDecision(False, "nudges_disabled", nudges_sent)
    if nudges_sent >= settings.max_nudges_per_problem:
        return IdleNudgeDecision(False, "max_nudges_reached", nudges_sent)
    if elapsed_seconds < settings.idle_nudge_seconds:
        return IdleNudgeDecision(False, "below_idle_threshold", nudges_sent)
    return IdleNudgeDecision(True, "idle_threshold_reached", nudges_sent + 1)
