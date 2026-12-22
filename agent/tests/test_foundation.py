"""Stdlib unittest suite for Feature 1 layered mentor agent foundation."""

from __future__ import annotations

import contextlib
import io
import unittest

from ducky_agent.agent.worker import (
    check_runtime_readiness,
    format_readiness_report,
    main,
)
from ducky_agent.config.settings import AgentSettings
from ducky_agent.domain.hint_ladder import HINT_ORDER, HintLadder
from ducky_agent.domain.models import (
    CheckSummary,
    HintLevel,
    LabMentorNote,
    RepoSnapshot,
)
from ducky_agent.services.context_builder import build_repo_context
from ducky_agent.services.idle_policy import should_send_idle_nudge
from ducky_agent.tools.contracts import (
    GitTutorTools,
    HighlightCommitRequest,
    OpenLabRequest,
    RunChecksRequest,
    SuggestCommandRequest,
    TOOL_NAMES,
    ToolResult,
)


class AgentSettingsTests(unittest.TestCase):
    """Tests for ``AgentSettings.from_env`` parsing and defaults."""

    def test_defaults_when_env_empty(self) -> None:
        settings = AgentSettings.from_env({})
        self.assertEqual(settings.livekit_url, "")
        self.assertEqual(settings.mentor_llm, "openai/gpt-4o-mini")
        self.assertEqual(settings.mentor_stt, "deepgram/nova-3")
        self.assertEqual(settings.mentor_stt_language, "en")
        self.assertEqual(settings.mentor_tts, "cartesia/sonic-2")
        self.assertEqual(settings.idle_nudge_seconds, 45)
        self.assertEqual(settings.max_nudges_per_problem, 3)
        self.assertFalse(settings.has_livekit_credentials)
        self.assertEqual(
            settings.missing_livekit_env_vars,
            ("LIVEKIT_URL", "LIVEKIT_API_KEY", "LIVEKIT_API_SECRET"),
        )

    def test_overrides_and_whitespace_trimming(self) -> None:
        settings = AgentSettings.from_env(
            {
                "LIVEKIT_URL": "  wss://demo.livekit.cloud  ",
                "LIVEKIT_API_KEY": "key_123",
                "LIVEKIT_API_SECRET": "secret_456",
                "MENTOR_LLM": "openai/gpt-4.1-mini",
                "MENTOR_STT": "deepgram/nova-3",
                "MENTOR_STT_LANGUAGE": "en-US",
                "MENTOR_TTS": "cartesia/sonic-2",
                "MENTOR_VOICE": "calm-guide",
                "IDLE_NUDGE_SECONDS": "60",
                "MAX_NUDGES_PER_PROBLEM": "2",
            }
        )
        self.assertTrue(settings.has_livekit_credentials)
        self.assertEqual(settings.livekit_url, "wss://demo.livekit.cloud")
        self.assertEqual(settings.mentor_voice, "calm-guide")
        self.assertEqual(settings.idle_nudge_seconds, 60)
        self.assertEqual(settings.max_nudges_per_problem, 2)

    def test_rejects_invalid_or_negative_integers(self) -> None:
        with self.assertRaises(ValueError):
            AgentSettings.from_env({"IDLE_NUDGE_SECONDS": "not-a-number"})
        with self.assertRaises(ValueError):
            AgentSettings.from_env({"MAX_NUDGES_PER_PROBLEM": "-1"})


class DomainModelsTests(unittest.TestCase):
    """Tests for core Git domain models."""

    def test_hint_level_order_and_labels(self) -> None:
        self.assertEqual(
            tuple(level.label for level in HINT_ORDER),
            ("guiding_question", "concept_name", "workflow_idea", "single_command"),
        )

    def test_check_summary_properties_and_validation(self) -> None:
        passing = CheckSummary(passed=3, failed=0)
        self.assertEqual(passing.total, 3)
        self.assertTrue(passing.all_passed)

        empty = CheckSummary(passed=0, failed=0)
        self.assertFalse(empty.all_passed)

        with self.assertRaises(ValueError):
            CheckSummary(passed=-1, failed=0)

    def test_lab_mentor_note_hint_lookup(self) -> None:
        note = LabMentorNote(
            lab_id="01-staging-basics",
            goal="Stage only README.md before committing.",
            key_concepts=("working tree", "staging area"),
            hints={HintLevel.GUIDING_QUESTION: "Which area holds changes for the next commit?"},
        )
        self.assertIsNotNone(note.hint_for(HintLevel.GUIDING_QUESTION))
        self.assertIsNone(note.hint_for(HintLevel.SINGLE_COMMAND))


