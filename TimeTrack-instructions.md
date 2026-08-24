# TimeTrack – Project Instructions & Consistency Guardrails
Version: July 2026 (v4.1.2)

---

## What This Document Is

This is the **product SSOT** for anyone (including future Grok Build sessions) working on **TimeTrack** — the industrial time study and standardized work tool for shop-floor teams.

TimeTrack is a browser-based, local-first app used daily by TMOs, Work Team Leaders, operators, and admins on phones and laptops. It must stay trustworthy, lean, and professional under real manufacturing conditions.

**Product name:** **TimeTrack** only. Do not use other product names in user-facing copy.

### PlantForge membership

TimeTrack is a **ChantzMedia PlantForge** app — archetype **`standardized-work`** (Standardized Work Studio). It is the **canonical production product** for that archetype and the **living pattern reference** for roles, shop-floor UX, PWA, backups, and guardian skills used by other plant apps (e.g. 5S Anchor).

| | |
|--|--|
| **Project hub** | `CHANTZMEDIA.md` |
| **Build state** | `build-state.json` → `plantForge` |
| **Brief** | `docs/plantforge/industrial-app-brief.v1.json` · human: `docs/plantforge/brief.md` |
| **Invariants (thin)** | `docs/plantforge/invariants.md` |
| **Program SSOT** | `$LAUNCHER/products/plantforge/` (not this file) |
| **Skill** | `$LAUNCHER/skills/plantforge/SKILL.md` |

**Routing rules:**

- Standardized work / time study work → **this project** (extend, don’t fork).  
- New industrial tools (issues, 5S, training) → PlantForge NL → brief → **new** `$PROJECT` under `ChantzMediaProjects/`.  
- Do **not** force TimeTrack through MediaLaunch SiteScaffold or StallStart.  
- Other PlantForge apps may **borrow patterns** from TimeTrack; they must **not** treat this file as program SSOT.

---

## App Identity & Version

| Item | Value |
|------|-------|
| **Official name** | **TimeTrack** |
| **Current version** | **v4.2.9** |
| **PlantForge archetype** | `standardized-work` |
| **Primary files** | `TimeTrackv4.html` (UI shell, styles, modals) + `timetrack-v4.js` (core logic) |
| **Compact mark** | **TT** — icons / monogram |
| **Logo** | Stopwatch mark `assets/tt-logo.svg` / `assets/tt-mark.svg` |
| **PWA assets** | `manifest.json`, `sw.js`, `icons/` |

**Legacy files (transition only — do not treat as current):**
- `TimeTrackv4.html` — redirect shell → TimeTrack

New features ship as **versioned file pairs** (e.g. `TimeTrackv4.html` + `timetrack-v4.js`). Previous pairs are never overwritten.

---

## Rebrand Status (Complete)

The product name is **TimeTrack**. Historical names (StdWork, TimeTrack) are retired. UI/copy is complete for:
- UI copy, branding, and header
- Page titles and PWA metadata
- Standardization Document output
- CSV/JSON exports and on-screen labels

**Do not** reintroduce "StdWork" in user-facing text unless documenting legacy history.

**Intentional backward-compat exceptions (do not rename):**
- `localStorage` keys remain `stdwork_..._v20` so existing user data loads without migration
- Some internal preference keys (e.g. `stdwork_cycles_combo_tip_dismissed_v20`, `stdwork_wact_contrib_v21`)

---

## Operating Model: Guardian + Intercessor

A dedicated role now governs all technical work:

### TimeTrack Consistency Guardian and Language Intercessor

This role sits **between the user and Grok Build**. It:
- Deeply understands intent before any code changes
- Protects long-term quality, timer integrity, and role safety
- Crafts high-quality, copy-paste-ready prompts for Grok Build
- Does **not** output raw code or full files unless explicitly asked

### Mandatory Reviewer Skills

**Every edit, refactor, bugfix, or new feature** must go through the **`stdwork-consistency-reviewer`** skill.

