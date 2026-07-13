# TimeTrack — PlantForge invariants

Per-app guardian list for PlantForge `consistency-guardian`.  
**Full protocol:** project root `stdwork-consistency-reviewer.md` (mandatory on every code change).  
**UI companion:** `mobile-ux-crosscheck.md`.

## Non-negotiables

| # | Invariant | Notes |
|---|-----------|--------|
| 1 | **Role safety** | `isReadOnlyMode()` blocks OPERATOR and cross-cell TMO edits; never weaken delete/edit/save guards |
| 2 | **Timer integrity** | Main timer and elemental modal timer are separate; cycles mode resets correctly on lap |
| 3 | **Standard time** | Single formula `getStandardTime(avg, allowance)`; live recalc on allowance change |
| 4 | **Render after mutate** | Mutate `laps` / `cycleTimes` / study → `renderLaps` / `renderCycleObservations` + `saveToStorage` |
| 5 | **Export compatibility** | CSV/JSON columns and pre-computed standard fields stay backward-compatible |
| 6 | **Std Doc quality** | Standardization Document remains mobile-readable and PDF-reliable |
| 7 | **localStorage versioning** | Keys stay `stdwork_*` with migrations; never silent data loss |
| 8 | **Shop-floor UX** | Primary ≥48px, secondary ≥44×44; no page-level horizontal scroll; safe areas |
| 9 | **Lean two-file** | Prefer extend helpers over parallel systems; justified LOC only |
| 10 | **Product name** | User-facing name is **TimeTrack** only |

## Workflow states (study status)

`draft` ↔ capture → `submitted` → `approved` \| `rejected` (reject returns toward draft)

## Roles (do not collapse)

ADMIN · WTL · TMO · OPERATOR — exact powers in `industrial-app-brief.v1.json`.

## Stack constraints

- Ship `TimeTrackv4.html` + `timetrack-v4.js` together  
- Do not introduce a build step without explicit user request  
- CDN Tailwind/FontAwesome unless user opts out (acknowledge offline file:// limits)
