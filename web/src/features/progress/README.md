# `progress`

Local-first persistence for completed Git labs, check attempts, hint usage, and daily study streaks.

## Status (Branch 9 — `feature/labs-phases-5-8`)
- Pure immutable reducers and streak math in `lib/store.ts` (zero DOM/window dependencies).
- Safe `localStorage` adapter in `lib/browser.ts`.
- Tested in `__tests__/progress.test.ts`.