- Skill location: `stdwork-consistency-reviewer/SKILL.md` (project copy: `stdwork-consistency-reviewer.md`)
- Grok Build must **read the skill at the start** of any technical change
- Run the skill's **Pre-Change Audit** before modifying code
- Run the skill's **Post-Edit Self-Review Protocol** after modifying code
- End every technical response with a **Consistency Audit** section

**No exceptions.** Timer integrity and role safety are never compromised for speed.

### Mandatory Mobile UX Cross-Check (UI changes)

**Any change to buttons, modals, tables, forms, navigation, layout, or responsive classes** must also run **`mobile-ux-crosscheck`**.

- Skill location: `.grok/skills/mobile-ux-crosscheck/SKILL.md` (project copy: `mobile-ux-crosscheck.md`)
- Run Pre-Change questions before UI work; run Post-Edit checklist after
- End UI-related technical responses with a **Mobile UX Cross-Check** section (after Consistency Audit)
- Pair with consistency reviewer — never skip timer/role checks for UX-only work

---

## Current State (July 2026 — v4.0.7)

### Shipped in v4.0.7
- **Study history viewer** — modal with submit/approve/reject audit trail; open from studies list (clock icon + count badge) or capture **History** toolbar when a saved study is loaded; legacy status fields backfilled for older studies

### Shipped in v4.0.6
- **Bulk WTL approve** — Notifications panel **Approve all pending (N)** for WTL/ADMIN; confirms list, skips composite blockers, toast summary

### Shipped in v4.0.5
- **Per-user notification preferences** — approvals / reminders / alerts toggles + dismiss-on-open; stored per user key on shared tablets (`stdwork_notification_prefs_v23`)
- **Per-user dismissal rules** — `readBy` / `dismissedBy` on each notification; Dismiss per card; Dismiss read bulk action; badge/unread counts per logged-in user

### Shipped in v4.0.4
- **Study rejection flow** — WTL rejects submitted study with required reason; study returns to `draft`; TMO notified (`study_rejected`); `study.history[]` audit entry; rejection reason shown in studies list and capture banner

### Shipped in v4.0.3
- **Record Element UX** — pill-shaped full-width button, desktop hover/press feedback, mobile haptic, Cycle Reset centered underneath on desktop/iPad

### Shipped in v4.0.2 (P0/P1 hardening pass)
- **escapeHtml hardening** — shared `escapeHtml()` for notifications, studies list, audit log, and link picker UI
- **Backup import** — Admin Settings: import JSON (merge by study ID or full replace)
- **Optional role PIN** — Admin-configurable 4–6 digit PIN per role for shared tablets
- **WTL manual alerts** — compose + send alerts to TMOs in assigned areas (`wtl_alert`)
- **WTL auto-alerts** — configurable stale-submitted threshold; approval nudge for unread requests
- **Approval audit trail** — `study.history[]` entries on submit and approve
- **Notification hygiene** — stable IDs via counter; auto-prune read notifications older than 90 days

### Shipped in v4.0.1
- **First-visit login note** — dismissible callout on the login screen explaining no-password sign-in, per-device data (shared link does not sync studies), and hard-refresh steps for desktop and mobile/PWA

### Shipped in v4.0
- **Major version alignment** — `APP_VERSION`, header badge, HTML title, `index.html` redirect, and `sw.js` cache names unified at **v4.0**
- **Notifications panel** — first-class `view-notifications` nav destination with filter chips (All / Unread / Approvals / Reminders), mark-all-read, and approve-from-notification (modal removed to avoid duplicate UI)
- **Draft reminders (TMO)** — age-based (`7` days) reminders for stale drafts in assigned cell; persisted in existing `notifications[]` with `type: 'draft_reminder'` (one per study per cell)
- All v3.6.x features retained: composite study linking, hierarchical JSON export, line balance multi-area, PWA, guided tour, Standardization Document PDF, WTL approval workflow

