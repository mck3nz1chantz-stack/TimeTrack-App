# TimeTrack mechanics keep-list

**Recovered:** 2026-08-18 · **Source of truth:** live Pages `https://timetrack-eve.pages.dev` (**v4.2.4**) overlaying GitHub `TimeTrack-App` (**v4.1.3**).  
**Local:** `~/ChantzMedia/ChantzMediaProjects/TimeTrack` · serve **:8771** `TimeTrackv4.html` + `timetrack-v4.js`.  
**Do not rewrite** these formulas unless Kenzi names a bug.

Staffing downstream: \(N=\lceil D/(R \cdot H \cdot OR)\rceil\) — `$LAUNCHER/products/plantforge/plan/STAFFING_FROM_TIMETRACK.md`.

---

## Stack

| Item | Keep |
|------|------|
| Files | `TimeTrackv4.html` (shell) + `timetrack-v4.js` (engine) + `sw.js` + `manifest.json` + `assets/` + `icons/` |
| Version | `APP_VERSION = '4.2.4'` · cache `timetrack-v4.2.4-cache` |
| Backup schema | `TimeTrackBackup.v1` |
| Storage prefix | `timetrack_*` (clean break; **do not** migrate old `stdwork_*` demo keys) |
| OpsHub bag | `plantforge.facts.stdwork.v1` (separate from study storage) |
| Default allowance | **12%** |

---

## Timer

- Main timer + elemental modal timer are **separate**.
- States: START → running (`setInterval` 10ms) → PAUSE (`pauseMainTimerPreserveDisplay` freezes display) → RESUME.
- Elements mode: lap = split from pending elapsed; **Finalize elements** locks list, preserves total; switch to **Time Cycles** to record full cycles.
- Cycles mode: reset/lap records cycle times independently of element splits.
- `getStandardTime(avgMs, allowancePct) = round(avgMs * (1 + allowancePct/100))`.
- Element stats: population stdev on observation ms; `avg`/`std` rounded.

---

## Study model

- Workflow: `draft` → capture → `submitted` → `approved` \| `rejected` (reject toward draft).
- Modes: `elements` \| `cycles`. Composite studies via `childStudyRefs` (WACT sums children + local).
- Roles (do not collapse): ADMIN · WTL · TMO · OPERATOR. Gates: `can(action, user, study)` (v4.2.4).
- Persisted: `timetrack_studies_v20`, `timetrack_areas_v20`, `timetrack_users_v20`, `timetrack_deleted_studies_v20`, plus settings/branding/shop layout keys.

---

## WACT / TAKT (Line Tools)

| Symbol | Formula | Notes |
|--------|---------|--------|
| Local WACT | sum of `getStandardTime(avg, allowance)` over regular elements; or cycle-avg standard; else `study.totalTime` | `getStudyLocalWACT` |
| Study WACT | local + recursive child WACTs | `getStudyWACT` |
| TAKT (sec) | `round((shiftHrs×3600 − breaksMin×60) / demand)` | `computeTaktSeconds` |
| Headroom | `(1 − WACT/TAKT)×100` | station vs takt banners |
| R (staffing) | `3600 / WACT_sec` units/op/hour | only on approve snapshot |

---

## OR% (Line Tools · Staffing tab)

Display operating rate **only**:

\[
OR\% = \frac{\text{actual units}}{\text{expected units}} \times 100
\]

Expected can be filled from TAKT/WACT window (demand / period). Thresholds are UI only (100 / 85).  
**OpsHub planning OR** on snapshot is **`orTarget: 1.0`** until plant sets a target — not this display %.

---

## Approve → `stdwork.snapshot`

`approveStudy` → `approveStudyCore` (status + history) → `emitStdworkSnapshot`:

- `R = 3600 / wactSec` (from metrics or `round(wactMs/1000)`).
- Fact schema `PlantFact.v1` / `factType: stdwork.snapshot`.
- Stored in `plantforge.facts.stdwork.v1` bag (one snapshot per cell+station).
- `postMessage` to `window.opener` `{ source: 'timetrack', type: 'plantforge.fact', factType: 'stdwork.snapshot' }` (needs opener, no noopener).

---

## Export (keep column/schema compatibility)

- Standardization Document (HTML/PDF footer `TimeTrack v${APP_VERSION}`).
- JSON/CSV study export (`exportVersion: APP_VERSION`).
- Device backup `TimeTrackBackup.v1`.
- Optional Ignition/SCADA **handoff JSON only** (no live tag writes).

---

## Prove (this machine)

| Check | Result 2026-08-18 |
|-------|-------------------|
| Files on disk | `TimeTrackv4.html` 234750 B · `timetrack-v4.js` 534330 B |
| :8771 | `200` HTML + JS · comment header v4.2.4 |
| GitHub vs live | Live preferred (4.2.4 > GH 4.1.3) |
| AirDrop | **Not needed** |
| tools.json | `http://127.0.0.1:8771/TimeTrackv4.html` |

**Do not start** FTQ F4 / 5S restore / OpsHub polish from this keep-list.
