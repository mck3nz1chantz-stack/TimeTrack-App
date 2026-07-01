# NewStandard — Standardized Work Studio (v3.3)

Active rebranded app (StdWork → NewStandard). Deploy **this folder** to [NewStandard-app](https://github.com/mck3nz1chantz-stack/NewStandard-app).

**Legacy:** [stdwork-app](https://github.com/mck3nz1chantz-stack/stdwork-app) remains frozen until migration is complete. StdWork v3.1 files live in the parent `Standardized-work-app/` directory.

## Quick start

| Context | Entry URL |
|---------|-----------|
| GitHub Pages | `https://mck3nz1chantz-stack.github.io/NewStandard-app/` → `index.html` |
| VS Code Live Server | Open `NewStandard/` folder → **Open with Live Server** on `index.html` |
| Local file | Open `NewStandardv3.3.html` directly (PDF export may need a server) |

## Files (v3.3)

| File | Purpose |
|------|---------|
| `NewStandardv3.3.html` | UI shell, styles, modals |
| `newstandard-v3.3.js` | Core logic |
| `assets/ns-logo.png` | Dark-mode stopwatch logo (header, login, Standardization Document) |
| `manifest.json` | PWA install metadata |
| `sw.js` | Offline app-shell cache |
| `icons/` | Home screen icons |

## Versioning

New features ship as new versioned pairs (e.g. `NewStandardv3.4.html` + `newstandard-v3.4.js`). Update `APP_VERSION`, `#app-version-badge`, `CACHE_NAME`, and `SHELL_ASSETS` together.

## Roles

| Role | Access |
|------|--------|
| **ADMIN** | Full access — all areas, users, audit log, line reporting |
| **TMO** | Create/edit studies in assigned cell only |
| **WTL** | Review/approve studies in assigned areas |
| **OPERATOR** | Read-only — browse standards, no edits |