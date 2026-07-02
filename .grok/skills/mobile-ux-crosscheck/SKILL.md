---
name: mobile-ux-crosscheck
description: Reviews NewStandard UI and layout changes from a mobile-first and tablet perspective for industrial/shop-floor use (gloves, bright lighting, one-handed use). Enforces 44×44px tap targets, safe areas, no page-level horizontal scroll, readable density, and snappy performance. Run alongside stdwork-consistency-reviewer on any button, modal, table, form, or navigation change. Trigger on mobile UX, responsive layout, touch targets, safe area, tablet, phone, shop-floor usability, or /mobile-ux-crosscheck.
---

# Mobile UX Cross-Check (NewStandard)

## Purpose

Quality gate for **phones and tablets** in real manufacturing environments. NewStandard is used daily on the shop floor — mobile UX is not optional polish.

**Pair with `stdwork-consistency-reviewer` on every UI-related change.** Consistency reviewer owns timer/role/export invariants; this skill owns touch, layout, readability, and safe-area discipline.

## When to Run

**Pre-Change (planning):**
- Before editing buttons, modals, tables, forms, navigation, or capture/studies layouts
- When adding features that add UI surface area
- When density mode, overflow menus, or responsive breakpoints change

**Post-Edit (verification):**
- After HTML class changes in `NewStandardv3.3.html`
- After dynamic UI in `newstandard-v3.3.js` (`innerHTML`, `className`, toast, list rows)
- Before shipping any slice that TMOs/WTLs will use on phone

## NewStandard Tap-Target Standard

| Control type | Minimum | Preferred pattern |
|--------------|---------|-------------------|
| Primary actions (timer, save, login) | 48px height | `min-h-[52px]` or `min-h-[48px]` + generous padding |
| Secondary / icon buttons | 44×44px | `min-h-[44px] min-w-[44px]` |
| Gap between adjacent tap targets | 8px+ | `gap-2` minimum in button groups |

**Red flags to grep before/after edits:**
- `min-h-[28px]`, `min-h-[32px]`, `min-h-[36px]` on interactive elements
- Buttons with only `text-xs px-2 py-1` and no min-height
- Desktop-only shrink: `@media (min-width: 640px) { ... min-height: 32px }` without mobile 44px baseline

## Safe Areas & PWA

**Already in place (preserve):**
- `viewport-fit=cover` on `<meta name="viewport">`
- `#top-bar`, `#offline-indicator`, `#pwa-install-banner` use `env(safe-area-inset-*)`

**Must verify on new fixed/sticky UI:**
- Toasts, bottom bars, modal footers, sticky CTAs need `env(safe-area-inset-bottom)`
- Full-screen modals (`h-[100dvh]`) must not hide controls under home indicator
- Sticky header + tall content: no double-padding regressions at notch

**Toast pattern (use when touching `showToast`):**
```css
bottom: max(1.5rem, env(safe-area-inset-bottom, 0px));
```

## Horizontal Scroll Rule

**Page-level:** The app must never require horizontal scrolling at phone widths (320–430px).

**Allowed:** Contained `overflow-x-auto` inside cards/modals for wide tables (elements table, std doc table, line report) — user scrolls *inside* the card, not the whole page.

**Verify:**
- No `min-width` on top-level layout wrappers that exceed viewport
- Tables either hide columns on `sm:`/`md:` breakpoints or live inside `overflow-x-auto` parents
- Studies list action rows wrap or stack on narrow screens (`flex-col` / `flex-wrap`)

## Readability & Industrial Density

- Avoid `text-[10px]` for **primary** operational labels users must read at arm's length
- `text-[10px]` acceptable for badges, secondary metadata, chart legends — not for element names or timer-adjacent stats
- Mobile elements table uses `0.75rem` — do not shrink further without strong justification
- High contrast: zinc/amber/emerald palette; don't rely on low-opacity gray alone for critical status

## Performance on Mobile

- No heavy animation additions on capture view (timer path is hot)
- Avoid large uncapped images in work instructions
- Re-render discipline unchanged — but note that `renderLaps()` on phone is expensive; don't add per-keystroke re-renders

## Pre-Change Questions

1. Will every new/changed control meet 44×44px on phone?
2. Does layout reflow at 390px and 768px without page horizontal scroll?
3. Are safe areas respected for fixed bottom/top elements?
4. Can a gloved thumb hit controls one-handed?
5. Does density mode make targets *smaller*? (It must not.)

## Post-Edit Checklist

- [ ] All interactive elements ≥ 44×44px on mobile (primary ≥ 48px)
- [ ] No page-level horizontal scroll at 390px width
- [ ] Safe area insets on new fixed/sticky elements
- [ ] Portrait and landscape usable for capture + studies
- [ ] Text readable without zoom (no new sub-10px primary copy)
- [ ] Dynamic JS buttons include same min-height classes as static HTML
- [ ] Modal close/done buttons remain reachable on iPhone with home bar

## Known Violation Zones (audit these first)

| Area | File | Issue pattern |
|------|------|---------------|
| Element row actions | `newstandard-v3.3.js` `renderLaps()` | 36px clock/delete/list-check buttons |
| Element type/VA selects | `renderLaps()` | `min-h-[32px]` on sm+ visible columns |
| Studies card icon row | `renderStudiesList()` | Export/delete icons missing `min-h-[44px]` |
| Audit log actions | audit render | `py-1.5` recover/delete buttons |
| Modal observation delete | elemental modal list | 36px × button |
| Admin WTL area chips | user management | `min-h-[36px]` checkboxes |
| Toast position | `showToast()` | `bottom-6` without safe-area |
| Element name edit | `renderLaps()` | `min-h-[28px]` contenteditable |
| Login sign-in | HTML | add explicit `min-h-[48px]` for parity |

## Response Discipline

When this skill is active, append a **Mobile UX Cross-Check** section after the Consistency Audit:

- **Pass / Fail** per checklist item (brief)
- **Findings** — file + line or function, severity (P1 tap target, P2 scroll/readability, P3 polish)
- **Recommended fix** — exact class changes, no drive-by refactors
- **Phone test** — 1–3 manual checks on device or 390px emulator

Be direct. If a change trades density for tap targets, say so and recommend the shop-floor-safe choice.

## Integration

- **Mandatory** for UI changes per `NewStandard-instructions.md`
- **Always combine** with `stdwork-consistency-reviewer` — never skip role/timer checks for UX work
- Project copy for humans: `mobile-ux-crosscheck.md` (repo root)