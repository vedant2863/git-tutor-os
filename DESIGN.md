# Design System — Git Tutor OS

Grounded in `PRODUCT.md` and `web/src/app/globals.css` (Tailwind v4 `@theme`). Mode: **Operate** — precision, scannability, calm contrast, and zero decorative clutter so learners focus on Git state.

## Surface & Border Tokens

| Token | Hex | Use |
| --- | --- | --- |
| `canvas` | `#0b0f14` | App backdrop, scroll tracks, inset terminal wells |
| `surface` | `#10161e` | Primary panels (DAG graph, inspector, sidebar) |
| `surface-raised` | `#161e29` | Selected commit row, popovers, toolbar controls |
| `border-subtle` | `#212a36` | Pane dividers and card outlines |
| `border-strong` | `#2f3b4c` | Interactive inputs, focused outlines, scroll thumbs |

Use **full borders** and subtle background shifts to separate regions. Avoid one-sided colored accent bars on rounded containers and avoid decorative glass blur.

## Ink Hierarchy (≥ 4.5:1 Contrast)

| Token | Hex | Use |
| --- | --- | --- |
| `ink-primary` | `#e8eef5` | Headings, commit messages, active controls |
| `ink-secondary` | `#a8b5c6` | Body copy, changed file paths, metadata values |
| `ink-muted` | `#8493a8` | Labels, timestamps, empty-state hints |

## Semantic Accents (Git Ref & State Language)

Always pair color with a **text label or icon shape** so meaning survives color-blindness:

| Meaning | Color | Hex | Representation |
| --- | --- | --- | --- |
| `HEAD` / Primary (`main`) | Cobalt | `#3b82f6` / `#60a5fa` / `#93c5fd` | Solid ring + `HEAD` badge |
| Feature branches / Passed checks | Emerald | `#10b981` / `#34d399` / `#6ee7b7` | Local branch pill + check icon |
| Detached `HEAD` / Tags / Warnings | Amber | `#f59e0b` / `#fbbf24` / `#fcd34d` | Tag pill (solid bookmark = annotated, outline = lightweight) |
| Remote-tracking (`origin/*`, `upstream/*`) | Cyan | `#22d3ee` | Dashed border remote pill |
| Conflicts / Bisect `bad` | Rose | `#f43f5e` | Conflict alert pill / dashed marker |
| Secondary branch lanes | Violet / Fuchsia | `#a78bfa` / `#f472b6` | Lane edges & commit dots |
| Orphan / Reflog-only commits | Slate | `#6e7681` | Hollow node + dashed edge |

## Typography

- **UI sans (`--font-sans`):** `"Inter", "Segoe UI", system-ui, sans-serif` (offline-safe for Docker builds).
- **Monospace (`--font-mono`):** `"JetBrains Mono", "Cascadia Code", "Fira Code", ui-monospace, monospace` — used **only** for Git hashes, branch/tag names, commands, file paths, and diffs (never as a costume for prose).
- **Tabular numerals:** apply `tabular-nums` to hashes, counts, timestamps, and step indicators.

## Depth & Motion

- **Depth:** Flat full-bordered surfaces inside the IDE; floating popovers/drawers use soft offset shadow (`0 8px 24px rgb(0 0 0 / 0.35)`). No zero-offset colored halos.
- **Motion:** Reserve motion for **meaningful state feedback** — e.g., smooth mentor highlight pulse on a targeted commit node and crisp exponential ease-out (`cubic-bezier(0.16, 1, 0.3, 1)`) on panel transitions. Respect `prefers-reduced-motion`.

## Icons & Browser Surfaces

- Icons come exclusively from `lucide-react` at consistent stroke weight (no Unicode emojis as icons).
- Theme scrollbars, selection highlight (`rgb(59 130 246 / 0.32)`), and visible focus rings (`focus-visible:ring-2 focus-visible:ring-cobalt-400`) consistently across all interactive controls.
