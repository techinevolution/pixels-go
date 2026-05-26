# Arrow Tiles Game Design

## Goal

Build a clean browser puzzle game for itch.io where players clear shaped boards of arrow tiles. The game should be playable on desktop and mobile web, avoid ad-driven pacing, and make large boards satisfying to clear through strong collision rewards, multi-tile shoves, streaks, and power-ups.

The game is abstract and tile-based. It should not use the dragon theme from the earlier reference project. That project can only be used as a local reference for dot-lattice board rendering ideas.

## Platform

- Static browser game suitable for itch.io upload.
- Vite-style TypeScript app for straightforward local development and static export.
- Desktop and mobile web support from the first version.
- No server dependency.
- No required network dependency during play.

## Core Board

The board is a dot-lattice play surface with square arrow tiles placed on grid cells. Levels use shaped tile clusters rather than plain filled rectangles.

The board supports:

- Tap/click a tile to launch it.
- Fast follow-up taps while prior successful clear animations are still playing.
- Drag to pan the board.
- Scroll wheel zoom on desktop.
- Pinch zoom on mobile.
- Automatic camera moments for collision and reward animations.
- Return to the player's previous pan and zoom after cinematic camera moments.

The HUD remains anchored outside the board transform so hearts, streak, hint charges, and power-up status stay readable.

## Direction Visual Language

Each arrow direction has a consistent color theme:

- Up: yellow
- Right: red
- Down: green
- Left: blue

The exact shades can be tuned for contrast within an 8-bit palette, but the direction-color mapping should stay stable because it helps players read boards quickly.

## Tile Rules

When the player taps a tile, it travels in its arrow direction along its row or column.

If the path to the board edge is clear, the tile exits the map, disappears, increments the streak, and fills the streak meter toward the next charged tile.

If the tile hits another tile, the engine checks good-collision rules before treating the move as a mistake.

Successful clears should not force the player to wait for every animation to finish before making the next move. Once a normal clear, Lucky clear, or shove clear is accepted, the affected tiles are immediately reserved as exiting and stop blocking future move checks, even while their visual exit animation continues. The player can tap another available tile during that animation.

Bad collision and shove-heartbreak animations are short interruption moments. During the impact and heart-break sequence, the involved tiles are locked until they reset, then the player can continue.

## Good-Collision Rules

Good collisions are core to the game because they reduce tedious large-board cleanup and give the game its distinctive feel.

### Lucky Clear

A Lucky clear is a fakeout collision reward.

It can happen when:

- The tapped tile is a single tile.
- It hits exactly one other single tile.
- The hit tile can escape in its own arrow direction.
- The tapped tile can also complete the reward clear.

The animation should begin like a bad collision. Before the heart-break moment, the feedback flips into a `LUCKY!` pop-up. The camera then zooms out far enough for the player to see both tiles escape. After both tiles clear, the camera returns to the player's previous pan and zoom.

### Shove Clear

A shove clear is available from the start. It is not only a power-up.

When a tapped tile collides with a valid connected line or group of tiles, the group can be shoved and cleared together if the resulting movement is valid. This should support the satisfying case where the player taps the back of a line and multiple tiles move off the board together.

The first implementation should define shove groups conservatively so the rule is understandable and testable:

- Tiles must be connected along the collision direction or through clearly adjacent shove relationships.
- The whole group must be able to move and exit without leaving an unresolved collision.
- The solver and generator must understand shove clears as valid solution moves.

If a collision cannot become a Lucky clear or shove clear, it is a bad collision.

Shove clears use a quick camera zoom-out so the player can see the shoved group escaping. The camera does not need to wait for the entire line to fully leave the screen before returning; it can return to the player's previous pan and zoom once the clear is visually established.

### Shove Heartbreak Collision

If a shove attempt fails, the failure should feel like a pile-up rather than a single tile bump. The tapped tile and the shove-affected tiles quickly compress into the blocking tile like a small car pile-up, then the heart-break animation plays.

