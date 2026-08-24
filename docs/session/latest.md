# TimeTrack — session latest

**Updated:** 2026-08-24  
**Version:** v4.2.9  
**PlantForge status:** `production_reference` · archetype `standardized-work`

## Just completed

- **v4.2.9:** Access home (WRITE vs VIEW per area); plant directory is OpsHome only. Cache `timetrack-v4.2.9-cache`.
- **v4.2.6:** Header **OpsHome** (Back) always leaves TimeTrack for `:8770/?cell=&view=area`. Shop map + area-hub views `display:none`. No TT plant floor. Cache `timetrack-v4.2.6-cache`.
- **v4.2.5 routing:** login → new study; permitted cells only.
- **Element extra-timer:** bottom sheet, pinned × / Done, scroll body, safe-area footer.
- **Element part numbers:** optional `partNumber`; display `name (part: 801-122)`; std doc + CSV.
- **Cache:** `timetrack-v4.js?v=4.2.5` · SW `timetrack-v4.2.5-cache` (old `?v=4.2.1` was why UI did not update).

## Product state

OpsHome map is the plant **directory/diagnostics**. TimeTrack is the **place writer + time-study product**. Next mission: `opshome-map-directory-first`.

## Next (implement in new chat)

Handoff SSOT: `$LAUNCHER/docs/session/HANDOFF_PROMPT_OPSHOME_MAP_DIRECTORY_FIRST.md`

1. ~~**M0**~~ Proved locally: badge v4.2.5 (`TimeTrackv4.html` + JS), extra-timer ×/Done reachable at 664px height, part number modal, TMO area = assigned cell only. Kenzi still hard-refresh phone PWA if cache stale.
2. ~~**M1**~~ PlaceTree ingest + cell alias on OpsHome crop (Station 3 pending WTL on ASM55).
3. **M2** Map → filter → app → OpsHome same cell; switch apps via map.
4. **M3** Ask before kiosk binding schema.

## Resume prompt

```
PlantForgeContinue / OpsHomeContinue — map directory first (opshome-map-directory-first)

Paste $LAUNCHER/docs/session/HANDOFF_PROMPT_OPSHOME_MAP_DIRECTORY_FIRST.md copy-paste block.
TimeTrack path: ~/ChantzMedia/ChantzMediaProjects/TimeTrack (v4.2.5).
```

## Open issues

- Device/PWA may still serve old JS until hard refresh / cache restage.
- K2 fact ledger / K3 typed export parked until M1–M2.