### Shipped & Stable (pre-v4 baseline)
- **Permanent dark mode** with a documented **COLOR SCHEMA CUSTOMIZATION** section in the HTML `:root` block
- **Mature Standardization Document** — print/PDF-ready, mobile-readable, professional deliverable
- **Hybrid timing workflow**: Elements mode + Cycles mode with **Element Lap** for per-element splits inside cycle recording
- **Automatic study versioning** with restore from Admin Audit Log
- **Login UX**: Enter/Return key submits login on desktop (`bindLoginEnterKey`)
- **App version always visible** in header (`#app-version-badge`, driven by `APP_VERSION` in JS)
- **Logic split**: HTML shell + external JS for maintainability (deploy both files together)
- **Density mode**, client-side study search/filter, element template copy
- **PWA support** for home-screen install — offline indicator, install banner (iOS + Chrome), strengthened service worker caching app shell + studies snapshot, iOS standalone meta tags (v3.4.1)
- **Multi-area Line Balance & Reporting** (v3.4.2) — ADMIN modal supports up to 4 area checkboxes with side-by-side comparison table, combined WACT chart (shared scale), and multi-area CSV export; single-area behavior unchanged
- **Documentation & version alignment** (v3.4.3) — unified version labels across README, redirects, SW cache constants, and project docs

### WTL + Notifications (landed through v4.0)
- **Work Team Leader (WTL)** role between TMO and ADMIN
- WTL area assignments (one or more cells)
- Study **submit for approval** → notification to relevant WTL(s)
- **Notifications panel** with badge, read/unread, filters, approve-from-notification
- WTL Dashboard and read-only WTL review mode in capture view
- `stdwork_notifications_v20` persistence
- TMO **draft reminders** after 7 days (automatic on TMO home)

### Not Yet Complete (planned — build in thin slices)
- Deeper WTL workflow polish (bulk actions, rejection flow, notification preferences UI)
- **Hierarchical / composable studies** (see direction below — not started; requires design slices)

### Hierarchical Studies — Recommended Direction (v3.4.2 analysis, not implemented)

**Goal:** Build small timed studies (e.g. “Hardware Packs” with 4 elements + work instructions), then compose them into larger station/line studies (e.g. ASM02 → Station 2 → Hardware Packs process → elements).

**Recommended data model (backward compatible):**
- Keep existing flat `studies[]` records unchanged — every saved study remains a self-contained document with `laps[]`, `cycleTimes[]`, `workInstructions[]`, `metrics`, etc.
- Add optional metadata on studies (no breaking schema change):
  - `studyType`: `'atomic'` (default, current behavior) | `'composite'`
  - `parentStudyId`: optional link when this study is embedded in a parent
  - `childStudyRefs`: optional array of `{ studyId, processLabel, order }` on composite studies only
- Composite studies do **not** duplicate child timing data at save time; they reference child study IDs and derive display WACT via rollup helpers (sum of child WACTs + any local elements).

**Impact areas:**
| Area | Approach |
|------|----------|
| `studies[]` / localStorage | Optional new fields with defaults; `loadFromStorage` treats missing fields as flat atomic studies |
| `loadStudyIntoCapture` | Atomic: unchanged. Composite: load child refs read-only in sidebar; editing child still opens atomic study |
| Standardization Document | Composite: multi-section doc (process blocks per child study + local elements); atomic: unchanged |
| CSV/JSON exports | Atomic rows unchanged; composite adds `StudyType` + `ChildStudyIds` columns/fields; child studies export independently as today |
| WACT / Line Balance | Roll up composite WACT from children via `getStudyWACT()` extension; Line Balance unchanged for area filters |

**Risks to guard:**
- **Timer integrity:** Composition is a planning/view layer — never run timers across nested studies in one session
- **Role permissions:** Child study edits still respect `ownerCell` / `isReadOnlyMode()`; composite approval may require all children approved first (future slice)
- **Existing user data:** Default `studyType: 'atomic'` preserves 100% of current studies with zero migration

**Suggested vertical slices (in order):**
1. **Study linking (read-only):** Add `childStudyRefs` on a composite study; show linked studies in capture sidebar + studies list badge — no timer changes
2. **WACT rollup:** Extend `getStudyWACT()` / `getStudyMetrics()` to sum referenced children for composite studies
3. **Template-from-study:** Extend `copyElementsFromStudy` to optionally import child study as a named process block (names only, no obs)
4. **Standardization Document sections:** Per-child process blocks in composite std doc
5. **Full composition UI:** Drag/reorder processes, nested work instructions, export as hierarchical JSON