After the impact:

- One heart is lost.
- The streak resets.
- All involved tiles return to their original grid cells.
- The board state remains intact except for the lost heart and reset streak.
- The camera returns to the player's previous pan and zoom after the reset.

## Bad Collision Rules

A bad collision is dramatic but does not scramble the puzzle.

On a bad collision:

- The tapped tile animates toward the impact.
- The camera zooms toward the collision point.
- A heavy `CLACK` sound plays if available.
- The screen shakes.
- A heart-break animation plays.
- One heart is lost.
- The streak resets.
- The tapped tile returns or snaps back to its original grid cell.
- The board returns to the player's previous pan and zoom.
- Existing charged tiles remain charged.

There is no undo button. Hearts and mistakes are the recovery model.

## Hearts

Normal levels use a limited heart count. Tutorial levels may use infinite hearts.

A heart is lost only on a bad collision. Lucky clears and shove clears do not cost hearts.

Heart power-ups can restore one heart up to the current cap. If the player earns a Heart power-up while hearts are already full, the reward converts into one Hint charge instead. It should not randomly convert into Chain Attack because Chain Attack is intentionally stronger.

## Streaks And Charged Tiles

Successful clears increase a streak counter. A streak bar in the HUD fills toward the next charged tile.

At streak thresholds, a random eligible tile becomes charged. A charged tile should look visibly special with a bright glow, gold/yellow frame, subtle pulse, and sparkle accents.

Charged tile rules:

- A charged tile stays charged through mistakes.
- A charged tile only pays out after it successfully exits the board.
- A charged tile can award a power-up such as Heart, Chain Attack, or Hint.
- A charged tile should not activate merely because the player taps it.

## Power-Ups

Power-ups are earned by clearing charged tiles.

### Heart

Restores one heart up to the current heart cap. If hearts are already full when the reward is gained, add one Hint charge instead.

### Chain Attack

Starts a timed mode. The first implementation uses a 15-second timer.

During Chain Attack:

- Display a clear announcement such as `CHAIN ATTACK` and `CLICK THOSE CHAINS!`.
- Quickly zoom the map out enough to show the active chain opportunities.
- Mark groups of 2+ tiles that can currently escape.
- As marked chains are cleared, newly available chains can be revealed during the same timer.
- Let the player clear marked chains as fast as they can tap them; a chain clear should reserve/remove its tiles immediately and should not force the player to watch the whole chain exit before the next chain can be tapped.
- Use forgiving click accuracy for marked chains, especially on mobile. Taps near a marked chain should resolve to the intended chain tile when the intent is clear.
- The marked groups are cleanup opportunities, distinct from Lucky clears.

The phrase "can currently escape" is important. Chain Attack should not mark speculative chains that require future setup.

If the player taps wildly or clearly misses the marked opportunities, Chain Attack is interrupted by a bad collision sequence: zoom toward the mistake, play the heart-break feedback, lose one heart, reset the streak, and end the Chain Attack window. This keeps the power-up forgiving without making it impossible to fail.

### Hint

Hints are represented by an exclamation-point button or similar HUD control. The player starts with 1 hint charge and can earn more through power-ups.

When used, a hint shows a light-blue ghostly arrow overlay pointing at the recommended tile. It can also trace involved tiles when the recommended move is a chain, Lucky clear, or shove clear.

Hint priority:

1. Best available chain or shove clear.
2. Lucky clear.
3. Single safe clear only if no stronger move exists.

### Excluded Rescue Tools

Shuffle and rescue-style bailout buttons are excluded from the first design. The puzzle should be genuinely solvable through the generator and solver rather than relying on a fix-up tool.

## Level Generation

Generated levels are required because every board must be solvable.

The generator should combine:

- Shape templates for interesting silhouettes.
- Reverse-built placement logic to create known solution paths.
- Solver verification before a level is accepted.

Difficulty progression:

