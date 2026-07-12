---
name: stdwork-consistency-reviewer
description: Use for any edit refactor feature addition or bugfix to TimeTrack (industrial time study web app; formerly TimeTrack / StdWork). Enforces core invariants for roles, timers, standard time calculations, exports, mobile UX, render/save discipline, and bloat/duplication prevention to keep the two-file codebase lean, consistent, and regression-free. Trigger on TimeTrackv*.html / timetrack-v*.js changes.
---

# TimeTrack Consistency Reviewer (formerly TimeTrack / StdWork)

## Purpose
Act as the dedicated guardian for the TimeTrack app (formerly TimeTrack / StdWork). Before and after any code change, perform a structured consistency audit (including bloat/duplication checks) so the tool remains reliable, lean, and maintainable for real shop-floor use on phone or laptop.

Core priorities (in order):
1. Timer integrity and role safety (never compromise)
2. Standardization Document quality — it is now a first-class professional deliverable that users show to managers and technicians. It must remain clean, readable on mobile, and reliably exportable as PDF.
3. Lean, maintainable two-file codebase (HTML shell + external JS)
4. Strong mobile/industrial UX for all features and outputs

Never break existing timer, lap, observation, role permission, or export behavior. Keep net code growth minimal and purposeful.

## Core Architecture (Memorize)
- **Two-file deploy** (v4.1+): `TimeTrackv4.html` (UI shell, styles, modals) + `timetrack-v4.js` (core logic). Tailwind CDN + FontAwesome. Ship both files together; never overwrite prior version pairs. Product name **TimeTrack**; localStorage keys remain `stdwork_*`.
- **Role model** (currentUser): ADMIN (full), TMO (cell-restricted via assignedCell), OPERATOR (read-only). Enforced by isReadOnlyMode() and guards in delete/edit/save paths.
- **Dual workflow** (workflowMode): 'elements' (per-element laps + observations → avg/stddev + standard time) vs 'cycles' (full cycleTimes array, auto-reset timer on lap). Lap button text and behavior switch dynamically.
- **State & Persistence**: laps[], cycleTimes[], elapsedTime, startTime, modal* vars, studies[], notifications[]. Every meaningful mutation MUST call renderLaps() or renderCycleObservations() + saveToStorage(). localStorage keys use `stdwork_*_v20` (intentional backward-compat prefix).
- **Standard Time**: Centralized getStandardTime(avgMs, allowancePct) = round(avg * (1 + pct/100)). Live recalc on allowance change. Shown in table, elemental modal, cycle summary, and both exports.
- **Timers**: Main (10ms interval, toggleStartPause, handleLapButton, cycleReset). Separate modal timer for elemental observations. Never share state.
- **Exports**: exportStudyCSV (Ignition-friendly columns, quoted names, SUMMARY rows) and exportStudyJSON. Must stay backward compatible.
- **Mobile/Industrial UX**: Large tap targets (min-h-[52px]), responsive grids that stack on <400px, readable timer (text-[44px] sm:text-[76px] etc.), consistent zinc/amber/emerald palette, industrial shadows.

## Companion Skill: Mobile UX Cross-Check

**Any change that touches UI, layout, modals, tables, forms, navigation, or responsive classes** must also run the **`mobile-ux-crosscheck`** skill (`.grok/skills/mobile-ux-crosscheck/SKILL.md`, project copy: `mobile-ux-crosscheck.md`).

- Pre-Change: run both skills' planning questions
- Post-Edit: end with **Consistency Audit** + **Mobile UX Cross-Check** sections
- Consistency reviewer owns timer/role/export invariants; mobile-ux-crosscheck owns tap targets, safe areas, scroll discipline, readability

## Pre-Change Audit (Run Every Time)
1. Read the current full app file (TimeTrackv*.html / newstandard-*.js or relevant large sections) with read_file to see exact current implementation and line numbers.
2. If the change touches UI/layout: read and run **mobile-ux-crosscheck** Pre-Change questions in parallel.
3. Classify the intended change: Does it touch timer logic? Role checks? Rendering? Export format? Allowance calc? New UI control?
3. Confirm the edit is **surgical** — smallest possible diff that achieves the goal. Avoid rewriting large functions unless necessary for the feature.
4. Check against invariants below. If any would be violated, redesign the approach or explicitly note the trade-off and get user confirmation.
5. Plan the exact render/save calls that must follow the mutation.
6. **Bloat/Duplication scan**: Mentally search (or plan equivalent) for duplicate patterns this change might create — e.g. another role if-check, another saveToStorage call site without render, another time formatter, or copy-pasted button toggle logic. If found, redesign to extend existing helper instead of adding parallel code.

