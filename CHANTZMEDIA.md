# ChantzMedia Project

**Project:** TimeTrack  
**Program:** **PlantForge** · archetype `standardized-work`  
**Role:** Production **Standardized Work Studio** and living pattern reference for other PlantForge apps

This workspace is a **ChantzMedia project**. When you see this file (or the user says `ChantzMedia` / `PlantForge`), operate as the ChantzMedia project hub with industrial routing.

## Key reference

**There is no project or launcher root `AGENTS.md`.** This file (`CHANTZMEDIA.md`) is the project hub. Launcher SSOT is modular under `$LAUNCHER` — start at `$LAUNCHER/LAUNCHER_INDEX.md` (thin map) · `$LAUNCHER/PATHS.md` (paths/commands).

**Paths, folder layout, and canonical commands:** `$LAUNCHER/PATHS.md` (launcher read-only; default `~/Desktop/ChantzMediaLauncher/PATHS.md`)

## Launcher (read-only by default)

Load rules, templates, skills, and guardrails from `$LAUNCHER` — see `PATHS.md` § Roots · index: `LAUNCHER_INDEX.md`. **Do not modify the launcher** unless the user gives explicit permission (`PERMISSIONS.md` — phrase targets the **launcher directory**, not an `AGENTS.md` file).

## PlantForge

This project is a **PlantForge** industrial app (local-first / plant-floor). It is the **canonical product** for archetype `standardized-work` and the **reference patterns** source for roles, shop-floor UX, PWA, backups, and consistency gates.

| | |
|--|--|
| **Brief** | `docs/plantforge/industrial-app-brief.v1.json` |
| **Human brief** | `docs/plantforge/brief.md` |
| **Invariants** | `docs/plantforge/invariants.md` + `stdwork-consistency-reviewer.md` |
| **Program** | `$LAUNCHER/products/plantforge/` |
| **Skill** | `$LAUNCHER/skills/plantforge/SKILL.md` |
| **Archetype card** | `$LAUNCHER/products/plantforge/catalog/archetypes/standardized-work.md` |
| **Build state** | `build-state.json` → `plantForge` |
| **App SSOT** | `TimeTrack-instructions.md` (product behavior) |
| **Stack** | Two-file: `TimeTrackv4.html` + `timetrack-v4.js` |

### Rules

1. Prefer **extend TimeTrack** for standardized-work needs — do not fork a second time-study app without explicit user direction.  
2. Role safety + shop-floor UX on every UI change (`stdwork-consistency-reviewer` + `mobile-ux-crosscheck`).  
3. Prefer local-first / per-device storage; multi-device cloud only if brief + GrokLaw allow.  
4. TimeTrack is **pattern reference** for other PlantForge apps — not law for Issues / 5S / training domain models.  
5. Do **not** route this project through MediaLaunch SiteScaffold audience profiles or StallStart.  
6. Keep the two-file deploy model unless the user explicitly requests a stack change.

### Activation

```
ChantzMedia PlantForge
```

```
PlantForge
```

Or open this project and continue from `build-state.json` → `plantForge.currentSlice` / `docs/session/latest.md`.

## Modules

Route every task to one primary module. GrokLaw audits and can block — it does not execute work.

| Module | Role | Entry |
|--------|------|-------|
| **PlantForge** | Industrial product path, brief, archetypes, shop-floor agents | `$LAUNCHER/skills/plantforge/SKILL.md` · `products/plantforge/` |
| **GrokBuild** | Coding, technical work | `GrokBuild/GROKBUILD_CORE.md` |
| **GrokDocs** | Document generation from build state | `GrokDocs/GROKDOCS_CORE.md` |
| **Document Design** | Contract-quality polish, manifests, local PDF | `skills/grokbuild-document-design/SKILL.md` |
| **final-polish** | UI craft / micro-interactions after core workflow | `skills/final-polish/SKILL.md` |
| **deploy** | Opt-in web host only | `skills/deploy/SKILL.md` / project `DEPLOY.md` |
| **GrokLaw** | Pre-build consult when multi-user cloud, plant PII, regulated claims | `GrokLaw/GROKLAW_CORE.md` |

Pipeline order: `PATHS.md` § Pipeline order · routing: `MODULE_ROUTER.md` · PlantForge: `$LAUNCHER/products/plantforge/ALIGNMENT.md`.

## Project standards

- **App SSOT** — `TimeTrack-instructions.md` for product behavior, versioning, and guardian skills  
- **Consistency** — every code change: `stdwork-consistency-reviewer.md`  
- **Mobile UX** — every UI change: `mobile-ux-crosscheck.md` / `.grok/skills/mobile-ux-crosscheck/`  
- **Build handoff** — keep `build-state.json` → `plantForge` current  
- **Session** — `docs/session/latest.md` for resume  
- **Anti-bloat** — `$LAUNCHER/BLOAT_PREVENTION.md` + lean two-file discipline  
- **Not a marketing site** — no SiteProfile, no public SEO requirement for shop-floor PWA  

## Workspace map

```
TimeTrack/
  CHANTZMEDIA.md                 ← this hub
  build-state.json               ← plantForge block
  TimeTrack-instructions.md      ← product SSOT
  TimeTrackv4.html + timetrack-v4.js
  docs/plantforge/               ← IndustrialAppBrief + invariants
  docs/session/                  ← handoff
  stdwork-consistency-reviewer.md
  mobile-ux-crosscheck.md
  DEPLOY.md · README.md · LEGACY.md
```

## Workspace

Project folder layout (PlantForge target): `$LAUNCHER/products/plantforge/workspace-skeleton/TREE.md`  
General layout: `$LAUNCHER/PATHS.md` § Project workspace layout
