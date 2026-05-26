# Arrow Tiles

Arrow Tiles is a retro 8-bit browser puzzle game for clearing shaped boards of directional tiles.

## Run The Game

Build the browser game:

```sh
npm run build
```

Open:

```text
dist/index.html
```

This is the same shape itch.io needs: an `index.html` file plus its bundled assets.
The build inlines the game code into `dist/index.html`, so double-clicking that file works without running a local server.

## Live Editing

Install dependencies:

```sh
npm install
```

Start the local development server:

```sh
npm run dev
```

Open the game at:

```text
http://127.0.0.1:5173/
```

The live-editing server is only for faster development while changing code. The game itself does not require a custom server.

## Tests

Run the automated test suite:

```sh
npm test
```

Build the static browser export:

```sh
npm run build
```

## Itch.io Export

Build the game with:

```sh
npm run build
```

Upload the contents of `dist/` to itch.io as an HTML browser game.

On itch.io, the game still starts from `index.html`; it is just the built, self-contained `dist/index.html` instead of the source file in the project root.

## Audio Assets

Audio files are optional during development. MP3 assets can be placed under `public/audio/` using the names listed in `docs/superpowers/specs/2026-05-25-arrow-tiles-game-design.md`.
