# NewStandard — Legacy Files

This repo keeps older version pairs on purpose. They are **not** the current production app.

## What to use today

| Use this | Why |
|----------|-----|
| `index.html` | Canonical entry — redirects to v4.0 |
| `NewStandardv4.html` + `newstandard-v4.js` | Active production pair |

Live site: [https://mck3nz1chantz-stack.github.io/NewStandard-app/](https://mck3nz1chantz-stack.github.io/NewStandard-app/)

## Why old files stay in the repo

1. **Rollback safety** — A frozen prior pair can be opened if a v4 regression needs comparison.
2. **Audit trail** — Study export formats, WTL workflow, and UI changes are tied to specific file generations.
3. **No silent overwrites** — NewStandard ships new major/minor lines as new filenames (`NewStandardv4.html`, not edits to v3.3).

## File guide

| File(s) | Era | Status |
|---------|-----|--------|
| `NewStandardv4.html`, `newstandard-v4.js` | v4.0.1 | **Production** — first-visit login note, notifications panel, draft reminders |
| `NewStandardv3.3.html`, `newstandard-v3.3.js` | v3.6.x | **Frozen** — composite linking, hierarchical JSON export, last v3 feature line |
| `NewStandardv3.2.html` | — | **Redirect shell only** — no paired JS; forwards to v4.0 for old bookmarks |
| `StdWorkv3.1.html`, `stdwork-v3.1.js` | StdWork | **Pre-rebrand archive** — historical naming |
| `Old Version Std Work/` | StdWork | **Archive folder** — older experiments |

## Rules for contributors

- **New features** → edit `NewStandardv4.html` + `newstandard-v4.js` only (or the next versioned pair when v5 ships).
- **Do not delete** frozen pairs without an explicit migration/retirement decision.
- **Do not treat** `NewStandardv3.2.html` or `NewStandardv3.3.html` as current because they appear in the file list — check `README.md` and `NewStandard-instructions.md` for the active version.

## localStorage note

All versions share backward-compatible keys (`stdwork_*_v20`). Opening an older HTML shell reads the same saved studies on the device; behavior may differ if that shell lacks v4 features.