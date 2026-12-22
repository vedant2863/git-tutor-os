# `terminal`

Interactive Git terminal with command history and ghost-text `Tab` suggestions.

## Status (Feature 1)
- Types and barrel exports only.
- No terminal UI or autocomplete engine is implemented on `feature/foundation-setup`.

## Planned Responsibilities
- Accept Git commands, execute them via `git-engine`, and render styled stdout/stderr streams.
- Provide Up/Down command history navigation and inline ghost-text `Tab` completion.
- Accept pre-filled command hints from the mentor (`suggest_command`).

## Target Subfolders
- `components/` — terminal viewport, prompt line, and ghost-text overlay.
- `hooks/` — history, keyboard handling, and command dispatch.
- `lib/` — Git command suggestion matcher.
