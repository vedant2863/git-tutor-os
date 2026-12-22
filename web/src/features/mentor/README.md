# `mentor`

LiveKit Ducky voice mentor bridge and offline 4-step hint-ladder mentor for Git Tutor OS.

## Status (Feature 1)
- Types and barrel exports only.
- LiveKit client SDK is intentionally omitted until `feature/ducky-bridge` so Feature 1 stays lightweight and offline-ready.

## Planned Responsibilities
- Deliver progressive 4-step Git hints offline (`guiding_question` -> `concept_name` -> `workflow_idea` -> `single_command`).
- Optionally connect to the Python `ducky_agent` LiveKit worker when voice mode is enabled.
- Handle typed RPC actions from the mentor (`highlight_commit`, `suggest_command`, `run_checks`, `open_lab`).

## Target Subfolders
- `components/` — mentor panel, hint ladder controls, and optional voice status bar.
- `hooks/` — offline hint state and future LiveKit room connection hook.
- `lib/` — RPC payload validators and hint formatting helpers.
