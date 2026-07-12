# TimeTrack deploy

## Repo

https://github.com/mck3nz1chantz-stack/TimeTrack-App

## Enable GitHub Pages (one-time — required)

1. Open **Settings → Pages**
2. **Build and deployment → Source:** **Deploy from a branch**
3. **Branch:** `gh-pages` / `/ (root)` → Save  
   *(or Source: GitHub Actions if you prefer the Actions workflow)*
4. Live URL (after ~1 min):  
   **https://mck3nz1chantz-stack.github.io/TimeTrack-App/**

## Push app updates

```bash
cd ~/Desktop/ChantzMediaProjects/TimeTrack
# main = source of truth
git add -A && git commit -m "…" && git push origin main

# refresh public site branch
rm -rf /tmp/tt-pages && mkdir -p /tmp/tt-pages
cp TimeTrackv4.html timetrack-v4.js index.html manifest.json sw.js /tmp/tt-pages/
cp -R assets icons /tmp/tt-pages/
cd /tmp/tt-pages && git init && git checkout -b gh-pages
git add -A && git commit -m "Deploy TimeTrack"
git remote add origin https://github.com/mck3nz1chantz-stack/TimeTrack-App.git
git push -f origin gh-pages
```

## ChantzMedia.com portfolio

Updated to **TimeTrack** (content.ts + portfolio art). Deployed via Cloudflare Pages project `chantz-media-website`.