- Easy levels use smaller boards and fewer tiles.
- Harder levels increase board size, tile count, and density.
- Higher difficulty can include more Lucky opportunities, shove clears, and power-up opportunities.
- Big square boards should be avoided because they are visually boring.

The generator should store or expose at least one solution path for testing and debugging.

## Shape Templates

Templates define board silhouettes, not fixed puzzles. The generator fills them with arrow tiles and validates solvability.

Template examples:

- Compact blob
- Heart
- Diamond
- Spiral
- Ring with openings
- Icon-like shapes
- Irregular clusters

The template layer should also support later image-reveal modes where tiles cover a background image and clearing the board reveals it.

## Visual Style

The visual direction is an original 8-bit retro arcade puzzle style inspired by classic NES-era platformers. It should evoke the chunky, colorful feel of well-known 1980s console platformers without copying existing characters, tiles, icons, sprites, level art, or exact palettes.

The game should keep the reference puzzle's readability while replacing the soft mobile look with pixel-art treatment:

- Chunky square tiles with pixelated borders and simple highlight/shadow steps.
- Bold pixel-art arrows.
- Dot lattice rendered as crisp pixel nodes.
- Limited high-contrast color palette.
- Snappy tile movement with stepped or pixel-eased motion.
- Pixel sparkle bursts for charged tiles and power-ups.
- HUD elements that feel like retro game UI: blocky hearts, counters, meter ticks, and power-up badges.

The dot lattice can shift with level theme or background color as long as it remains subtle and readable. Themes should feel like original retro game worlds rather than direct recreations of specific existing game levels.

Image generation can be used for original pixel-art assets such as:

- Tile texture variants.
- Pixel sparkles.
- Power-up icons.
- Background or reveal images.
- UI badges.
- Heart-break and Lucky pop-up art.

Image-generation prompts must avoid specific copyrighted game, franchise, studio, character, or console-brand names. Prompts should describe original visual traits instead, such as "chunky 8-bit pixel-art puzzle tiles," "bright 1980s arcade palette," or "retro platformer-inspired UI badge." This avoids rejected prompts and keeps the art direction original.

## Feedback And Animation

Normal clear:

- Light slide.
- Tile clink.
- Streak increment.
- Streak bar fills toward the next charged tile.

Charged clear:

- Sparkle burst.
- Power-up gain or activation feedback.

Chain Attack:

- Timed overlay.
- Quick zoom-out to show active chain opportunities.
- Marked current chains.
- Marks refresh as chains open.
- Forgiving targeting around marked chains.
- Rapid chain clears without waiting for each chain to fully leave the screen.
- Bad misses can interrupt into the zoom/heart-break sequence.

Lucky clear:

- Starts like a collision.
- Flips into `LUCKY!` instead of heart break.
- Camera zooms out enough to show the involved tiles escaping.
- Camera returns to the player's previous pan and zoom.

Shove clear:

- Camera zooms out enough to show the shoved group escaping.
- Camera can return once the group clear is visually established, without waiting for every tile to finish traveling completely off-screen.

Shove heartbreak:

- Shove-affected tiles compress into a quick pile-up against the blocking tile.
- Heart-break animation plays.
- All involved tiles reset to their original grid cells.
- Camera returns to the player's previous pan and zoom.

Bad collision:

- Camera zooms toward impact.
- Heavy `CLACK`.
- Shake.
- Breaking heart.
- Tile returns to original position.
- Camera returns to the player's previous pan and zoom.

## Audio

The game should support MP3 audio from the start. It should also tolerate missing files without crashing, logging noisy errors, or blocking gameplay.

The audio manager should:

- Try to load configured MP3 files.
- Treat missing assets as silent no-ops.
- Allow testing the full game with no audio files present.
- Support multiple variants for common effects when assets are available.

Suggested asset names:

