# 10x10 Map Pack and UI Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a 10-map 10x10 playable test pack with cleaner board presentation, reset/settings and level selection controls, softer pastel arrow colors, and a foundation for later light/dark photo-mosaic tile art.

**Architecture:** Keep this milestone focused on playable structure and testing UX, not final production art. Add a small level-pack layer above the existing engine, extend app state to track current level and reset actions, and update rendering/CSS so the board can hide dots and shift toward the attached reference without committing to final generated assets yet.

**Tech Stack:** TypeScript, Vite, Vitest, Playwright, existing static itch export.

---

## Scope

This goal is about the next playable testing milestone. It should make the game easier to test across multiple boards and less visually noisy while preserving the current rules work.

In scope:
- 10 playable maps.
- Every map is a 10x10 board.
- Every map is solver-verified.
- Level selection.
- Current level reset.
- Hidden dots or no visible grid where there are no tiles.
- Softer pastel arrow colors.
- Dark and light mode structure.
- Tile color fields that can later represent a photo/donut palette.

Out of scope for this milestone:
- The final beautiful generated donut/photo artwork.
- Huge 50-across production boards.
- Store/economy UI matching the screenshot exactly.
- Final mobile monetization-style side power-up layout.

The screenshot is the long-term visual target: many small tiles, no visible unused dot grid, tile colors forming a picture, bright casual-game controls, and a board that feels like a dense mosaic. For now, the code should prepare for that direction without pretending the prototype is finished art.

## Proposed Approach

Use a conservative three-layer plan:

1. **Level Pack First**
   Add a `levelPack` module with 10 named 10x10 maps. Some can be generator-produced, but they should be stored as deterministic `LevelDefinition` values so testing and level selection are stable. Each map should have enough tiles to exercise streaks and charged power-ups.

2. **Presentation Cleanup**
   Hide the dot grid by default. If dots are useful for debug later, keep that as an internal render option rather than visible gameplay. Reduce arrow saturation and move tile color toward the represented tile/art color, not the arrow direction.

3. **Usability Controls**
   Add a gear/settings button, reset control, and level selector. The first pass can be clean and functional, not final glossy screenshot-style UI. It should support dark/light mode through CSS variables so visual polish can happen later.

## Data Model Plan

Modify `src/game/types.ts`:
- Add optional `paletteColor?: string` to tiles so a tile can carry its mosaic/photo color.
- Add optional level metadata:
  - `difficultyLabel?: string`
  - `theme?: string`
  - `backgroundMode?: 'light' | 'dark'`

Create `src/game/levelPack.ts`:
- Export `levelPack: LevelDefinition[]`.
- Export `getLevelByIndex(index: number): LevelDefinition`.
- Include exactly 10 levels.
- Each level uses `rows: 10` and `columns: 10`.
- Each level has a stable id such as `level-01`, `level-02`, etc.
- Each level title is human-readable.

Testing:
- `src/game/levelPack.test.ts` verifies there are 10 levels.
- It verifies all maps are 10x10.
- It verifies every level solves with `solveLevel`.
- It verifies at least several levels can generate a charged tile through normal clearing.

## Level Design Plan

The first 10 maps should not all be big squares. Use shaped clusters inside the 10x10 board:

- Level 1: small tutorial-ish cluster, 12-18 tiles, several obvious exits.
- Level 2: two islands with a bridge, 18-24 tiles.
- Level 3: cross or plus shape, 22-28 tiles.
- Level 4: ring with gaps, 26-32 tiles.
- Level 5: diagonal ribbon, 28-36 tiles.
- Level 6: donut preview shape, 34-42 tiles.
- Level 7: denser blob, 38-48 tiles.
- Level 8: multiple shove lines, 42-54 tiles.
- Level 9: mixed lucky/shove traps, 48-60 tiles.
- Level 10: dense 10x10 stress board, 60+ tiles if solvability remains stable.

Each map should include:
- At least one safe clear.
- At least one shove clear.
- At least one possible mistake that breaks a heart.
- At least one board where streaks can create a charged tile.
- No map that requires a hidden power-up to solve.

## UI State Plan

Modify `src/ui/app.ts`:
- Track `currentLevelIndex`.
- Store `state = createGameState(levelPack[currentLevelIndex])`.
- Add `resetLevel()`.
- Add `selectLevel(index)`.
- Keep camera state sensible on reset/level change.

Modify `src/ui/render.ts`:
- Add callbacks:
  - `onResetPress()`
  - `onSettingsPress()`
  - `onLevelSelect(index: number)`
  - `onThemeToggle()`
- Render a compact gear button.
- Render a reset button inside a small settings/menu panel or top controls.
- Render level selector as a simple modal/panel with 10 level buttons.
- Keep the first pass keyboard/mouse/touch friendly.

Testing:
- Rendering test confirms reset and gear controls exist.
- App test confirms reset restores hearts, streak, tiles, and power-up inventory for the current level.
- App test confirms selecting level 2 changes the board.
- Browser test confirms reset works after a tile clear.

## Board Presentation Plan

Modify `src/ui/render.ts`:
- Stop rendering all board dots during normal play.
- Optionally keep `renderDots` available behind an internal `showDots` render option for future debug use.
- Ensure board dimensions still come from `rows`, `columns`, tile size, and gap.

Modify `src/styles.css`:
- Hide unused grid visuals entirely in gameplay.
- Reduce arrow vibrancy.
- Add CSS custom properties for:
  - app background
  - panel background
  - text color
  - tile border
  - tile highlight
  - tile shadow
  - arrow colors
