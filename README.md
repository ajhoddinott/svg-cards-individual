# svg-cards-individual

Individual optimized SVGs split from [SVG-cards](https://github.com/htdebeer/SVG-cards).

Each file contains only the card's group and the `<defs>` it transitively needs (~1–3 KB each vs 961 KB for the full sprite sheet).

## Rationale

The monolithic `svg-cards.svg` uses `<use href="#id">` references, which fail to render in certain contexts (e.g. Playwright trace viewer, `<img>` tags). Individual SVG files work everywhere.

## Installation

```sh
npm add github:ajhoddinott/svg-cards-individual
```

Files are pre-built and committed — no build step required.

## Usage

Files are in `svg/`:

```
node_modules/svg-cards-individual/svg/spade_1.svg
node_modules/svg-cards-individual/svg/heart_king.svg
node_modules/svg-cards-individual/svg/back.svg
...
```

### Card IDs

- **Suits:** `spade`, `heart`, `diamond`, `club`
- **Ranks:** `1`–`10`, `jack`, `queen`, `king`
- **Format:** `{suit}_{rank}.svg` (e.g. `spade_1.svg`, `heart_queen.svg`)
- **Jokers:** `joker_red.svg`, `joker_black.svg`
- **Back:** `back.svg` and `alternate-back.svg`, each with color variants matching upstream SVG-cards/svg-cards-to-png:
  `-aqua`, `-black`, `-blue`, `-fuchsia`, `-gray`, `-green`, `-lime`, `-maroon`,
  `-navy`, `-olive`, `-purple`, `-red`, `-silver`, `-teal`, `-yellow`, `-0062ff`
  (no suffix = default blue `#0062ff`)

## Building

To regenerate the `svg/` files:

```sh
npm install
node scripts/split.mjs
```

## License

LGPL-2.1 — see [LICENSE](LICENSE). Original artwork by David Bellot and Huub de Beer.
