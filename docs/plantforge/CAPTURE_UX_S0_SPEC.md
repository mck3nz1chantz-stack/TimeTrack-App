# S0 — Record Element feel (confirm before code)

**Mission:** `timetrack-capture-ux` · **S1 implemented 2026-08-19** (halo + click fallback + guard). iPhone prove still Kenzi.  
**Scope of S1:** `#lap-btn` (elements), `#element-lap-btn` (cycles), `#modal-record-obs-btn`. Not a capture-chrome rewrite. **Do not touch timer math.**

## Goal

Eyes-off confirm: TMO hits Record Element without staring at glass. Confirm by **body** (haptic when the OS allows) + **peripheral vision** (halo that reads off-axis in a bright shop). Still a shop-floor instrument, not a form.

## Already shipped (keep, then extend)

| Have | Gap |
|------|-----|
| Pill, 56px min, 0.94 press, `--pressed` 200ms | Press is **local scale** — weak as peripheral signal |
| Hover halo on fine pointer only | **No** confirm halo on touch / iPhone |
| `navigator.vibrate` patterns | **iOS = no-op**; unused `lap` pattern |
| Success-path flash on three Record CTAs | Finalize haptic only; no audio |
| Split ≤ 0 guard | **No** double-tap debounce |
| `aria-label` on buttons | Flash not announced; do **not** hide button from SRs |

## S1 feel spec

### Press

- Keep physical travel: `:active` + `--pressed` scale **0.94** (token `--tt-record-press-scale: 0.94`).
- Duration of pressed chrome: **180–220ms** (token `--tt-record-press-ms: 200`). Honor `prefers-reduced-motion`: skip scale; keep color/ring.

### Peripheral halo (required for iPhone)

On **successful** record only (same moment as today’s flash):

1. **Button ring:** 4–6px amber (`--color-warning` / existing amber-400) around the pill, ~240–320ms, fade out. Visible in near-peripheral vision even if gaze is on the work.
2. **Edge flash (optional but preferred):** 8–12px inset glow on `#view-capture` or `#tour-capture-controls` using the same amber, **one shot**, no loop. Must not shift layout (no size change → no CLS).
3. Do **not** rely on hover media. Touch and mouse both get confirm halo.

Contrast: amber on zinc-950 already used; ring must stay ≥ 3:1 against adjacent chrome (WCAG non-text). Do not replace text label with color-only.

### Haptic

- Keep `triggerCaptureHaptic('element'|'cycle'|'finalize')`.
- Detect real support: function exists **and** `vibrate(0)` / try-catch does not throw; treat iOS as unsupported.
- If unsupported: **do not** pretend; go to visual + audio.

### Audio fallback (iOS / silent vibrate)

- Optional short **click** (≤80ms, Web Audio oscillator or tiny bundled wav). Default **on** for coarse/touch when haptic unsupported; **off** if `prefers-reduced-motion` or a Settings toggle `timetrack_capture_click_v1` = `0`.
- Must not block or run on the 10ms timer path except a fire-and-forget call after the lap is already recorded.
- No new permission prompt (OscillatorNode / AudioContext on user gesture is enough — record tap **is** the gesture).

### Double-record

- After a **successful** Record Element (main or cycle split or modal obs), ignore another record of the **same** control for **280ms** (`--tt-record-guard-ms`). Does **not** change split math; late taps after the guard still record a new split if elapsed grew.
- Do not debounce START/PAUSE or Cycle Reset in S1.

### Disabled / view

- No haptic, halo, or click when handler returns early (read-only, not running, split ≤ 0, finalized, last cycle element).
- Do not enable Record in `mode=view` / OPERATOR.

### A11y

- Keep visible label + `aria-label`.
- Optional: `aria-live="polite"` on a **single** existing status node (cycle indicator or a tiny “Recorded” live region) — one short phrase, not a toast pile.
- Keyboard `L` / `E` get the same halo + haptic/audio as tap.

## Tokens (add to TimeTrack `:root` only — no new design system repo)

| Token | S1 value |
|-------|----------|
| `--tt-record-press-scale` | `0.94` |
| `--tt-record-press-ms` | `200` |
| `--tt-record-halo-ms` | `280` |
| `--tt-record-halo-spread` | `6px` |
| `--tt-record-guard-ms` | `280` |

## Do not break (S1)

- `setInterval(..., 10)` main + modal clocks
- `getStandardTime` / WACT / TAKT / headroom / OR% / staffing formula
- `handleLapButton` / `pushElementsModeLapFromSplit` / `recordCycleTime` / observation arrays **semantics**
- Roles + `isReadOnlyMode` + OpsHub `mode=view`
- `postMessage` `plantforge.fact` / `stdwork.snapshot`
- PlaceTree H4/H5 (station propose/approve)
- `workspaceId` on facts
- Ports / live cache copy after edit: `~/Library/Caches/ChantzMedia/app-serve/8771-timetrack`

## Out of S1 (later if Kenzi asks)

Capture chrome density, station strip, study setup sheet, Finalize visual parity, START haptic, FTQ/5S/MOM, `:8768`.

## Prove S1

1. DevTools 390×664 + tablet: halo visible without hover.
2. Reduced-motion: no scale dance; halo or color still confirms.
3. Double-tap within 280ms: **one** element.
4. Note in session: iOS vibrate cannot be proven in Chrome desktop; Kenzi proves iPhone visual + optional click on LAN `:8771`.