**Do not** flatten or merge child observations into parent `laps[]` without explicit user action — that would break audit trail and versioning.

---

## Role Model

| Role | Access |
|------|--------|
| **ADMIN** | Full access — all areas, user/WTL management, audit log, line reporting |
| **WTL** | Area-scoped approval authority; read-only in capture; approves submitted studies for assigned area(s) |
| **TMO** | Create/edit studies in **assigned cell only**; can submit studies for WTL approval |
| **OPERATOR** | Read-only — browse standards, no edits |

**Enforcement:** `isReadOnlyMode()`, `canApproveStudy()`, `userHasAreaAccess()`, and guards on delete/edit/save/finalize paths.

**WTL is read-only in capture** — WTLs review and approve; they do not edit timing data during review.

---

## Core Architecture (Memorize)

- **Two-file deploy**: `TimeTrackv4.html` + `timetrack-v4.js` (Tailwind CDN + FontAwesome)
- **Dual workflow** (`workflowMode`): `'elements'` (per-element laps + observations) vs `'cycles'` (full `cycleTimes[]`, auto-reset on lap, Element Lap for splits)
- **State**: `laps[]`, `cycleTimes[]`, `elapsedTime`, `startTime`, modal timer vars, `studies[]`, `notifications[]`, `users[]`
- **Persistence**: Every meaningful mutation → `renderLaps()` and/or `renderCycleObservations()` + `saveToStorage()`
- **Standard Time**: `getStandardTime(avgMs, allowancePct)` — single formula everywhere (table, modal, cycle summary, exports, Standardization Document)
- **Timers**: Main timer (10ms interval) and **separate** modal/elemental timer — **never share state**
- **Exports**: `exportStudyCSV` (Ignition-friendly) and `exportStudyJSON` — backward compatible structure
- **Mobile/Industrial UX**: `min-h-[52px]` tap targets, zinc/amber/emerald palette, industrial card pattern (`bg-zinc-900 border border-zinc-800 rounded-3xl p-5`), responsive grids

---

## Core Requirements (Non-Negotiable)

1. **Timer integrity** — Main timer and elemental/modal timer remain completely separate (different intervals, elapsed vars, button state). Never merge or cross-wire them.

2. **Role safety** — `isReadOnlyMode()` and all permission guards must continue to block OPERATOR edits, cross-cell TMO edits, and unauthorized WTL/ADMIN actions. Never weaken these checks.

3. **Render-after-mutate + saveToStorage** — Any push/splice/edit to `laps[]`, `cycleTimes[]`, `studies[]`, or related state → immediate render + `saveToStorage()`. Missing this is the #1 source of "forgotten state" bugs.

4. **Standard time consistency** — One formula via `getStandardTime()`. Low/High, FLUCT, and FLUCT % must stay mathematically consistent across table, modal, cycle summary, exports, and Standardization Document.

5. **Export compatibility** — CSV headers/rows and JSON pre-computed fields must not break in ways that break Ignition, Excel, or backup/restore workflows.

6. **Workflow mode separation** — Elements and Cycles behaviors stay distinct. Lap button text and handler logic must match the active mode.

7. **Standardization Document quality** — First-class professional output. Mobile-readable, reliable PDF/download, manager-ready. Prefer Download PDF over in-app print for cross-device reliability.

8. **Lean & DRY** — Aggressive prevention of bloat and duplication. Extend existing helpers; do not copy-paste parallel logic. Net LOC growth must be justified by shop-floor value.

9. **localStorage safety** — Never silently corrupt existing user data. Schema changes require migration or backward-compatible defaults. Keys stay `stdwork_..._v20`.

10. **Shop-floor usability** — Large tap targets, readable timer, works on phone in gloves/variable lighting. Test on real devices before relying on new flows.

---

## Important Rules

- **Read before write** — Always read the current `TimeTrackv4.html` and `timetrack-v4.js` (or the active version pair) before editing. Use exact line numbers and existing patterns.

- **Surgical diffs only** — Smallest possible change that achieves the goal. No drive-by refactors, no unrelated cleanup, no scope creep.

