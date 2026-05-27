# Rapid Click Reliability Plan

## Goal

Make every valid rapid tile tap process on the first click, even while other tiles are exiting, shove lines are moving, camera moments are restoring, event feedback is alive, or the player has recently panned/zoomed.

This plan only targets the "I click a tile and it depresses/goes nowhere" bug. Other animation polish and gameplay bugs stay out of scope.

## What The Code Shows

1. `src/game/engine.ts` is not the main blocker.
   - `resolveTileTap` immediately accepts active tiles and returns a move result.
   - It ignores only missing or inactive tile ids.
   - That means a swallowed click is most likely happening before or around `callbacks.onTilePress`, not in the core move rules.

2. `src/ui/render.ts` rebuilds the entire board after every move.
   - `renderGame` assigns `root.innerHTML = ...` on every draw.
   - `src/ui/app.ts` calls `draw()` after each tile press, each tile cleanup timer, each event cleanup timer, menu changes, power-up actions, and level changes.
   - Replacing the whole DOM during rapid play can invalidate the exact button between pointer down/up/click, especially when cleanup timers fire during the next human click.

3. Tile clicks resolve tile identity through a live array index.
   - `renderTile` emits `data-tile-index`.
   - `pressTileButton` reads `state.tiles[tileIndex]?.id` at click time.
   - This is fragile under full redraws and stale events. The rendered button should carry a stable, closure-held tile id for that render pass instead of asking the current state array what index means now.
   - There is already a security test proving raw tile ids should not be interpolated into HTML attributes, so the stable id should be stored in a closure/WeakMap, not written as raw `data-tile-id`.

4. The pan/zoom input layer can eat the next click globally.
   - `src/ui/input.ts` has a capture-phase click listener that stops the next click whenever `suppressNextClick` is true.
   - Dragging or pinching sets one global boolean. The next click is suppressed no matter which element gets it.
   - This can explain "tile depresses, then nothing", especially after any map movement, zoom, trackpad wobble, or touch gesture.

5. Normal clears and shove clears still schedule invisible event cleanup redraws.
   - `scheduleAnimationCleanup` always calls `scheduleEventCleanup`.
   - `renderEvent` no longer shows `CLEAR!` or shove messages, but the cleanup timer still fires later and redraws the whole board.
   - These redraws happen during active play and can interrupt rapid clicks without giving the player any visible reason.

6. Camera moments can move hit targets during the next click.
   - Shove, Lucky, and heartbreak paths can temporarily change board transform and then restore it with `renderCamera`.
   - The transforms are not inherently wrong, but rapid clicks during the hold/restore window need to resolve against the tile the player actually clicked, not against an element that was rebuilt or shifted out from under them.

7. Current tests do not reproduce human-speed burst clicking.
   - `tests/browser/pointer.spec.ts` mostly uses `clickMove`, which recomputes a valid move and waits for Playwright's locator action each time.
   - That proves selected moves can work, but it does not prove that a burst of physical pointer clicks across redraws/camera cleanup always processes.

## Implementation Plan

- [x] Add a failing rapid-click browser test.
  - Add a Playwright test that selects several visible valid clear/shove candidates, clicks their screen coordinates quickly with minimal waiting, and asserts each valid tap produces another exiting tile/group or streak increase.
  - Add a variant that performs a tiny pan/zoom first, then immediately clicks a tile to prove the pan suppressor does not eat the next independent tile click.
  - Avoid using the current `clickMove` helper as the main proof for this test, because it is too polite and can hide the bug.

- [x] Make rendered tile identity stable for the current render pass.
  - In `src/ui/render.ts`, build a `WeakMap<HTMLButtonElement, string>` while attaching tile listeners.
  - Store the tile id in that map from the same `state.tiles[index]` used to render the button.
  - Change `pressTileButton` and `tileButtonFromPoint` routing to use the stable mapped id.
  - Keep the existing "does not interpolate raw tile ids into board HTML attributes" test passing.

- [x] Reduce unnecessary redraws during normal rapid play.
  - Change `scheduleEventCleanup` so no timer is scheduled for move results that have no visible timed feedback.
  - Normal `clear` and `shove-clear` without reward badges should not create a later event cleanup redraw.
  - Keep event timers for Lucky, heartbreak, Chain Attack misses, and reward badges.

- [x] Scope click suppression to the gesture that caused it.
  - Replace the global `suppressNextClick` boolean in `src/ui/input.ts` with short-lived gesture metadata.
  - Suppress only the synthetic click generated by the drag/pinch release itself.
  - Allow a later independent tile click immediately after panning/zooming, even if it happens fast.
  - Preserve the intended behavior that a real drag-pan does not also click a tile at the release point.

- [x] Protect rapid taps during camera moments.
  - Keep camera transforms visual-only where possible.
  - If a click hits the board/stage while a camera moment is active, resolve the target from `document.elementsFromPoint` and the stable button map before treating it as a miss.
  - Do not add any global "animation lock"; the player must be able to keep clicking.

- [x] Verify the fix with focused and full checks.
  - Run the new failing tests first and confirm they fail before the fix.
  - Run `npm test`.
  - Run `npm run build`.
  - Run `npm run test:browser`.
  - Open the built `itch-upload/index.html` and manually burst-click a board to confirm it feels immediate.

## Acceptance Criteria

- A valid active tile tap should never be ignored because another tile is exiting.
- A valid active tile tap should never be ignored because an invisible event cleanup timer fired.
- A valid active tile tap should never be ignored because the DOM was rebuilt and a tile index went stale.
- A valid active tile tap should never be eaten by a previous pan/zoom gesture.
- There should be no new input lock after clears, shoves, Lucky clears, or heartbreaks.
