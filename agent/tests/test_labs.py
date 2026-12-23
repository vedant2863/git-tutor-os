"""Unit tests for the 12-lab private mentor note catalog (pure stdlib)."""

from __future__ import annotations

import unittest

from ducky_agent.domain.labs import LAB_MENTOR_NOTES, get_lab_note
from ducky_agent.domain.models import HintLevel


class TestLabMentorNotes(unittest.TestCase):
    def test_covers_all_12_labs_and_all_8_phases(self) -> None:
        self.assertEqual(len(LAB_MENTOR_NOTES), 12)
        phases = {lab_id.split("-")[1] for lab_id in LAB_MENTOR_NOTES}
        self.assertEqual(phases, {"1", "2", "3", "4", "5", "6", "7", "8"})

    def test_every_lab_has_complete_four_step_hint_ladder(self) -> None:
        for lab_id, note in LAB_MENTOR_NOTES.items():
            for level in HintLevel:
                hint = note.hint_for(level)
                self.assertIsNotNone(hint, f"{lab_id} missing hint level {level.name}")
                self.assertTrue(hint and hint.strip(), f"{lab_id} empty hint {level.name}")

    def test_active_rebase_demo_note_present(self) -> None:
        note = get_lab_note("phase-4-rebase-demo")
        self.assertIsNotNone(note)
        assert note is not None
        self.assertIn("rebase-demo.txt", note.goal)
        self.assertEqual(note.hint_for(HintLevel.SINGLE_COMMAND), "git rebase --continue")
        self.assertIsNone(get_lab_note("nonexistent-lab"))


if __name__ == "__main__":
    unittest.main()
