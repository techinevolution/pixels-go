# Level Mask Editor Implementation Plan

> **For agentic workers:** This is the active `/goal` plan for building the visual mask editor. Keep the tool focused on making tile grids match level art. Do not replace the game art or redesign the level pack as part of this slice.

**Goal:** Build a local visual tool that lets us create and refine tile masks directly against level reveal images, with support for 16x16 easy boards and future larger boards up to at least 50x50.

**Why:** The current `npm run art:masks` alpha sampler is useful for simple single-object images, but it is too inaccurate for multi-object art such as the bucket and shovel. A human-guided editor will let us keep the image we like while making the tile layout actually read like that image.

**Tech Stack:** Plain HTML/CSS/JavaScript in `design-previews/`, existing PNG level art in `public/level-art/`, generated mask output consumed by `scripts/generate-level-art-masks.mjs` and `src/game/levelArtMasks.ts`.

---

## Requirements

The tool must:

- Work from `index.html`/file access without requiring a dev server.
- Support preset grid sizes: `16x16`, `24x24`, `32x32`, `40x40`, and `50x50`.
- Support custom grid dimensions for future levels bigger than 50x50.
- Load existing level art from `public/level-art/`.
- Support uploading or dragging in a custom image for new assets.
- Show the image underneath a tile grid.
- Let us pan and zoom the editor view, especially for 50x50 work.
- Let us adjust image opacity and grid opacity.
- Generate an initial mask from image alpha/brightness.
- Let us paint/toggle tiles by click-drag.
- Let us erase tiles by click-drag.
- Include brush sizes for larger grids.
- Show a live tile count.
- Preview the final mask as filled tiles without the image underneath.
- Export a `string[]` mask using `#` for active tiles and `.` for empty cells.
- Export a ready-to-paste override block for `scripts/generate-level-art-masks.mjs`.
- Store in-progress masks in `localStorage` so browser refreshes do not lose work.

The tool should not:

- Write directly into source files from the browser.
- Require a server or build step to use.
- Change level art automatically.
- Change arrow directions or solver behavior directly.

## Proposed Approach

Build `design-previews/level-mask-editor.html` as a self-contained static tool.

Use a `<canvas>` for the editor because it is better for large grids than thousands of DOM elements. A 50x50 grid is 2,500 cells, and bigger future boards could become unwieldy if each cell is a button/div. Canvas also makes panning, zooming, image opacity, grid overlay, and brush painting simpler.

Use plain JavaScript with no dependencies so the tool remains easy to open locally and safe for itch-style static file constraints.

## UI Layout

The page should have:

- A top toolbar for level image, grid size, custom rows/columns, and auto-mask controls.
- A left or right compact tool panel for mode controls.
- A large canvas work area.
- A bottom export panel with copyable text output.

Controls:

- Image picker:
  - Existing level art dropdown.
  - File upload input.
- Grid picker:
  - Preset buttons: `16`, `24`, `32`, `40`, `50`.
  - Custom rows and columns number inputs.
- Edit tools:
  - Paint.
  - Erase.
  - Toggle.
  - Pan.
- Brush:
  - Size `1`, `2`, `3`, `5`.
- View:
  - Zoom in/out.
  - Reset view.
  - Image opacity slider.
  - Grid opacity slider.
  - Preview mask toggle.
- Mask actions:
  - Auto from alpha.
  - Clear.
  - Fill.
  - Invert.
  - Undo.
  - Redo.
- Export:
  - Copy `string[]`.
  - Copy override block.
  - Download JSON backup.

## Data Model

Keep the editor state simple:

```ts
interface MaskEditorState {
  levelId: string;
  imageUrl: string;
  rows: number;
  columns: number;
  mask: boolean[][];
  imageOpacity: number;
  gridOpacity: number;
  zoom: number;
  panX: number;
  panY: number;
  tool: 'paint' | 'erase' | 'toggle' | 'pan';
  brushSize: number;
}
```

Store saved work in `localStorage` keyed by:

```text
pixelsGoMaskEditor:<levelId>:<rows>x<columns>
```

This keeps 16x16 and 50x50 versions separate.

## Auto-Mask Behavior

The auto-mask should be a starting point, not the final answer.

Inputs:

- Alpha threshold.
- Coverage threshold.
- Optional edge cleanup toggle.

Algorithm:

