# `terminal`

Interactive in-browser Git terminal with history navigation (`↑`/`↓`), `Ctrl+L` clear, mode-aware prompt, and `Tab` ghost-text command completion.

## Status (Branch 6 — `feature/workspace-terminal`)
- Pure prompt and ghost-text helpers in `lib/prompt.ts` (zero React/DOM imports).
- `GitTerminal` component built with `DESIGN.md` tokens and `lucide-react` icons.
- Tested with pure Node stdlib tests (`__tests__/prompt.test.ts`).
