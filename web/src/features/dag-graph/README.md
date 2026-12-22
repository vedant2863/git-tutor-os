# `dag-graph`

Live SVG commit DAG visualizer for Git Tutor OS.

## Status (Feature 1)
- Types and barrel exports only.
- No graph layout or SVG renderer is implemented on `feature/foundation-setup`.

## Planned Responsibilities
- Compute deterministic swimlane coordinates for commit nodes and parent/merge edges.
- Render accessible SVG commit graphs with branch pointers, tags, and `HEAD` markers.
- Support commit selection and mentor-driven `highlight_commit` focus states.

## Target Subfolders
- `components/` — SVG graph canvas, node markers, and edge paths.
- `lib/` — topological layout and lane assignment helpers.
- `hooks/` — viewport selection and animation state.
