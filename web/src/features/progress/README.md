# `progress`

Local persistence for completed Git labs, hint usage, and study streaks.

## Status (Feature 1)
- Types and barrel exports only.
- No `localStorage` adapter or streak UI is implemented on `feature/foundation-setup`.

## Planned Responsibilities
- Persist completed Git labs, attempt counts, and highest hint level used in local browser storage.
- Track daily study streaks without requiring an external account or backend database.
- Provide import/export-safe versioned `ProgressSnapshot` records.

## Target Subfolders
- `lib/` — versioned storage adapter and streak date calculator.
- `hooks/` — reactive progress subscription hook.
- `components/` — compact progress summary and streak indicator.