class HintLadderTests(unittest.TestCase):
    """Tests for strict 4-step hint ladder progression."""

    def test_steps_one_level_at_a_time_and_clamps_at_four(self) -> None:
        ladder = HintLadder("02-branching")
        self.assertIsNone(ladder.current_level)
        self.assertFalse(ladder.can_reveal_command())
        self.assertEqual(ladder.remaining_steps(), 4)

        self.assertEqual(ladder.next_hint(), HintLevel.GUIDING_QUESTION)
        self.assertEqual(ladder.next_hint(), HintLevel.CONCEPT_NAME)
        self.assertEqual(ladder.next_hint(), HintLevel.WORKFLOW_IDEA)
        self.assertFalse(ladder.can_reveal_command())
        self.assertEqual(ladder.next_hint(), HintLevel.SINGLE_COMMAND)
        self.assertTrue(ladder.can_reveal_command())
        self.assertEqual(ladder.next_hint(), HintLevel.SINGLE_COMMAND)
        self.assertEqual(ladder.remaining_steps(), 0)

    def test_never_jumps_straight_to_single_command(self) -> None:
        ladder = HintLadder("03-merge-conflicts")
        self.assertEqual(
            ladder.request_level(HintLevel.SINGLE_COMMAND),
            HintLevel.GUIDING_QUESTION,
        )
        self.assertEqual(
            ladder.request_level(HintLevel.SINGLE_COMMAND),
            HintLevel.CONCEPT_NAME,
        )
        # Revisiting an earlier level does not regress unlocked state.
        self.assertEqual(
            ladder.request_level(HintLevel.GUIDING_QUESTION),
            HintLevel.GUIDING_QUESTION,
        )
        self.assertEqual(ladder.current_level, HintLevel.CONCEPT_NAME)
        self.assertFalse(ladder.can_reveal_command())

    def test_reset_clears_progress_and_updates_lab(self) -> None:
        ladder = HintLadder("01-init")
        ladder.next_hint()
        ladder.next_hint()
        ladder.reset("04-interactive-rebase")
        self.assertEqual(ladder.lab_id, "04-interactive-rebase")
        self.assertIsNone(ladder.current_level)
        self.assertEqual(ladder.remaining_steps(), 4)


class ContextBuilderTests(unittest.TestCase):
    """Tests for ``build_repo_context`` formatting."""

    def test_formats_full_snapshot_with_truncation_and_checks(self) -> None:
        snapshot = RepoSnapshot(
            lab_id="05-rebase-feature",
            lab_title="Rebase feature branch onto main",
            branch="feature/auth",
            head_commit="a1b2c3d",
            detached_head=True,
            staged_files=("app.py", "auth.py", "tests.py"),
            unstaged_files=("README.md",),
            untracked_files=("notes.txt",),
            conflicted_files=("config.py",),
            recent_commands=("git status", "git log --oneline", "git rebase main"),
            checks=CheckSummary(
                passed=1,
                failed=2,
                failing_checks=("no_conflicts", "linear_history"),
            ),
        )
        context = build_repo_context(snapshot, max_commands=2, max_files=2)
        self.assertIn("Lab: 05-rebase-feature - Rebase feature branch onto main", context)
        self.assertIn("HEAD: a1b2c3d (detached HEAD)", context)
        self.assertIn("Staged: app.py, auth.py (+1 more)", context)
        self.assertIn("Conflicts: config.py", context)
        self.assertIn("Recent commands: git log --oneline; git rebase main", context)
        self.assertNotIn("git status", context)
        self.assertIn("Checks: 1/3 passed | Failing: no_conflicts, linear_history", context)

    def test_formats_clean_workspace(self) -> None:
        snapshot = RepoSnapshot(
            lab_id="01-init",
            lab_title="Initialize repository",
            branch="main",
            head_commit="none",
        )
        context = build_repo_context(snapshot)
        self.assertIn("Workspace: clean", context)


