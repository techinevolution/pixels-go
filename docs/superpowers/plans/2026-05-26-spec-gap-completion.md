# Arrow Tiles Spec Gap Completion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bring the current Arrow Tiles repo closer to the game design spec by adding the missing cinematic feedback, Chain Attack polish, power-up feedback, solution-path metadata, and audio support that were not included in the first playable.

**Architecture:** Keep the puzzle engine pure and testable, then layer richer feedback through app/UI state so move rules remain stable. Camera moments, popups, shake, and reward effects live in the UI loop; generator/solver metadata lives in the game layer; audio variants stay behind the existing silent-failure audio manager.

**Tech Stack:** Vite, TypeScript, Vitest, Playwright, static itch export, DOM/CSS pixel-art animation, HTMLAudioElement MP3 playback.

---

## Spec Gap Audit

Implemented or mostly implemented:
- Static itch.io browser export with top-level `itch-upload/index.html`.
- No server dependency for play.
- Tap/click clears, bad collisions, Lucky clears, shove clears, failed shove collisions.
- Successful clears reserve exiting tiles so follow-up taps can happen during animation.
- Pan, wheel zoom, and pinch zoom.
- HUD hearts, streak counter, streak meter, hint and Chain Attack buttons on medium levels.
- Easy 10x10 level pack plus larger medium levels.
- Solver-verified levels.
- Hidden grid/dots, reset, level select, dark/light mode.
- MP3-safe audio manager that tolerates missing files.

Intentional design divergences from the written spec:
- The spec says direction-colored arrows; playtesting later changed arrows to uniform white/cream so direction is not color-solved.
- The spec says dot lattice; playtesting later requested hiding dots where there are no tiles, and the current game hides the grid completely.
- The spec says the player starts with 1 hint; playtesting later moved power-ups and hints out of easy levels. Current medium levels start with 1 hint.
- The spec originally listed `CLEAR!`/shove messages indirectly through feedback ideas; playtesting removed routine clear/shove text. Keep routine clears text-free.

Missing or partial features to add:
- Lucky clear camera moment: fakeout collision beat, `LUCKY!`, zoom out to show both tiles escaping, then restore the player camera.
- Bad collision camera moment: zoom toward impact, screen shake, heart-break visual, then restore camera.
- Shove-heartbreak feedback: stronger pile-up timing plus camera restore; current bump exists but no camera or heart break.
- Chain Attack polish: overlay should say `CHAIN ATTACK` and `CLICK THOSE CHAINS!`, zoom out to show marked chains, refresh marks during the timer, and allow forgiving near-chain taps.
- Chain Attack miss behavior: empty/wild misses should interrupt Chain Attack with a bad-collision-style penalty instead of doing nothing.
- Power-up reward feedback: charged clears currently update inventory, but there is no visible reward burst/badge or specific power-up audio.
- Generator/solver metadata: generated or packed levels are solver-verified but do not store/expose a solution path for debugging.
- Audio variants/music: audio supports MP3, but common effects have only one path and there is no music loop support yet.
- End-state feedback: no level complete or out-of-hearts feedback is surfaced even though audio ids exist for win/lose.

## File Structure

- `src/ui/camera.ts` - add helper(s) for fitting/focusing camera moments without moving rule logic into UI rendering.
- `src/ui/app.ts` - manage camera moment state, Chain Attack zoom state, power-up feedback state, level completion/loss checks, and audio dispatch.
- `src/ui/render.ts` - render richer overlays: heart break, Chain Attack subtitle, power-up gain badges, level complete/loss banners.
- `src/ui/input.ts` - add optional near-chain targeting hook or callback so Chain Attack can resolve forgiving taps.
- `src/styles.css` - add shake, heart-break, Lucky/collision, Chain Attack, power-up, win/loss pixel animations.
- `src/game/types.ts` - add optional solution-path metadata and maybe `lastReward`/completion data types if needed.
- `src/game/solver.ts` - expose stable solution path metadata in reusable form.
- `src/game/levelPack.ts` - attach or export debug solution paths for packed levels.
- `src/game/audio.ts` - add MP3 variant registry and simple loop controller for music.
- `src/**/*.test.ts` - unit tests for metadata, audio variants, render state.
- `tests/browser/pointer.spec.ts` - browser tests for camera moments, Chain Attack targeting, power-up feedback, static export behavior.

