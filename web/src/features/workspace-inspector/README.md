# `workspace-inspector`

Three-zone repository inspector (Working Directory, Staging Index, and `HEAD`) plus inline merge conflict editor.

## Status (Feature 1)
- Types and barrel exports only.
- No zone explorer or conflict editor UI is implemented on `feature/foundation-setup`.

## Planned Responsibilities
- Display file status across the three core Git areas: Working Dir, Staging, and `HEAD`.
- Allow inspecting file diffs/contents as learners stage, unstage, commit, or reset.
- Provide a structured editor for resolving merge and rebase conflicts cleanly.

## Target Subfolders
- `components/` — three-zone pane list, file preview, and conflict resolution editor.
- `lib/` — zone diffing and conflict marker parser utilities.
- `hooks/` — selected file and edit buffer state.