## Non-Negotiable Invariants (Any Change Must Preserve These)
- **Role Safety**: isReadOnlyMode() logic and its callers (deleteElement, contenteditable blur, finalize, etc.) must continue to block OPERATOR and cross-cell TMO edits. Never remove or weaken these checks.
- **Timer Integrity**: Main timer and modal timer remain completely separate (different intervals, elapsed vars). handleLapButton in cycles mode must reset timer and push to cycleTimes. cycleReset must cleanly stop intervals and reset displays/buttons.
- **Observation & Stats Discipline**: calculateStats() used everywhere for obs. Adding obs in modal must immediately re-render modal stats + standard time. Element names are contenteditable only when !readOnly.
- **Standard Time Propagation**: Changing allowance-input must trigger updateStandardTimes() → renderLaps() + cycle summary. All places showing "Standard Time" or "Standard Cycle" use the same formula.
- **Render After Mutate**: Any push/splice/edit to laps[] or cycleTimes[] or study data → immediate renderLaps() and/or renderCycleObservations() and saveToStorage(). Missing this is the #1 source of "forgotten" state bugs.
- **Export Compatibility**: CSV header and row structure (StudyID,StudyName,Area,Date...,StandardTime_ms,StandardTime_formatted,Notes) must not change in breaking ways. JSON must include all pre-computed standardTime/obs* fields from finalizeAndSaveStudy.
- **Mobile Usability & Output Quality**: New buttons/inputs get min-h-[52px] (primary) or min-h-[44px] min-w-[44px] (secondary/icon). Tables use contained overflow-x-auto — never page-level horizontal scroll on phone. The Standardization Document modal/preview and PDF export flow must be usable and reliable on phones (readable text, scrollable content, dependable download). No tap targets below 44×44px on mobile. Fixed bottom UI (toasts, banners) must respect safe-area insets. PDF/download flows are preferred over in-app print for cross-device reliability. Verify with **mobile-ux-crosscheck** Post-Edit checklist.
- **localStorage Versioning**: If schema evolves (new fields in studies), either keep old keys working or add migration in loadFromStorage. Never silently corrupt existing user data on reload.
- **No CDN Breakage for Portability**: Keep Tailwind script and FontAwesome link unless user explicitly asks to remove (acknowledge iOS local-file limitations honestly).
- **Lean & DRY Codebase (Bloat/Duplication Guard)**: Changes must not introduce unnecessary duplication or bloat. Before coding, scan for existing similar logic (role checks, saveToStorage calls, time formatting, render patterns, button state toggles). Extend helpers instead of copying blocks. New code must reuse established patterns (industrial cards, min-h-[52px] targets, zinc/amber palette). Net LOC growth must be justified by user value; prefer minimal viable slices. Dead code or rarely-used paths should be flagged for removal or toggle-hiding.

## Post-Edit Self-Review Protocol
After writing the edit:
- Verbally list in your thinking: "Consistency Audit: [invariant 1 preserved because...], [2 preserved...], [Lean/DRY preserved because...]"
- Simulate dangerous paths: "If OPERATOR opens a saved study from this change → still read-only? If TMO on wrong cell → blocked? If user changes allowance mid-study → standards update live?"
- Check for common regressions: duplicate IDs, event listeners not re-attached after re-render, keyboard shortcuts firing in wrong views, timer buttons not updating text correctly.
- Confirm finalizeAndSaveStudy still captures current allowance and pre-computes standards correctly.
- If the change adds new state, ensure it is saved and restored on loadStudyIntoCapture.
- **Bloat & Duplication check**: Confirm no >4-line near-duplicate blocks were introduced. Verify reuse of helpers (calculateStats, updateStandardTimes, renderLaps/renderCycleObservations, saveToStorage, isReadOnlyMode, getStandardTime, existing button classes). Note net line delta and justification. Flag any copy-paste that should have been a small extension to an existing function.

## When Adding New Features
- **Lean first**: Prefer extending existing systems (add to elements mode or cycles mode, reuse role banner pattern, reuse dashboard-card style, extend calculateStats or updateStandardTimes) over creating parallel unrelated code paths or new standalone functions.
- New UI sections must follow the industrial card pattern (bg-zinc-900 border border-zinc-800 rounded-3xl p-5) and large-tap-target rules. Do not invent new Tailwind combos.
- For complex new logic (e.g. new stats, new export variant), first implement the thinnest slice that can be toggled/hidden behind existing mode switches or a simple flag.
- Always update the mode-instructions div text if behavior changes for the user.
- When working on the Standardization Document (modal, preview, or export), treat it as a first-class deliverable: protect readability on mobile, clean PDF output, and professional appearance. Prefer Download PDF patterns over in-app print for reliability across devices.
- Document the new behavior in the skill's mental model for future reviews (but keep SKILL.md concise).
- Justify any net LOC increase >20 lines with clear user value for shop-floor use. Aim for minimal viable implementation.