## Task 1: Camera Moments For Special Outcomes

**Files:**
- Modify: `src/ui/camera.ts`
- Modify: `src/ui/app.ts`
- Modify: `src/ui/render.test.ts`
- Modify: `tests/browser/pointer.spec.ts`

- [x] Add camera helpers for fitting the board and focusing an impact point.
- [x] On Lucky clear, save the current camera, zoom/center enough to show escaping tiles, then restore after the payoff begins.
- [x] On bad collision and shove-heartbreak, save the current camera, focus the involved collision area, then restore after collision feedback.
- [x] Keep routine clears camera-free.
- [x] Add unit tests that Lucky, bad collision, and shove-heartbreak change camera then restore.
- [x] Add browser tests that Lucky cleanup does not restart the popup and the camera returns.
- [x] Run `npm test -- src/ui/render.test.ts src/ui/camera.test.ts`.
- [x] Run `npm run test:browser -- --grep "Lucky"` and full `npm run test:browser`.
- [x] Commit: `feat: add special move camera moments`.

## Task 2: Heart Break And Screen Shake Feedback

**Files:**
- Modify: `src/ui/render.ts`
- Modify: `src/styles.css`
- Modify: `src/ui/render.test.ts`
- Modify: `tests/browser/pointer.spec.ts`

- [ ] Render a pixel heart-break overlay for `bad-collision` and `shove-heartbreak`.
- [ ] Add a short stage/shell shake class during collision feedback.
- [ ] Ensure collision overlays do not block clicks on unrelated tiles.
- [ ] Keep the existing `CLACK!` popup from duplicating on redraw.
- [ ] Add render tests for heart-break overlay and shake class.
- [ ] Add browser test that a heartbreak shows one heart-break overlay and loses one heart.
- [ ] Run `npm test -- src/ui/render.test.ts`.
- [ ] Run `npm run test:browser -- --grep "heartbreak"`.
- [ ] Commit: `feat: add heartbreak feedback`.

## Task 3: Chain Attack Presentation And Camera

**Files:**
- Modify: `src/ui/app.ts`
- Modify: `src/ui/render.ts`
- Modify: `src/styles.css`
- Modify: `src/ui/render.test.ts`
- Modify: `tests/browser/pointer.spec.ts`

- [ ] Change overlay copy to include `CHAIN ATTACK` and `CLICK THOSE CHAINS!`.
- [ ] When Chain Attack starts, save the player camera and zoom out to show current marked chains.
- [ ] Keep Chain Attack zoom active while chains remain and restore camera when the timer ends or the mode ends.
- [ ] Preserve rapid chain clears: marked tiles reserve/exit immediately and newly available chains refresh.
- [ ] Add tests for overlay copy and camera restore.
- [ ] Run `npm test -- src/ui/render.test.ts`.
- [ ] Run `npm run test:browser -- --grep "Chain"`.
- [ ] Commit: `feat: improve chain attack presentation`.

## Task 4: Forgiving Chain Attack Targeting And Miss Penalty

**Files:**
- Modify: `src/ui/input.ts`
- Modify: `src/ui/app.ts`
- Modify: `src/ui/render.ts`
- Modify: `src/ui/input.test.ts`
- Modify: `src/ui/render.test.ts`
- Modify: `tests/browser/pointer.spec.ts`

- [ ] During Chain Attack, allow taps near a marked chain tile to resolve to that marked chain when no exact tile is hit.
- [ ] Use a bounded radius so ordinary non-chain play is not affected.
- [ ] Treat clear misses during active Chain Attack as an interrupt: lose one heart, reset streak, end Chain Attack, and show collision feedback.
- [ ] Do not make empty-board clicks outside Chain Attack cost hearts.
- [ ] Add input tests for near-chain hit targeting.
- [ ] Add browser tests for near-chain clear and empty miss interrupt.
- [ ] Run `npm test -- src/ui/input.test.ts src/ui/render.test.ts`.
- [ ] Run `npm run test:browser -- --grep "Chain"`.
- [ ] Commit: `feat: add forgiving chain attack targeting`.

## Task 5: Power-Up Reward Feedback

