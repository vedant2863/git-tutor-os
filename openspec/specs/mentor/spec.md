# mentor Specification

## Purpose

Delivers Ducky's strict 4-step hint-ladder guidance in offline browser mode alongside typed RPC contracts and Python `ducky_agent` mentor notes aligned to all 12 Git labs across Phases 1–8.

## Requirements

### Requirement: Strict Four-Step Hint Ladder Without Spoiling
`getNextHint(lab, currentLevel, state)` and `respondOffline(lab, level, state, message)` SHALL climb one hint step at a time (`1 -> 2 -> 3 -> 4`), never returning multi-command full solutions even when the learner explicitly begs for the answer.

#### Scenario: Climbing from guiding question to single command
- **WHEN** `getNextHint` is called successively from level 1 through 4
- **THEN** it yields `guiding_question`, `concept_name`, `workflow_idea`, and finally `single_command` with `suggestedCommand` set only at level 4

#### Scenario: Refusing requests to dump the full solution
- **WHEN** a learner sends `"just give me the full solution"` at hint level 1
- **THEN** Ducky declines to spoil the full solution and offers the next single hint step instead

### Requirement: Shared Typed RPC Dispatcher
`dispatchMentorRpc(tool, payload, handlers)` SHALL invoke the corresponding browser handler for `highlight_commit`, `suggest_command`, `run_checks`, and `open_lab` and reject unknown tool names safely.

#### Scenario: Highlighting HEAD and suggesting one command
- **WHEN** `dispatchMentorRpc` runs with `"highlight_commit"` or `"suggest_command"`
- **THEN** the matching callback executes with the typed payload and returns `{ ok: true }`

### Requirement: Python Agent Eight-Phase Lab Note Coverage
`agent/src/ducky_agent/domain/labs.py` SHALL remain pure Python stdlib (zero LiveKit imports) and register a `LabMentorNote` for all 12 labs including `phase-4-rebase-demo`, each with all 4 `HintLevel` entries.

#### Scenario: Verifying mentor notes offline with unittest
- **WHEN** `python -m unittest discover -s tests -v` runs in `agent/`
- **THEN** all domain, settings, hint-ladder, service, and 12-lab mentor note tests pass