- Keep current 8-bit readable shape, but soften the palette.

Suggested pastel arrow palette:
- Up: `#f4c95d`
- Right: `#ee7f88`
- Down: `#8acb88`
- Left: `#87a8e8`

Tile colors should begin moving away from one shared tan tile:
- If a tile has `paletteColor`, use it as `--tile-fill`.
- If no palette color exists, use a gentle fallback such as `#f4dfb8`.
- Arrow color stays distinct but less saturated than now.

Testing:
- Render test confirms no `.dot` elements render in normal play.
- Render test confirms tile style includes `--tile-fill` when `paletteColor` exists.
- Browser smoke test confirms the board still has visible tiles.

## Dark and Light Mode Plan

First pass should be simple:
- Use `data-theme="dark"` or `data-theme="light"` on the game shell.
- Add a theme toggle in settings.
- Default can stay dark for now.
- Do not overdesign final visuals yet.

Testing:
- Render test confirms theme class or data attribute changes.
- Browser test can click the theme toggle and verify the shell attribute changes.

## Reset and Level Selection UX

Controls should be practical:
- Top-right gear button.
- Gear opens a compact menu.
- Menu includes:
  - Reset level
  - Select level
  - Theme toggle
- Level select opens 10 level buttons.
- Current level is visibly selected.
- Reset should not change selected level.
- Selecting a level should close the level selector and reset camera/state.

Later polish can make these look like the screenshot’s big glossy buttons. This pass should make the workflows exist and be testable.

## Implementation Tasks

### Task 1: Level Pack Data and Tests

**Files:**
- Create: `src/game/levelPack.ts`
- Create: `src/game/levelPack.test.ts`
- Modify: `src/game/types.ts`

- [ ] Add optional tile palette metadata to `Tile`.
- [ ] Add `levelPack` with 10 stable 10x10 levels.
- [ ] Add tests for count, board size, stable ids, and solvability.
- [ ] Run `npm test -- src/game/levelPack.test.ts`.
- [ ] Commit: `feat: add 10x10 level pack`.

### Task 2: App Level State, Reset, and Selection

**Files:**
- Modify: `src/ui/app.ts`
- Modify: `src/ui/render.ts`
- Modify: `src/ui/render.test.ts`
- Modify: `tests/browser/pointer.spec.ts`

- [ ] Replace `firstPlayableLevel` startup with `levelPack[0]`.
- [ ] Add current level index state.
- [ ] Add reset and level-select callbacks.
- [ ] Render basic level controls.
- [ ] Add tests for reset and level select.
- [ ] Run `npm test` and `npm run test:browser`.
- [ ] Commit: `feat: add level reset and selection`.

### Task 3: Hide Grid Dots and Clean Board Presentation

**Files:**
- Modify: `src/ui/render.ts`
- Modify: `src/ui/render.test.ts`
- Modify: `src/styles.css`

- [ ] Remove visible dot rendering from normal gameplay.
- [ ] Keep board sizing stable without dots.
- [ ] Add render test that no dots appear in normal play.
- [ ] Run `npm test -- src/ui/render.test.ts`.
- [ ] Commit: `style: hide board dots`.

### Task 4: Pastel Arrow and Tile Palette Foundation

**Files:**
- Modify: `src/game/direction.ts`
- Modify: `src/ui/render.ts`
- Modify: `src/styles.css`
- Modify: `src/ui/render.test.ts`

- [ ] Change direction colors to softer pastel values.
- [ ] Add tile fill CSS variable from `paletteColor`.
- [ ] Add fallback tile fill.
- [ ] Add tests for pastel arrow variables and tile fill.
- [ ] Run `npm test -- src/ui/render.test.ts`.
- [ ] Commit: `style: soften tile and arrow palette`.

### Task 5: Settings Menu and Theme Toggle

**Files:**
- Modify: `src/ui/app.ts`
- Modify: `src/ui/render.ts`
- Modify: `src/styles.css`
- Modify: `src/ui/render.test.ts`
- Modify: `tests/browser/pointer.spec.ts`

- [ ] Add gear/settings UI.
- [ ] Add reset, level select, and theme toggle inside settings.
- [ ] Add `data-theme` wiring.
- [ ] Add light/dark CSS variables.
- [ ] Add render and browser tests for theme toggle.
- [ ] Run `npm test` and `npm run test:browser`.
- [ ] Commit: `feat: add settings and theme controls`.

### Task 6: Itch Export Verification

**Files:**
- No source changes unless build verification exposes a bug.

- [ ] Run `npm run build`.
- [ ] Open `itch-upload/index.html` directly with Playwright.
- [ ] Verify level selector, reset, hidden dots, and a tile clear.
- [ ] Commit any necessary fixes.

## Acceptance Criteria

- `levelPack` contains exactly 10 maps.
- Every map is 10x10.
- Every map is solver-verified.
- The visible board has no unused dot grid.
- Arrows use softer pastel colors.
- Tiles can carry a palette color.
- Player can reset the current level.
- Player can choose among the 10 levels.
- Player can switch dark/light mode.
- Itch export still opens directly.
- `npm test`, `npm run test:browser`, and `npm run build` pass.

## Future Visual Pass

After this milestone, the next visual goal should be a dedicated art pass:
- Generate or import a donut/photo-style palette map.
- Make tiles inherit colors from the image.
- Scale up toward 50-across boards.
- Rework HUD and power-up controls toward the screenshot’s glossy casual-game feel.
- Decide whether large boards need smaller tile size, adaptive zoom, or progressive rendering.