**Files:**
- Modify: `src/game/types.ts`
- Modify: `src/game/engine.ts`
- Modify: `src/ui/app.ts`
- Modify: `src/ui/render.ts`
- Modify: `src/styles.css`
- Modify: `src/game/engine.test.ts`
- Modify: `src/ui/render.test.ts`
- Modify: `tests/browser/pointer.spec.ts`

- [ ] Extend move results or game state so a charged clear reports collected rewards.
- [ ] Render a small pixel reward burst/badge for Heart, Hint, and Chain Attack gains.
- [ ] Play specific power-up audio where available.
- [ ] Preserve the rule that full-heart Heart rewards convert to Hint, not Chain Attack.
- [ ] Add engine tests for reward reporting.
- [ ] Add render/browser tests for visible reward feedback.
- [ ] Run `npm test -- src/game/engine.test.ts src/ui/render.test.ts`.
- [ ] Run `npm run test:browser -- --grep "power"`.
- [ ] Commit: `feat: show charged tile rewards`.

## Task 6: Solution Path Metadata

**Files:**
- Modify: `src/game/types.ts`
- Modify: `src/game/solver.ts`
- Modify: `src/game/levelPack.ts`
- Modify: `src/game/levelPack.test.ts`
- Modify: `src/game/generator.test.ts`

- [ ] Add a serializable solution-path shape, using tile ids and move kinds.
- [ ] Export a helper that computes a solution path for any level without mutating it.
- [ ] Attach or expose solution paths for `levelPack` through a debug helper such as `solutionPathForLevel(level)`.
- [ ] Update tests to assert every level exposes a non-empty solution path ending with zero remaining active tiles.
- [ ] Keep runtime gameplay from depending on stored paths.
- [ ] Run `npm test -- src/game/levelPack.test.ts src/game/generator.test.ts src/game/solver.test.ts`.
- [ ] Commit: `feat: expose level solution paths`.

## Task 7: Audio Variants And Music Loop Skeleton

**Files:**
- Modify: `src/game/audio.ts`
- Modify: `src/game/audio.test.ts`
- Modify: `src/ui/app.ts`
- Modify: `README.md`

- [ ] Replace single sound paths with variant arrays for common effects like tile clear clinks.
- [ ] Add ids for all suggested spec paths that are currently missing: charged appear, heart power-up, streak fill, streak complete, UI tap, and music loops.
- [ ] Keep missing files silent and non-blocking.
- [ ] Add a simple loop API for menu/game/Chain Attack music that can be called later without requiring assets.
- [ ] Update README audio list.
- [ ] Add tests for variant fallback and missing-file silence.
- [ ] Run `npm test -- src/game/audio.test.ts`.
- [ ] Commit: `feat: expand audio registry`.

## Task 8: Level Complete And Out-Of-Hearts Feedback

**Files:**
- Modify: `src/ui/app.ts`
- Modify: `src/ui/render.ts`
- Modify: `src/styles.css`
- Modify: `src/ui/render.test.ts`
- Modify: `tests/browser/pointer.spec.ts`

- [ ] Detect when all tiles are removed and show a compact `LEVEL CLEAR` banner.
- [ ] Detect zero hearts on normal levels and show a compact `TRY AGAIN`/loss banner.
- [ ] Keep reset and level select available from these states.
- [ ] Play `levelWin` and `levelLose` where available, once per state transition.
- [ ] Add render tests for both banners.
- [ ] Add browser tests for clearing a tiny mocked level or simulated state if needed.
- [ ] Run `npm test -- src/ui/render.test.ts`.
- [ ] Run `npm run test:browser`.
- [ ] Commit: `feat: add level end feedback`.

## Acceptance Criteria

- Lucky, bad collision, and shove-heartbreak camera moments visibly happen and restore the player's camera.
- Heartbreak includes a heart-break visual and screen shake.
- Chain Attack has the promised callout text, zoom-out, refreshed chains, forgiving near-chain targeting, and miss penalty.
- Charged tile rewards produce visible feedback and specific reward audio.
- Levels expose a solution path for debugging/testing.
- Audio supports variants and music loop placeholders while still tolerating missing MP3 files.
- Level clear and out-of-hearts states are visible and resettable.
- Current playtest decisions remain intact: uniform arrow color, hidden grid, no routine clear/shove text, no easy-level power-ups.
- `npm test`, `npm run test:browser`, and `npm run build` pass.
