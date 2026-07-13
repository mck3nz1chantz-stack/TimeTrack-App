# TimeTrack — Time Study & Standardized Work (v4.1.2)

Industrial time study and standardized work for shop-floor teams (phone + tablet).

**ChantzMedia PlantForge** product — archetype `standardized-work` (canonical + pattern reference for other plant apps).

| | |
|--|--|
| **Product** | TimeTrack |
| **Program** | PlantForge · `$LAUNCHER/products/plantforge/` |
| **Entry** | `TimeTrackv4.html` + `timetrack-v4.js` |
| **Hub** | `CHANTZMEDIA.md` · `build-state.json` |
| **Brief** | `docs/plantforge/` |
| **App SSOT** | `TimeTrack-instructions.md` |
| **GitHub** | [TimeTrack-App](https://github.com/mck3nz1chantz-stack/TimeTrack-App) |
| **Live** | https://mck3nz1chantz-stack.github.io/TimeTrack-App/ |

## Quick start

Open `index.html` or `TimeTrackv4.html` via Live Server, or the live URL after Pages deploy.

## Roles

ADMIN · WTL · TMO · OPERATOR — see `TimeTrack-instructions.md` and `docs/plantforge/brief.md`.

## PlantForge layout

```
CHANTZMEDIA.md              Project hub (ChantzMedia + PlantForge)
build-state.json            plantForge block
docs/plantforge/            IndustrialAppBrief.v1 + invariants
docs/session/latest.md      Session handoff
TimeTrack-instructions.md   Product behavior SSOT
stdwork-consistency-reviewer.md · mobile-ux-crosscheck.md
```

## Brand

| Asset | Use |
|-------|-----|
| `assets/tt-logo.svg` | Wordmark (stopwatch + **TimeTrack** text) |
| `assets/tt-mark.svg` | Square mark / header / docs |
| `icons/icon-*.svg` | PWA icons (**TT** + TIMETRACK) |

## Deploy

Push to `main` → GitHub Actions → Pages. Hard-refresh after deploy. See `DEPLOY.md`.

## Related plant apps

| App | Archetype | Path |
|-----|-----------|------|
| **TimeTrack** (this) | `standardized-work` | `ChantzMediaProjects/TimeTrack` |
| **5S Anchor** | `five-s-guider` | `ChantzMediaProjects/5SAnchor` |