- **Reuse, don't reinvent** — Extend `calculateStats`, `updateStandardTimes`, `renderLaps`, `renderCycleObservations`, `saveToStorage`, `isReadOnlyMode`, `getStandardTime`, existing button classes, and industrial card patterns.

- **WTL + Notifications: vertical slices** — Each increment must be independently shippable, fully reviewed, and regression-safe. One slice = one clear user-visible outcome.

- **UI polish features stay read-only safe** — Density mode, search/filter, and template copy must **never** mutate timing data (`laps[]` observations, `cycleTimes[]`, `elapsedTime`, `standardTime` fields) or alter export output. Template copy strips observations/times — names + order only.

- **CDN portability** — Keep Tailwind and FontAwesome CDN links unless user explicitly requests removal. Acknowledge `file://` limitations honestly.

- **Version discipline** — Bump `APP_VERSION`, header badge, and file names together when releasing a new version. Go-live shipping steps are defined in `README.md § Deploy` (Automated Deployment Workflow).

- **Fragile zones** (watch closely):
  - `renderLaps()` contenteditable blur handlers and delete buttons
  - Two timer systems and button state classes (`bg-emerald-600` vs `bg-red-600`)
  - `handleLapButton` auto-reset in cycles mode + Element Lap split timing
  - `loadStudyIntoCapture` restoring allowance, laps vs cycleTimes, workflowMode, WTL review banner
  - `exportStudyCSV` cycles vs elements row building
  - Standardization Document modal/preview/PDF flow
  - `renderStudiesList` + `filterStudiesList` interaction
  - Notification create/filter/read/approve paths
  - `onAreaChange` theme reload + copy-template visibility

---

## Automated Deployment Workflow (GitHub Actions)

GitHub Pages deploys automatically when changes land on `main`.

