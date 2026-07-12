# TimeTrack deploy

## Current (already done)

- Code pushed to: `https://github.com/mck3nz1chantz-stack/NewStandard-app`
- GitHub Actions deploys Pages on push to `main`
- Live (until repo rename): `https://mck3nz1chantz-stack.github.io/NewStandard-app/`

## Recommended: rename GitHub repo → TimeTrack-app

1. Open https://github.com/mck3nz1chantz-stack/NewStandard-app/settings
2. **Repository name** → `TimeTrack-app` → Rename
3. GitHub keeps redirects from the old name for a while
4. Locally:
   ```bash
   cd ~/Desktop/ChantzMediaProjects/TimeTrack
   git remote set-url origin https://github.com/mck3nz1chantz-stack/TimeTrack-app.git
   git remote -v
   ```
5. Confirm Pages: Settings → Pages → Source still **GitHub Actions**
6. New live URL: `https://mck3nz1chantz-stack.github.io/TimeTrack-app/`

## Optional: brand-new empty repo instead

1. Create empty repo `TimeTrack-app` (no README)
2. `git remote set-url origin https://github.com/mck3nz1chantz-stack/TimeTrack-app.git`
3. `git push -u origin main`
4. Enable Pages → GitHub Actions
5. Archive or delete `NewStandard-app` when ready

## Cloudflare / chantzmedia.com

This app is **GitHub Pages only** today — no Cloudflare Worker/Pages project and no `*.chantzmedia.com` custom domain for TimeTrack.

If you later want `timetrack.chantzmedia.com`:

1. Cloudflare DNS CNAME → GitHub Pages (or migrate host to CF Pages)
2. Add custom domain in repo Pages settings
3. Update `getAppShareUrl` fallback in `timetrack-v4.js` and README live links

PlantForge / ChantzMediaLauncher already point at `ChantzMediaProjects/TimeTrack`.