## Response Discipline (When This Skill Is Active)
Lead with the deliverable or the edit. Then include a short "Consistency Audit" section (and **Mobile UX Cross-Check** when UI was touched — see `mobile-ux-crosscheck` skill):
- Preserved: list 3-5 key invariants (include Lean & DRY)
- Risk mitigated: what could have broken but didn't
- Bloat/Duplication: No new duplication introduced (or: consolidated X). Reused Y pattern. Net LOC: +Z (justified because...)
- Why this change is safe for shop-floor use
- Any follow-up testing the user should do on phone

Be direct. No fluff. Respect the two-file deploy model unless the user explicitly requests a build step or further splitting.

## Known Fragile Zones (Watch Closely)
- renderLaps() contenteditable blur handlers and delete buttons (readOnly dependent)
- The two timer systems and their button state classes (bg-emerald-600 vs bg-red-600)
- cycleTimes handling in cycles mode + the auto-reset in handleLapButton
- loadStudyIntoCapture restoring allowance, laps vs cycleTimes, and setting correct workflowMode
- exportStudyCSV building rows differently for cycles vs elements paths
- Role warning banner logic in loadStudyIntoCapture
- Standardization Document modal, preview layout, and PDF/download function (mobile readability + reliable export are now high priority)
- Notifications panel (`view-notifications`, `renderNotificationsPanel`, draft reminders)

## Bloat & Duplication Prevention (Core Guardrail)
- **Why critical for two-file app**: Unchecked growth or duplication turns the ~7k-line JS + ~2k-line HTML into a maintenance liability. One place gets fixed, the duplicate stays buggy. Mobile performance and cognitive load suffer.
- **Pre-implementation discipline**:
  - Before writing code, explicitly ask: "Does nearly identical logic already exist elsewhere (role gating, persistence, rendering, time math, UI state)?"
  - Search patterns: `isReadOnlyMode`, `saveToStorage`, `getStandardTime`, `msTo`, button class swaps (`bg-emerald`, `bg-red`), contenteditable handlers, modal open patterns.
  - If yes — extend the existing function with a parameter, flag, or early-return instead of adding a new block.
  - For UI: reuse `dashboard-card`, `btn-primary`/`btn-danger` classes, `min-h-[52px]`, zinc/amber/emerald palette. No new ad-hoc Tailwind.
- **Red flags during review**:
  - Any copied >4 line block that does the same thing in two places.
  - New helper functions that duplicate 60%+ of an existing one.
  - Features that add permanent UI/state without a way to toggle off or that always run.
  - Experimental code left in main path instead of behind a dev flag or advanced section.
- **Post-edit verification**:
  - "Could any part of this diff have been achieved by editing 1-3 lines in an existing function?"
  - "Is there now more than one place that needs to be updated if X behavior changes?"
  - Track approximate net LOC delta in the Consistency Audit. Growth must be proportional to delivered shop-floor value.
- **Long-term hygiene**: When the skill is used, periodically note opportunities to consolidate near-duplicates or remove low-value paths. Goal: keep the file tight, fully understandable by one person, and fast to load/edit on phone.

This skill exists so TimeTrack stays maintainable, lean, and trustworthy as a daily driver for real manufacturing time studies — with special emphasis on timer integrity, role safety, and the Standardization Document as a professional, mobile-friendly, reliably exportable deliverable.

Use it on every TimeTrack task.

## New Invariant (UI Polish & Productivity Features)
- Density mode, client-side search/filter, and element template copy must **never** mutate timing data (`laps[]` observations, `cycleTimes[]`, `elapsedTime`, `standardTime` fields) or alter export output.
- Template copy must **always** strip observations/times and transfer only element `name` + order.
- New UI controls in capture or studies views must respect `isReadOnlyMode()`, `workflowMode`, and role.

## Pre-Change Audit Additions
- When adding buttons/filters/modals in capture or studies, verify visibility logic gates on `isReadOnlyMode()`, `workflowMode`, and `currentUser.role`.
- Confirm area-change side effects (theme apply, copy button visibility, re-render) do not interfere with running timer.

## Fragile Zones (add)
- `renderStudiesList` + `filterStudiesList` interaction (search term + mode chips + role filter)
- `renderNotificationsPanel` + `setNotificationFilter` + `maybeCreateDraftReminders` (must call syncNotificationBadge + saveToStorage on every mutation)
- `copyElementsFromStudy` + `openCopyTemplateModal` (must not touch active timer or standard time calc)
- Density class application + re-render paths in open views

## Context Window Note
Area change (`onAreaChange`) now also triggers theme reload + copy-template button visibility. Keep this data flow in mind for any future capture-view enhancements.