1. Draw the loaded image into an offscreen canvas.
2. Find the visible bounding box by alpha.
3. Divide that box into the chosen grid size.
4. Compute cell coverage from visible pixels.
5. Activate cells above the threshold.
6. Apply small optional cleanup passes:
   - Fill one-cell holes.
   - Remove isolated one-cell specks.

For 50x50 boards, this should be much more accurate than 16x16 because each tile represents a smaller piece of the image.

## Export Format

The primary export should be:

```ts
[
  '....####....',
  '...######...',
]
```

The override export should be ready to paste into `scripts/generate-level-art-masks.mjs`:

```ts
'level-04': [
  '....####....',
  '...######...',
],
```

The JSON backup should include:

```json
{
  "levelId": "level-04",
  "imageUrl": "../public/level-art/level-04-sand-bucket.png",
  "rows": 16,
  "columns": 16,
  "mask": ["....####...."]
}
```

## Integration Plan

The first implementation should not try to write files automatically. The safe workflow is:

1. Open `design-previews/level-mask-editor.html`.
2. Pick a level image.
3. Choose grid size.
4. Auto-mask.
5. Hand-edit until the tile layout matches the image.
6. Copy the override block.
7. Paste it into `maskOverrides` in `scripts/generate-level-art-masks.mjs`.
8. Run `npm run art:masks`.
9. Run `npm test -- src/game/levelPack.test.ts`.

Later, if we want a smoother workflow, we can add a small Node helper that reads downloaded JSON backups and updates `maskOverrides`, but that is out of scope for the first tool.

## Implementation Tasks

### Task 1: Static Editor Shell

**Files:**
- Create: `design-previews/level-mask-editor.html`

- [ ] Build the toolbar, tool panel, canvas area, and export panel.
- [ ] Add existing level art options for levels 1-10.
- [ ] Add grid preset and custom size controls.
- [ ] Add responsive layout that works on desktop and laptop widths.

### Task 2: Canvas Rendering

**Files:**
- Modify: `design-previews/level-mask-editor.html`

- [ ] Load selected image into the canvas.
- [ ] Draw image with opacity.
- [ ] Draw grid lines with opacity.
- [ ] Draw active mask cells.
- [ ] Draw hover cell and brush footprint.
- [ ] Add pan and zoom controls.
- [ ] Add wheel zoom.

### Task 3: Mask Editing

**Files:**
- Modify: `design-previews/level-mask-editor.html`

- [ ] Add paint/erase/toggle modes.
- [ ] Support click-drag editing.
- [ ] Add brush sizes.
- [ ] Add undo/redo stacks.
- [ ] Add clear/fill/invert actions.
- [ ] Keep live tile count updated.

### Task 4: Auto-Mask

**Files:**
- Modify: `design-previews/level-mask-editor.html`

- [ ] Use offscreen canvas to read image alpha.
- [ ] Find visible image bounds.
- [ ] Generate mask for current grid size.
- [ ] Add threshold controls.
- [ ] Add one-cell hole fill and speck removal.
- [ ] Verify with the bucket-and-shovel level.

### Task 5: Export and Persistence

**Files:**
- Modify: `design-previews/level-mask-editor.html`

- [ ] Export `string[]` mask.
- [ ] Export ready-to-paste override block.
- [ ] Add copy buttons.
- [ ] Save current mask to `localStorage`.
- [ ] Restore saved mask for the selected level/grid size.
- [ ] Add JSON download backup.

### Task 6: Workflow Documentation

**Files:**
- Modify: `docs/art-style-guide.md`

- [ ] Add the mask editor workflow.
- [ ] Explain when to use auto masks vs curated manual masks.
- [ ] Explain how to handle 50x50 future hard levels.

### Task 7: Verification

**Commands:**
- `npm run art:masks`
- `npm test -- src/game/levelPack.test.ts`
- `npm test`
- `npx tsc --noEmit`
- `npm run build`
- `git diff --check`

- [ ] Confirm the editor opens as a static local HTML file.
- [ ] Confirm level 4 can be loaded and edited.
- [ ] Confirm exported override text is valid JavaScript array syntax.
- [ ] Confirm generated masks still match `src/game/levelArtMasks.ts`.

## Acceptance Criteria

- A designer can open one local HTML file and visually edit a mask against the actual level art.
- The tool supports at least 50x50 grids.
- The tool supports custom grid sizes above 50x50.
- The bucket-and-shovel level can be adjusted by eye without hand-counting strings in source code.
- Exported masks can be pasted into the existing `maskOverrides` workflow.
- No server is required.
- No game behavior changes are required until an exported mask is intentionally applied.
