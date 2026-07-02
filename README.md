# NewStandard — Standardized Work Studio (v3.4.3)

Active rebranded app (StdWork → NewStandard). Deploy **this folder** to [NewStandard-app](https://github.com/mck3nz1chantz-stack/NewStandard-app).

**Current version:** v3.4.3 · **Entry files:** `NewStandardv3.3.html` + `newstandard-v3.3.js` (filename pair unchanged since v3.3; version is tracked in `APP_VERSION`, header badge, and `sw.js` cache names).

**Legacy:** [stdwork-app](https://github.com/mck3nz1chantz-stack/stdwork-app) remains frozen until migration is complete. StdWork v3.1 files live in the parent `Standardized-work-app/` directory.

## Quick start

| Context | Entry URL |
|---------|-----------|
| GitHub Pages | `https://mck3nz1chantz-stack.github.io/NewStandard-app/` → `index.html` |
| VS Code Live Server | Open `NewStandard/` folder → **Open with Live Server** on `index.html` |
| Local file | Open `NewStandardv3.3.html` directly (PDF export may need a server) |

## Files (active entry pair)

| File | Purpose |
|------|---------|
| `NewStandardv3.3.html` | UI shell, styles, modals |
| `newstandard-v3.3.js` | Core logic |
| `assets/ns-logo.png` | Dark-mode stopwatch logo (header, login, Standardization Document) |
| `manifest.json` | PWA install metadata |
| `sw.js` | Offline app-shell cache |
| `icons/` | Home screen icons |

## Versioning

New features may ship as new versioned file pairs (e.g. `NewStandardv3.4.html` + `newstandard-v3.4.js`) or continue in the current pair. On every release, bump together: `APP_VERSION`, `#app-version-badge`, HTML `<title>`, `sw.js` `CACHE_NAME` / `CDN_CACHE`, and project docs (`README.md`, `NewStandard-instructions.md`).

## Roles

| Role | Access |
|------|--------|
| **ADMIN** | Full access — all areas, users, audit log, line reporting |
| **TMO** | Create/edit studies in assigned cell only |
| **WTL** | Review/approve studies in assigned areas |
| **OPERATOR** | Read-only — browse standards, no edits |