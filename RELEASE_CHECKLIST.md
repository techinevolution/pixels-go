# Pixels Go! Release Checklist

Use this before uploading a playtest build to itch.io.

## Build

- [ ] Run `npm test`.
- [ ] Run `npx tsc --noEmit`.
- [ ] Run `npm run build`.
- [ ] Confirm `itch-upload/index.html` exists.
- [ ] Confirm `release/pixels-go-playtest.zip` exists, or create it from the contents of `itch-upload/`.

## Desktop Smoke Test

Open `itch-upload/index.html` directly in a browser.

- [ ] Title screen appears.
- [ ] Press Start works.
- [ ] Play starts the next unfinished level.
- [ ] Level Select opens and can pick a level.
- [ ] Settings opens and closes.
- [ ] SFX and Music volume buttons work.
- [ ] Light/Dark mode toggle works.
- [ ] Score guide opens from score/settings.
- [ ] Retry works after level clear or failure.
- [ ] Next works after level clear.
- [ ] Title Menu returns to the title screen.

## Gameplay Sweep

- [ ] Play levels 1-10 once.
- [ ] Dragging the board does not launch a tile on release.
- [ ] Pinch/scroll zoom works.
- [ ] Tile clears visibly move off the map.
- [ ] Shove clears keep tile spacing and do not pass through each other.
- [ ] Collision/heart-break feedback is readable.
- [ ] Level clear appears once.
- [ ] Try Again appears only after the final collision feedback.
- [ ] Starting camera frames the current tile map.
- [ ] Level photos line up well enough for a playtest.

## Mobile Sanity

Open the uploaded build or local file on a phone/tablet if possible.

- [ ] Tap tiles reliably.
- [ ] Dragging the board does not launch tiles.
- [ ] Pinch zoom works.
- [ ] HUD buttons are reachable.
- [ ] Settings/level select are readable.
- [ ] Level clear buttons are tappable.

## Itch Upload

- [ ] Upload `release/pixels-go-playtest.zip`.
- [ ] Set kind to HTML.
- [ ] Enable "This file will be played in the browser."
- [ ] Use viewport size around 960 x 540 or 1280 x 720.
- [ ] Allow fullscreen.
- [ ] Paste page copy from `ITCH_PAGE_DRAFT.md`.
- [ ] Mark the build as playtest/work-in-progress.
- [ ] Include AI-assisted art disclosure if you want that visible on the page.

## Known Playtest Notes

- This is a first public playtest, not a final art/content pass.
- The first set is Beach themed and currently has 10 levels.
- Audio is included, but browsers may wait for the first user interaction before playing it.
