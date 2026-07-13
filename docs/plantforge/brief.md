# TimeTrack — PlantForge brief (human)

| Field | Value |
|-------|--------|
| **Project** | TimeTrack |
| **Display name** | TimeTrack |
| **Archetype** | `standardized-work` (Standardized Work Studio) |
| **PlantForge role** | **Canonical product** for this archetype + **pattern reference** for other plant apps |
| **Deployment** | PWA local-first (`manifest.json` + `sw.js`); optional GitHub Pages demo |
| **Stack** | Two-file: `TimeTrackv4.html` + `timetrack-v4.js` (Tailwind CDN, FontAwesome) |
| **Version** | v4.1.2 (see `APP_VERSION` in JS) |
| **Roles** | ADMIN · WTL · TMO · OPERATOR |
| **Core workflow** | Draft → capture (elements \| cycles) → submit → approve / reject → released standard |
| **Premier artifact** | Standardization Document (print-ready / PDF) |

## What this app does

- Time studies with **Define Elements** and **Time Cycles** modes  
- Observations, standard time + allowance, VA categories, periodic / change-over work  
- WACT / takt tools, line report, Kaizen CSV, linked sub-process studies  
- WTL approval + rejection with history; notifications and alerts  
- Device JSON **backup / restore**; SCADA handoff export path  
- Shop-floor mobile UX (large targets, safe areas, PWA install)

## Non-goals (v1)

Full MES/ERP, live multi-device cloud sync, live Ignition writes, multi-tenant SaaS.

## How it sits in PlantForge

```
PlantForge program ($LAUNCHER/products/plantforge/)
        │
        ├── standardized-work  →  this repo (TimeTrack)     [production]
        ├── five-s-guider      →  5SAnchor                  [forging]
        ├── issues-mom         →  (next)
        └── …
```

Other apps **borrow patterns** (roles, UX, PWA, backups, guardian skills) — they do **not** copy timer / WACT domain code.

## Agent map (project → program)

| TimeTrack skill / doc | PlantForge agent |
|------------------------|------------------|
| `stdwork-consistency-reviewer.md` | `agents/consistency-guardian.md` |
| `mobile-ux-crosscheck.md` | `agents/shopfloor-ux.md` |
| `ci-manufacturing-analyst.md` | Optional CI value consult |
| `TimeTrack-instructions.md` | Product SSOT (stays in project) |
| `workflow-agent.md` | Session org (program STATUS/CONTINUE for pipeline) |

## Phone trial path

1. Open `TimeTrackv4.html` (Live Server) or live Pages URL  
2. Sign in as **TMO** → Create New Std Work → capture a few elements  
3. Save draft → Submit for approval  
4. Sign in as **WTL** → Notifications → approve  
5. Open Standardization Document / export  

## Machine-readable brief

`docs/plantforge/industrial-app-brief.v1.json`
