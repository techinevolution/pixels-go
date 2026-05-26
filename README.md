# Arrow Tiles

Arrow Tiles is a retro 8-bit browser puzzle game for clearing shaped boards of directional tiles.

## Local Development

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

The top-level `index.html` is the game source entry, so it should be opened through the local server. For a double-clickable browser export, run `npm run build` and open `dist/index.html`.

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

## Audio Assets

Audio files are optional during development. MP3 assets can be placed under `public/audio/` using the names listed in `docs/superpowers/specs/2026-05-25-arrow-tiles-game-design.md`.