```text
music/menu-loop.mp3
music/game-loop.mp3
music/chain-attack-loop.mp3

sfx/tile-clear-clink-01.mp3
sfx/tile-clear-clink-02.mp3
sfx/tile-clear-clink-03.mp3
sfx/tile-slide.mp3
sfx/bad-collision-clack.mp3
sfx/heart-break.mp3
sfx/lucky-reveal.mp3
sfx/shove-clear.mp3
sfx/charged-tile-appear.mp3
sfx/powerup-collect.mp3
sfx/powerup-heart.mp3
sfx/powerup-chain-attack.mp3
sfx/powerup-hint.mp3
sfx/streak-fill.mp3
sfx/streak-complete.mp3
sfx/ui-tap.mp3
sfx/level-win.mp3
sfx/level-lose.mp3
```

Music is planned for the game. The first implementation should make room for menu, gameplay, and Chain Attack loops, but gameplay should be testable before music exists.

The audio direction should support retro chiptune-style music and crisp arcade sound effects. MP3 remains the supported asset format from the start.

## Architecture

The code should be split into focused pieces:

- Puzzle engine: tile state, movement, collisions, hearts, streaks, power-ups.
- Animation state model: reserves exiting tiles immediately so fast follow-up taps can be evaluated while clear animations continue.
- Solver: determines whether a board is solvable and ranks available moves.
- Generator: creates shaped solvable boards using templates and solver checks.
- Renderer: draws board, tiles, dot lattice, overlays, and effects.
- Camera/input layer: handles pan, zoom, tap, click, drag, wheel, and pinch.
- Audio manager: plays MP3 assets when present and silently no-ops when missing.
- UI layer: HUD, hearts, streak meter, hint control, power-up state, level state.

The puzzle engine must be testable without rendering or audio.

## First Playable Scope

The first playable version should include:

- Static browser app setup for itch.io.
- Responsive board with pan and zoom.
- Dot-lattice board.
- Square arrow tiles with direction colors.
- Normal clear.
- Bad collision with heart loss and reset position.
- Lucky clear.
- Multi-tile shove clear.
- Streak meter.
- Charged tiles.
- Heart, Chain Attack, and Hint power-ups.
- Generated solvable levels using shape templates.
- MP3-capable audio manager that safely handles missing assets.

## Testing And Verification

Core rule tests:

- Clear path removes tile.
- Bad collision costs one heart and keeps board layout intact.
- Lucky clear removes both tiles and does not cost a heart.
- Shove clear removes all valid shoved tiles.
- Failed shove collision costs one heart, resets all involved tiles, and keeps board layout intact.
- Exiting tiles stop blocking future moves as soon as a successful clear is accepted.
- A second tile can be clicked before the first tile's clear animation finishes.
- Streak increments on successful clears.
- Streak resets on bad collision.
- Charged tiles persist through bad collisions.
- Charged tiles pay out only when they exit.
- Heart rewards restore one heart when hearts are not full.
- Heart rewards convert to one Hint charge when hearts are full.
- Hint prioritizes chain/shove, then Lucky, then single clear.
- Chain Attack only marks groups that can currently escape.
- Chain Attack zooms out enough to show marked opportunities.
- Chain Attack allows rapid chain taps without waiting for chain exit animations to finish.
- Chain Attack uses forgiving targeting for near-chain taps.
- Bad Chain Attack misses interrupt into heart loss and end the power-up.
- Missing MP3 files do not crash or block gameplay.
- Image-generation prompts avoid specific game, franchise, studio, character, and console-brand names.

Generator tests:

- Every generated board has a solver-confirmed solution.
- Generated boards avoid plain filled-square layouts.
- Difficulty settings increase board size and tile count.

Browser checks:

- Desktop click, drag-pan, and wheel zoom work.
- Mobile tap, drag-pan, and pinch zoom work.
- HUD remains readable while board is transformed.
- Camera returns to the player's previous pan and zoom after Lucky, shove clear, shove-heartbreak, and bad-collision animations.