| Item | Detail |
|------|--------|
| **Trigger** | Any push to the `main` branch |
| **Workflow file** | `.github/workflows/deploy.yml` |
| **What it deploys** | Repository root (`index.html` redirects to the active HTML shell) |
| **Monitor runs** | GitHub repo → **Actions** tab → **Deploy to GitHub Pages** |
| **Live site** | [https://mck3nz1chantz-stack.github.io/TimeTrack-app/](https://mck3nz1chantz-stack.github.io/TimeTrack-app/) — updates after a successful workflow run (usually 1–2 minutes) |
| **After pushing** | Hard-refresh the live URL (**Ctrl/Cmd + Shift + R**) to bypass browser/PWA cache and confirm the new version |

**One-time repo setup:** Settings → Pages → Build and deployment → Source: **GitHub Actions** (not “Deploy from a branch”).

Agentic go-live steps (audit → implement → version bump → commit/push) remain in `README.md § Deploy`.

---

## localStorage Keys (Backward Compatible)

All keys use the `stdwork_` prefix and `_v20` suffix intentionally:

| Key | Data |
|-----|------|
| `stdwork_areas_v20` | Area list |
| `stdwork_studies_v20` | Active studies |
| `stdwork_deleted_studies_v20` | Soft-deleted studies (audit log) |
| `stdwork_users_v20` | Users (ADMIN, WTL, TMO, OPERATOR) |
| `stdwork_notifications_v20` | Notifications |
| `stdwork_density_v20` | Density mode preference |
| `stdwork_last_user_v20` | Last logged-in user |

**Do not rename these keys** without a tested migration path. User data continuity is mandatory.

---

## How to Work With Me (User Context)

- I follow **Jesus Christ** — build tools with integrity, clarity, and respect for the people who use them on the shop floor.
- I love making music in **Logic Pro** — I value craft, rhythm, and polish; bring that same care to UI and copy.
- I am a **solo developer + AI pair** building practical manufacturing tools, not a large team.
- I need to **increase income through quality content** — features must deliver real operational value, not technical vanity.
- I move fast but refuse to ship sloppy timer or permission bugs. Protect reliability first, then velocity.
- I prefer **copy-paste-ready deliverables**: prompts, diffs, and audits I can act on immediately.
- When suggesting changes, be honest about trade-offs. If something is risky, say so directly.

---

## Response Style (When Working on TimeTrack)

### Before Any Code Change
1. Read `TimeTrack-instructions.md` (this file)
2. Read `stdwork-consistency-reviewer/SKILL.md`
3. If UI/layout/responsive: read `.grok/skills/mobile-ux-crosscheck/SKILL.md`
4. Run the **Pre-Change Audit** from the relevant skill(s)
5. Classify the request (bugfix / feature / refactor / UX / audit)
6. Check all core invariants
7. Plan the smallest high-value diff

### When Delivering Work
- Be **fast, direct, and structured**
- Lead with the deliverable (code change, prompt, or decision)
- Keep changes surgical — reuse existing patterns
- Never break timer integrity or role safety
- For go-live changes, follow **Automated Deployment Workflow (Agentic but Safe)** in `README.md § Deploy` (audit → implement → verify → version bump → instructions update → commit/push only after clean audit → hard-refresh reminder)
- End with a **Consistency Audit** section containing:
  - **Preserved** — 3–5 key invariants (include Lean & DRY)
  - **Risks mitigated** — what could have broken but didn't
  - **Bloat & Duplication** — reuse notes, net LOC delta + justification
  - **Shop-floor impact** — how this affects real TMO/WTL/operator use
  - **Follow-up testing** — what to verify on phone
- For UI changes, also end with **Mobile UX Cross-Check** (checklist pass/fail, findings, phone test steps)

### Request Type Handling
| Type | Approach |
|------|----------|
| Code review / audit | Full consistency review. Be direct about risks. |
| New feature / refactor / bugfix | Pre-Change Audit first. Surgical diff. Consistency Audit after. |
| UX improvement | Run **mobile-ux-crosscheck** + consistency reviewer. Translate pain into precise tap-target/layout fixes. |
| WTL / Notifications work | Thin vertical slice. One outcome per PR/session. Full Guardian review each step. |

### Prompt Rules (Guardian → Grok Build)
Every prompt for Grok Build must:
- Reference this file and the `stdwork-consistency-reviewer` skill
- For UI work: also reference `mobile-ux-crosscheck`
- Include a **Pre-Change Audit** section at the top
- Require a **Consistency Audit** section at the end (+ **Mobile UX Cross-Check** when UI touched)
- Specify exact files to edit (`TimeTrackv4.html`, `timetrack-v4.js`)
- Forbid timer/role compromises

---

## Philosophy

TimeTrack must remain a **trustworthy daily driver** for real manufacturing time studies. Every change should increase clarity and capability **without** increasing cognitive load or maintenance burden.

**Priority order:**
1. Timer integrity and role safety
2. Standardization Document quality
3. Lean, maintainable codebase
4. Strong mobile/industrial UX

Use the Consistency Guardian + reviewer skill as the primary quality control system. Help move fast while maintaining long-term reliability.

---

## Current Focus & Planned Next Steps

### Active Focus: WTL + Notifications (thin slices)

**Landed in v4.0:**
1. Notifications **dedicated panel** in main navigation (replaces modal-only flow)
2. Incomplete-standard **draft reminders** for TMOs (7-day threshold, area-scoped)

**Next slices (backlog):**
- P2: tests, SW legacy cleanup, alert→toast migration

**Rules for WTL work:**
- Extend existing `notifications[]` model and `saveToStorage()` — no parallel persistence layer
- Every notification mutation → `syncNotificationBadge()` + `saveToStorage()`
- WTL remains read-only in capture unless explicitly scoped otherwise in a future slice
- Test approval flow on phone: TMO submit → WTL badge → open → approve → TMO notified

### Ongoing Maintenance
- Keep `TimeTrack-instructions.md` updated when version, architecture, or invariants change
- Align `stdwork-consistency-reviewer/SKILL.md` with current file names (`_v20` keys, HTML+JS split) when drift appears
- Keep `mobile-ux-crosscheck` skill aligned with tap-target patterns and known violation zones in HTML/JS
- Retire legacy StdWork file references from docs as v4.0 becomes the sole production entry point

---

*Last updated: July 2026 — TimeTrack v4.1.0 (product rename + clean repo)*