class IdlePolicyTests(unittest.TestCase):
    """Tests for ``should_send_idle_nudge`` guard rules."""

    def setUp(self) -> None:
        self.settings = AgentSettings(idle_nudge_seconds=45, max_nudges_per_problem=2)

    def test_triggers_when_idle_threshold_reached(self) -> None:
        decision = should_send_idle_nudge(
            elapsed_seconds=45,
            nudges_sent=0,
            settings=self.settings,
        )
        self.assertTrue(decision.should_nudge)
        self.assertEqual(decision.reason, "idle_threshold_reached")
        self.assertEqual(decision.next_nudge_count, 1)

    def test_skips_when_below_threshold_or_capped_or_blocked(self) -> None:
        self.assertEqual(
            should_send_idle_nudge(
                elapsed_seconds=44.9,
                nudges_sent=0,
                settings=self.settings,
            ).reason,
            "below_idle_threshold",
        )
        self.assertEqual(
            should_send_idle_nudge(
                elapsed_seconds=90,
                nudges_sent=2,
                settings=self.settings,
            ).reason,
            "max_nudges_reached",
        )
        self.assertEqual(
            should_send_idle_nudge(
                elapsed_seconds=90,
                nudges_sent=0,
                settings=self.settings,
                learner_speaking=True,
            ).reason,
            "learner_speaking",
        )
        self.assertEqual(
            should_send_idle_nudge(
                elapsed_seconds=90,
                nudges_sent=0,
                settings=self.settings,
                all_checks_passed=True,
            ).reason,
            "checks_passed",
        )
        disabled = AgentSettings(idle_nudge_seconds=10, max_nudges_per_problem=0)
        self.assertEqual(
            should_send_idle_nudge(
                elapsed_seconds=30,
                nudges_sent=0,
                settings=disabled,
            ).reason,
            "nudges_disabled",
        )


class ToolContractsTests(unittest.TestCase):
    """Tests for RPC tool contract definitions."""

    def test_tool_names_and_dataclasses(self) -> None:
        self.assertEqual(
            TOOL_NAMES,
            ("highlight_commit", "suggest_command", "run_checks", "open_lab"),
        )
        self.assertEqual(HighlightCommitRequest("abc123", "HEAD").commit_hash, "abc123")
        self.assertEqual(SuggestCommandRequest("git status", "inspect").command, "git status")
        self.assertEqual(RunChecksRequest("01-init").lab_id, "01-init")
        self.assertEqual(OpenLabRequest("02-branch").lab_id, "02-branch")
        self.assertTrue(ToolResult(ok=True, tool="run_checks").ok)
        self.assertTrue(hasattr(GitTutorTools, "highlight_commit"))


class WorkerCliTests(unittest.TestCase):
    """Tests for worker readiness diagnostics and CLI entrypoint."""

    def test_readiness_missing_deps_and_env(self) -> None:
        report = check_runtime_readiness(
            AgentSettings.from_env({}),
            find_spec=lambda _name: None,
        )
        self.assertEqual(report.mode, "foundation_scaffold")
        self.assertFalse(report.ready_for_voice)
        self.assertEqual(report.missing_dependencies, ("livekit-agents",))
        self.assertEqual(
            report.missing_env_vars,
            ("LIVEKIT_URL", "LIVEKIT_API_KEY", "LIVEKIT_API_SECRET"),
        )
        formatted = format_readiness_report(report)
        self.assertIn("ducky-agent status: foundation_scaffold", formatted)
        self.assertIn("livekit-agents", formatted)

    def test_readiness_when_voice_ready(self) -> None:
        settings = AgentSettings.from_env(
            {
                "LIVEKIT_URL": "wss://demo.livekit.cloud",
                "LIVEKIT_API_KEY": "key",
                "LIVEKIT_API_SECRET": "secret",
            }
        )
        report = check_runtime_readiness(settings, find_spec=lambda _name: object())
        self.assertEqual(report.mode, "voice_ready")
        self.assertTrue(report.ready_for_voice)
        self.assertEqual(report.missing_dependencies, ())
        self.assertEqual(report.missing_env_vars, ())

    def test_readiness_handles_missing_parent_package(self) -> None:
        def raising_finder(_name: str) -> object | None:
            raise ModuleNotFoundError("No module named 'livekit'")

        report = check_runtime_readiness(AgentSettings.from_env({}), find_spec=raising_finder)
        self.assertEqual(report.missing_dependencies, ("livekit-agents",))

    def test_main_check_exits_zero(self) -> None:
        stdout = io.StringIO()
        with contextlib.redirect_stdout(stdout):
            exit_code = main(["--check"])
        self.assertEqual(exit_code, 0)
        self.assertIn("ducky-agent status:", stdout.getvalue())

    def test_main_dev_explains_missing_prereqs(self) -> None:
        stdout = io.StringIO()
        stderr = io.StringIO()
        with contextlib.redirect_stdout(stdout), contextlib.redirect_stderr(stderr):
            exit_code = main(["dev"])
        self.assertEqual(exit_code, 1)
        self.assertIn("ducky-agent status:", stdout.getvalue())
        self.assertIn("dev mode cannot start LiveKit voice yet", stderr.getvalue())


if __name__ == "__main__":
    unittest.main()
