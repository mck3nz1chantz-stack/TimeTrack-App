# NewStandard — Standardized Work Studio (v4.0.1)

Active rebranded app (StdWork → NewStandard). Deploy **this folder** to [NewStandard-app](https://github.com/mck3nz1chantz-stack/NewStandard-app).

**Current version:** v4.0.1 · **Entry files:** `NewStandardv4.html` + `newstandard-v4.js`

**Legacy files:** Older version pairs remain in the repo as frozen snapshots — see [LEGACY.md](LEGACY.md).

## Quick start

| Context | Entry URL |
|---------|-----------|
| GitHub Pages | `https://mck3nz1chantz-stack.github.io/NewStandard-app/` → `index.html` → v4.0.1 |
| VS Code Live Server | Open this folder → **Open with Live Server** on `index.html` |
| Local file | Open `NewStandardv4.html` directly (PDF export may need a server) |

## Active vs legacy

| Status | Files | Notes |
|--------|-------|-------|
| **Production (v4.0.1)** | `index.html`, `NewStandardv4.html`, `newstandard-v4.js` | `index.html` redirects here. `APP_VERSION`, header badge, `sw.js` cache names all say v4.0.1. |
| **Frozen snapshot** | `NewStandardv3.3.html`, `newstandard-v3.3.js` | v3.6.x lineage — kept for rollback/audit. Do not edit for new features. |
| **Redirect only** | `NewStandardv3.2.html` | Legacy bookmark shell → forwards to v4.0 via `index.html`. |
| **Pre-rebrand archive** | `StdWorkv3.1.html`, `stdwork-v3.1.js` (if present) | StdWork-era naming. Not current. |

## Files (active entry pair)

| File | Purpose |
|------|---------|
| `NewStandardv4.html` | UI shell, styles, modals |
| `newstandard-v4.js` | Core logic |
| `assets/ns-logo.png` | Dark-mode stopwatch logo (header, login, Standardization Document) |
| `manifest.json` | PWA install metadata |
| `sw.js` | Offline app-shell cache |
| `icons/` | Home screen icons |

## Versioning

New features ship as **new versioned file pairs** (e.g. `NewStandardv4.html` + `newstandard-v4.js`). Previous pairs are never overwritten.

On every release, bump together: `APP_VERSION`, `#app-version-badge`, HTML `<title>`, `index.html` redirect, `sw.js` `CACHE_NAME` / `CDN_CACHE`, and project docs (`README.md`, `NewStandard-instructions.md`).

## Roles

| Role | Access |
|------|--------|
| **ADMIN** | Full access — all areas, users, audit log, line reporting |
| **TMO** | Create/edit studies in assigned cell only |
| **WTL** | Review/approve studies in assigned areas |
| **OPERATOR** | Read-only — browse standards, no edits |