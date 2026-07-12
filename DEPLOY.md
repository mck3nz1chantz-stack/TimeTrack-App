# TimeTrack deploy

## Repo

https://github.com/mck3nz1chantz-stack/TimeTrack-App

## Live URL

https://mck3nz1chantz-stack.github.io/TimeTrack-App/

## One-time Pages setup (required)

**Use GitHub Actions only** — do not deploy from a `gh-pages` branch.

1. Open **Settings → Pages**
2. **Build and deployment → Source:** **GitHub Actions**
3. Save (if it already is GitHub Actions, leave it)

Why: pushing both `main` (Actions workflow) and `gh-pages` (legacy branch site) makes GitHub run two deploys. One succeeds, the other emails a failure (`pages build and deployment`).

The `gh-pages` branch should stay **deleted**. Do not force-push it.

## Push app updates

```bash
cd ~/Desktop/ChantzMediaProjects/TimeTrack
git add -A
git commit -m "your message"
git push origin main
```

GitHub Action **Deploy to GitHub Pages** publishes automatically (~1–2 min).  
Hard-refresh the live site: **Cmd+Shift+R**.

Manual re-run: Actions → **Deploy to GitHub Pages** → **Run workflow**.

## What gets published

Only the static app shell (from the workflow):

- `index.html`, `TimeTrackv4.html`, `timetrack-v4.js`
- `manifest.json`, `sw.js`
- `assets/`, `icons/`
- `.nojekyll`

Docs and agent markdown stay on `main` but are **not** uploaded to Pages.

## ChantzMedia.com portfolio

Portfolio card points at the live Pages URL. Agency site is separate (Cloudflare Pages: `chantz-media-website`).
