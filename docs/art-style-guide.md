# Pixels Go Art Style Guide

## Beach Set Reveal Assets

The current reveal asset style is **retro voxel meets painterly casual puzzle art**. These are not flat pixel icons and not realistic photos. They should feel like chunky little game objects built from small glossy blocks, with soft hand-painted color and a readable silhouette.

Use this guide whenever making more level reveal objects so the beach set keeps the same aesthetic.

## Core Look

- Blocky voxel-inspired construction, with visible square tile/cube structure.
- Painterly color treatment, glossy but hand-painted rather than plastic-smooth.
- Soft pixel-art-adjacent lighting, not harsh photoreal studio lighting.
- Crisp readable dark outline around the full object.
- Isolated centered object on transparent background.
- No scene, no floor, no shadow, no text, no logo.
- The object should read clearly at small game-board size.
- Favor bold beach colors: turquoise, lime green, cream, yellow, orange, coral, sky blue, sand tan.

## Standard Prompt Template

Use this as the base prompt and swap in the object-specific line.

```text
Use case: stylized-concept
Asset type: transparent cutout asset for a casual browser puzzle game level reveal
Primary request: A charming retro <OBJECT> beach object for a casual puzzle game, blocky voxel-inspired construction with painterly color treatment, clearly readable as <OBJECT>, <OBJECT-SPECIFIC COLOR/SHAPE NOTES>. Glossy but hand-painted surfaces, soft pixel-art-adjacent lighting, crisp readable dark outline, isolated centered asset, no scene, no words, no logo.
Background: perfectly flat solid #ff00ff chroma-key background for removal. The background must be one uniform color with no shadows, gradients, texture, reflections, floor plane, or lighting variation. Keep the subject fully separated from the background with generous padding. Do not use #ff00ff anywhere in the subject. No cast shadow, no contact shadow, no reflection, no watermark, no text.
```

Use `#ff00ff` as the chroma-key background by default, especially when the subject contains green. Avoid green-screen backgrounds for beach assets because many of them need lime/green sections.

## Example Object Lines

Beach ball:

```text
A charming retro beach ball object for a casual puzzle game, blocky voxel-inspired construction with painterly color treatment, glossy but hand-painted red yellow blue green and cream panels, playful summer feel
```

Popsicle:

```text
A charming retro popsicle beach treat object, blocky voxel-inspired construction with painterly color treatment, clearly readable as a popsicle, with visible green lime section, blue/turquoise section, and cream or wooden stick
```

Surfboard:

```text
A charming retro surfboard beach object, blocky voxel-inspired construction with painterly color treatment, clearly readable as a surfboard, long vertical oval board shape with visible green stripe or green lower panel plus blue/turquoise and cream accents
```

## Transparent Cutout Workflow

1. Generate the object on a flat `#ff00ff` chroma-key background.
2. Copy the generated source into `tmp/imagegen/`.
3. Remove the key with:

```bash
/Users/katherinephillips/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/bin/python3 /Users/katherinephillips/.codex/skills/.system/imagegen/scripts/remove_chroma_key.py \
  --input tmp/imagegen/<asset>-raw.png \
  --out public/level-art/<asset>.png \
  --auto-key border \
  --soft-matte \
  --transparent-threshold 12 \
  --opaque-threshold 220 \
  --despill \
  --force
```

4. Visually inspect the final PNG before committing.
5. If black chunks appear inside the object, the key removal probably mistook part of the asset for background. Regenerate with a cleaner flat magenta background and stronger “do not use #ff00ff in the subject” wording.

## Puzzle Mask Alignment

Reveal assets work best when the puzzle silhouette roughly matches the object:

- Round objects should use fuller circular masks.
- Tall objects should use tall 16x16 silhouettes.
- Avoid unnecessary holes unless they are part of the object.
- Small stems/handles are okay, but should be thick enough to hold tile detail.
- The reveal photo should be the clean object, while the in-play tiles crop into that same object.

After replacing or adding beach level art, regenerate the puzzle silhouettes with:

```bash
npm run art:masks
```

That command reads the transparent PNG outline and writes `src/game/levelArtMasks.ts`. The easy beach levels use those masks directly, then the level builder assigns solvable arrow directions with traps and shove opportunities.

For art that does not auto-sample well, use the visual editor:

```text
design-previews/level-mask-editor.html
```

The editor supports 16x16 through 50x50 presets plus custom larger grids. Use it when the image has multiple objects, perspective handles, narrow stems, or any silhouette where the automatic alpha mask looks like a blob. Copy the override block from the editor into `maskOverrides` in `scripts/generate-level-art-masks.mjs`, then rerun `npm run art:masks`.

## Avoid

- Smooth stock-photo objects.
- Fake checkerboard transparency baked into the image.
- Tiny unreadable pixelated objects.
- Scene backgrounds, sand, water, sky, props, or cast shadows.
- Thin details that disappear when chopped into tiles.
- Chroma-key colors that also appear in the subject.
