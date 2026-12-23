# `workspace-inspector`

Three-zone Git state inspector (Working Directory, Staging Index, `HEAD`) and inline conflict marker resolver.

## Status (Branch 6 — `feature/workspace-terminal`)
- Pure conflict block parser/resolver in `lib/conflicts.ts` and zone classifier in `lib/zones.ts`.
- `ThreeZonePanel` and `ConflictEditor` React components styled with `DESIGN.md` tokens.
- Tested with pure Node stdlib tests (`__tests__/inspector.test.ts`).
