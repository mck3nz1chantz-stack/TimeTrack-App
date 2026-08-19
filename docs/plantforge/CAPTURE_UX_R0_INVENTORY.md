# R0 — Record / capture CTA inventory (v4.2.4)

**Date:** 2026-08-19 · **Source:** `TimeTrackv4.html` + `timetrack-v4.js` · **Serve:** `:8771`  
**Not a product rewrite.** Timer math unchanged.

## Surfaces (Record family)

| ID | Label / role | Mode | Handler | Flash | Haptic kind | Disabled / hidden |
|----|----------------|------|---------|-------|-------------|-------------------|
| `#lap-btn` | **RECORD ELEMENT** (elements) or **RECORD CYCLE** (cycles) | elements / cycles | `handleLapButton()` | Yes — `#lap-btn` only in **elements** after a successful split | `element` (elements) · `cycle` via `recordCycleTime()` (cycles) | Elements: disabled + `opacity-50` when `elementsDefineFinalized`. Cycles: never disabled by finalize lock. Hidden: no. |
| `#element-lap-btn` | **RECORD ELEMENT** (cycle split) | cycles only | `handleElementLapInCycles()` | Yes | `element` | Hidden unless cycles + not read-only + `laps.length > 0`. Disabled when last element / all logged / split ≤ 0 (`getMainTimerElapsed() ≤ cycleElementLapAnchor`). `#element-lap-btn:disabled { pointer-events: none }`. |
| `#modal-record-obs-btn` | **RECORD ELEMENT** (elemental modal) | modal timer (separate 10ms clock) | `recordElementalObservation()` | Yes | `element` | If modal not running: tap **starts** modal timer (no flash/haptic). If no target lap: return. Read-only: return. |
| `#finalize-elements-btn` | **FINALIZE ELEMENTS** | elements | `finalizeElementsTiming()` | **No** | `finalize` | Hidden when not elements or read-only or already finalized. Disabled until timer activity. |
| `#start-pause-btn` | START / PAUSE | both | `toggleStartPause()` | No | **None** | Read-only no-op. |
| `#cycle-reset-btn` | Cycle Reset | both | `cycleReset()` | No | **None** | Read-only no-op. |

## Haptic implementation (exists)

```js
CAPTURE_HAPTIC_PATTERNS = {
  lap: [30],                 // defined — **never called**
  element: [48, 28, 52],     // Record Element (main + cycle split + modal)
  cycle: [22, 40, 22],       // Record Cycle
  finalize: [35, 55, 35],    // Finalize Elements
}
```

- Gate: `navigator.vibrate` is a function **and** (`pointer: coarse` **or** touch).
- `try/catch` no-op if blocked.
- **No audio click.**
- **No `aria-live` on the button itself.** Cycle next-element strip is `role="status"` `aria-live="polite"`.

## Flash implementation (exists)

- `flashRecordElementButton`: add `record-element-btn--pressed` for **200ms**.
- Skips if missing / `disabled` / `opacity-50`.
- CSS: scale **0.94**, inset shadow, brightness — **button-local**, not a viewport/peripheral halo.
- Hover **amber ring** only under `@media (hover: hover) and (pointer: fine)` — **not** on iPhone.

## Double-record / debounce

- **No time debounce.**
- Guards: `splitTime <= 0` (elements + cycle element lap); `cycleTimeToSave <= 0` (cycle); read-only / finalized early return.
- Fast double-tap while running **can** create two elements/obs if both splits are > 0 (10ms clock makes that easy after ~1 frame).
- Keyboard: `L` → `handleLapButton` when running; `E` → cycle element lap; `Space` start/pause. Same guards, no extra debounce.

## Capture vs view

`isReadOnlyMode()`: session flag · OpsHub `mode=view` · OPERATOR · TMO off-cell · guest without OpsHub cell. All record handlers return first. Operator / view never get haptic from these paths.

## Layout notes (DevTools)

| Viewport | `#lap-btn` box (Define Elements, idle) |
|----------|----------------------------------------|
| 390×664 mobile+touch | **352×66** — full-width pill, ≥48px |
| 768×1024 tablet | **416×66** — centered `max-width: 26rem` at sm+ |

Visual (390): START (green) → RECORD ELEMENT (amber/red pill) → Cycle Reset (narrower) → FINALIZE (violet, dim until activity). Install banner + study-setup sheet sit above first open.

## iOS vibrate reality

| Platform | `navigator.vibrate` |
|----------|---------------------|
| Android Chrome | Works (patterns as ms arrays) |
| Desktop Chrome | Function often exists; we **gate off** unless coarse/touch |
| **iOS Safari / iOS Chrome / PWA Add-to-Home** | Vibration API **not implemented** (WebKit). Call is missing or silent no-op. **iPhone field = visual (+ optional audio) only.** |

Cannot be fixed in a web page without a native wrapper. Spec must treat vibrate as **best-effort**.
