---
name: mobile-ux-crosscheck
description: Reviews code changes from a mobile-first and tablet perspective, with special attention to industrial/shop-floor usability. Helps maintain good touch targets, safe areas, readability, and performance as the app grows. Run alongside stdwork-consistency-reviewer on any UI, layout, or interaction change.
---

# Mobile UX Cross-Check Skill

> **Canonical skill for agents:** `.grok/skills/mobile-ux-crosscheck/SKILL.md`  
> Grok Build must read that file at the start of any UI/layout work. This file is the human-readable project copy (same pattern as `stdwork-consistency-reviewer.md`).

## Purpose

This skill ensures that NewStandard remains highly usable on phones and tablets — especially in real manufacturing environments (gloves, bright lighting, one-handed use, variable screen sizes).

It acts as a quality gate for any UI, layout, or interaction changes.

## When to Use This Skill

- Before making changes to buttons, modals, tables, forms, or navigation
- When adding new features that affect the user interface
- During Pre-Change planning and Post-Edit review
- **Always together with** `stdwork-consistency-reviewer` for UI-related changes

## Core Principles

### 1. Touch Targets
- All interactive elements (buttons, links, icons, form controls) should have a minimum **44×44px** tap target (ideally 48×48px).
- Primary shop-floor actions (timer, save, login) use **48–52px** (`min-h-[48px]` / `min-h-[52px]`).
- Spacing between tap targets should be generous (minimum 8px gap recommended).

### 2. Safe Areas & Device Notches
- Respect safe area insets on iOS (notch, Dynamic Island, home indicator).
- Use `env(safe-area-inset-*)` where appropriate.
- Avoid placing important controls too close to screen edges on modern phones.
- Toasts and bottom-fixed UI must account for `safe-area-inset-bottom`.

### 3. Readability & Information Density
- Text should remain readable without zooming on phones.
- Avoid overly dense layouts on small screens.
- Use responsive typography and spacing.
- Do not use `text-[10px]` for primary operational labels.

### 4. Horizontal Scrolling
- The app should **never** require horizontal scrolling on phones or small tablets.
- Tables and wide content must scroll inside their container (`overflow-x-auto`) or reflow/hide columns.

### 5. Performance on Mobile
- Avoid heavy animations and complex transitions on mobile.
- Be mindful of large images or unnecessary re-renders.
- Keep initial load and interaction feel snappy.

### 6. Industrial / Shop-Floor Considerations
- Design for one-handed use where possible.
- Large, clear tap targets are more important than visual density.
- High contrast is helpful in bright factory lighting.
- Quick, reliable interactions matter more than fancy UI.

## Pre-Change Review Questions

Before implementing a UI change, ask:
- Will this still have good tap targets on a phone?
- Does this layout reflow properly on smaller screens?
- Are we respecting safe areas?
- Could this create horizontal scrolling on mobile?
- Is the interaction still easy with gloves or one hand?
- Do dynamically rendered buttons (`innerHTML` in JS) use the same min-height classes as static HTML?

## Common Issues to Watch For

- Buttons or icons that are too small or too close together
- Modals or cards that don't adapt well on phones
- Tables that break layout on small screens
- Text that becomes too small or cramped
- Fixed elements that conflict with notches or home bars
- Excessive padding or margins that waste space on mobile
- Density mode shrinking tap targets below 44px

## Post-Edit Checklist

After making changes, verify:
- [ ] All interactive elements meet minimum tap target size
- [ ] No horizontal scrolling on phone-sized screens (page level)
- [ ] Safe area insets are respected (especially on iOS)
- [ ] Layout remains usable in both portrait and landscape
- [ ] Text and spacing are still readable without zooming
- [ ] Performance feels acceptable on a typical phone
- [ ] JS-generated UI matches HTML tap-target standards

## How to Use This Skill

1. Run during planning (Pre-Change) — read `.grok/skills/mobile-ux-crosscheck/SKILL.md`
2. Run again after implementation (Post-Edit)
3. Combine with `stdwork-consistency-reviewer` for all UI-related changes
4. End technical responses with **Mobile UX Cross-Check** section (see skill for format)

This skill exists to protect the mobile experience as NewStandard continues to grow in features and complexity.