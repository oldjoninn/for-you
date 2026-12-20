# For You

A small website I'm making for my girlfriend: a little garden of bouquets drawn entirely in colored ASCII characters, one for each occasion. Each one blooms on screen, floats in a dark purple night sky, and has a letter from me tucked into the wrapping. Her birthday gets pink Stargazer lilies, Christmas gets poinsettias, Valentine's Day gets peonies, and every monthsary (the 6th of each month) gets that month's birth flower with its own letter.

**Live site:** https://oldjoninn.github.io/for-you/

Everything personal (her name, the letters, the hidden messages and the songs) lives in [`config.js`](./config.js), so changing the words never means touching the code.

## What she sees

The page opens on a start page for the whole garden with a "Tap to bloom" button. Tapping it takes her to the most recent bouquet whose date has arrived and starts an 8-second animation. For the birthday: stems and leaves grow, a violet paper cone wraps around them, buds swell, and seven lilies open one after another, with baby's breath, pink waxflower and purple statice in the gaps. A cream envelope with a wax heart seal appears at the ribbon.

The other bouquets grow the same way with their own flowers and colors:

| Bouquet | Flowers | Wrap and ribbon |
|---|---|---|
| Birthday | Seven pink Stargazer lilies, ribbed buds, butterflies | Violet paper, hot pink ribbon |
| Christmas | Seven poinsettias (red bracts in three star layers around a yellow-green center), white sprigs and red berries | Deep green paper, red ribbon |
| Valentine's Day | Seven coral-pink peonies (four rings of cupped, ruffled petals), round buds, butterflies | Blush paper, ivory ribbon |
| 1st monthsary (Oct 6) | Seven pink cosmos (eight toothed petals around a gold disc), round buds, butterflies | Sage paper, burgundy ribbon |
| 2nd monthsary (Nov 6) | Seven golden chrysanthemums (six rings of narrow petals curling into a dome), round green buds | Wine paper, gold ribbon |
| 3rd monthsary (Dec 6) | Seven clusters of paperwhite narcissus (small white star florets with gold cups), red berries | Midnight navy paper, silver ribbon |
| 4th monthsary (Jan 6) | Seven rose-red carnations (frilled, toothed petals in a ball on a green calyx), buds, butterflies | Soft lilac paper, deep rose ribbon |

Once the bouquet has bloomed, she can:

- **Turn it around.** Drag sideways with a finger or mouse to spin it 360°; a flick keeps it spinning for a moment. Dragging up or down tilts it slightly. After about 4 seconds without input it turns slowly on its own.
- **Zoom in and out.** Pinch on a phone, or use the scroll wheel or a trackpad pinch on a computer, from about 0.6× to 3×. The `+` and `-` keys work too.
- **Tap the flowers.** Each open flower shows one of five short messages, and five dots track which ones she's found. Finding all five sets off a shower of stardust and a final message. The closed buds have a message of their own.
- **Tap a butterfly.** Five small butterflies with pink and purple heart-shaped wings circle the lilies, peonies, cosmos and carnations. A tapped one darts away and comes back.
- **Open the letter.** Tapping the envelope or **Open the letter** turns the bouquet to face her, opens the envelope and shows the letter on a sheet of pink paper. Long letters are split into pages; she can move between them with **Previous page** and **Next page**, a sideways swipe on a phone, or the arrow keys. Tapping the page shows all of its text at once instead of line by line. **Esc** or **Close** puts the letter away.
- **Play our song.** The music button opens a Spotify or YouTube player.
- **Watch it again.** **Bloom again** replays the whole animation.
- **Visit the other bouquets.** The arrows on the left and right edges step through the garden in date order, labelled with the neighbouring occasion. They stop at each end. The current bouquet fades out and the next one blooms. Swiping still turns the bouquet; only the arrows change bouquets. Messages she has found are remembered per bouquet until she closes the page.
- **See the whole garden.** The grid icon in the top-right corner opens every bouquet at once as small turning ASCII bouquets, each with its occasion and date underneath. The one she's on is underlined. Tapping a tile goes to that bouquet; **Close** or **Esc** goes back.
- **Go back to the start.** The house icon in the top-left corner returns to the "Tap to bloom" page and stops the song.

Each bouquet stays locked until its date, by her phone's own clock. A locked bouquet has no flowers yet: only its wrapping paper and ribbon form, in its own colors, with "Opens January 4" (or its date) at the bottom. Tapping the wrap says when the flowers arrive. Its letter and song stay hidden. From that day on it's open for good.

"Tap to bloom", "Bloom again" and the arrows always play the bloom animation, because she asked for it by tapping, even if her device prefers reduced motion. Under reduced motion the rest of the page stays still: no drifting, auto-turning or flick spin, though she can still turn the bouquet by dragging. If WebGL isn't available, it falls back to a plain Canvas2D renderer.

## Editing `config.js`

Open [`config.js`](./config.js), change the text inside `window.BOUQUET_CONFIG` and commit.

The fields at the top are shared by the whole garden:

| Field | What it controls |
|---|---|
| `pageTitle`, `headerEyebrow`, `headerSubtitle` | Browser tab title, and the lines above and below the heading on the start page |
| `recipient` | The name in the "For …" heading on the start page, and the heading above a bouquet that sets no `heading` of its own |
| `sender` | The letter signature when a letter sets none |
| `bouquets` | The list of bouquets, in date order: the order the arrows and the grid follow |

Each entry in `bouquets` has:

| Field | What it controls |
|---|---|
| `id` | A short name used only in the code and in `?bouquet=` |
| `occasion` | Shown on the arrows and at the top of its letter |
| `heading` | Shown above the bouquet, such as `"Happy birthday, My Love"` |
| `opensOn` | The date it opens, as `"YYYY-MM-DD"`. Leave it out to keep the bouquet always open |
| `flower` | `"lily"`, `"poinsettia"`, `"peony"`, `"cosmos"`, `"chrysanthemum"`, `"narcissus"`, `"carnation"`, or `"none"` for an empty wrap with only the ribbon and the letter |
| `palette` | Wrap and ribbon colors: `"violet"`, `"christmas"`, `"valentine"`, `"sage"`, `"burgundy"`, `"navy"`, `"lilac"` or `"monthsary"` (periwinkle). Leave it out to use the flower's own: the colors in the table above, and periwinkle for `"none"` |
| `letter.date` | Optional date next to the occasion, such as `"January 4, 2027"` |
| `letter.greeting`, `letter.closing`, `letter.signature`, `letter.postscript` | The opening line, sign-off and P.S. |
| `letter.pages` | The letter itself (see below) |
| `letter.photo` | Optional photo and caption in the letter. Put the image file in `public/` and set `src` to something like `"./photo.jpg"` |
| `bloomWhispers` | The five flower messages (not needed with `flower: "none"`) |
| `budWhisper` | The message for the closed buds (poinsettias and paperwhites have none) |
| `allWhispersFound` | The message after all five lilies are found |
| `music` | `enabled`, the `label`, `title` and `artist` shown on the button, and a Spotify or YouTube `url` |

The Christmas, Valentine's Day and monthsary entries hold placeholder text ("Your Christmas letter goes here.") and no song until you fill them in.

To add the next monthsary, copy the last `monthsary-` entry, place it in date order, and change its `id`, `occasion`, `heading`, `opensOn` and `letter.date`. Set `flower` to one of the flowers above, or `"none"` for an empty wrap until a new flower is built.

### Writing a long letter

`letter.pages` is a list of pages, and each page is a list of paragraphs. Put a page break wherever you want one:

```js
pages: [
  [
    "First paragraph on page one.",
    "Second paragraph on page one.",
  ],
  [
    "Page two starts here.",
  ],
],
```

The greeting and photo appear on the first page; the closing, signature and P.S. appear on the last. The page buttons only show up when there are two or more pages.

### Link preview

When the link is shared in Messenger or iMessage, the preview uses `public/og-image.png` (1200×630). The build copies `recipient`, `pageTitle` and `headerSubtitle` from `config.js` into the preview text, so the preview stays in sync with the page.

## Running it locally

It's plain JavaScript with Vite as the only dependency. You need Node.js 20.19+ or 22+.

```bash
npm install
```

```bash
npm run dev
```

The dev server reloads when you edit `config.js`. To check the production build:

```bash
npm run build
```

```bash
npm run preview
```

The preview runs at http://localhost:4173/for-you/.

A few URL options help with testing: `?preview=1` opens every bouquet regardless of its date, `?bouquet=birthday` (or any `id`) starts on that bouquet, `?autoplay=1` skips the intro, `?renderer=2d` forces the Canvas2D fallback, and `?og=1` shows the still frame used for the link preview image. Options combine with `&`, for example `?preview=1&bouquet=christmas`. Anyone who knows `?preview=1` can see a bouquet early; nothing on the page points to it.

## Deploying

The site is hosted on GitHub Pages, which on a free account only works while the repo is public.

**Automatic (current setup):** [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml) builds and deploys on every push to `main`. In **Settings → Pages**, **Source** must be set to **GitHub Actions**. You can also start it by hand from **Actions → Deploy to GitHub Pages → Run workflow**.

**Manual:** `npm run deploy` builds the site and pushes it to a `gh-pages` branch. To serve from that branch, set **Source** to **Deploy from a branch** and pick `gh-pages` and `/ (root)`.

The site is served from `/for-you/`. If the repo is renamed, update `base` in [`vite.config.js`](./vite.config.js) and the `og:url` and `og:image` links in [`index.html`](./index.html).

## Design notes

The bouquet is the only loud thing on the page; everything around it stays quiet. If you change the styling, these are the rules [`styles.css`](./styles.css) follows:

- **Colors** come from the bouquet: night sky `#0d0618`, lily pink `#ff78bd` (only for the main button), and for the letter, pink paper `#f8e7ee` with plum ink `#3b1434`. Gold `#ffd27d` is kept for the moment all five messages are found.
- **Type** is Cormorant Garamond for all text and JetBrains Mono only for the ASCII art. Sizes step by 1.25 (the `--step-*` variables).
- **Buttons**: one filled pink button per screen ("Tap to bloom", "Open the letter"); everything else is underlined text, apart from the two thin line icons in the top corners (home and grid) that keep the heading clear on a phone. Every button is at least 44px tall for thumbs.
- **One message at a time** sits above the buttons: the bloom caption, the swipe hint, a lily message or the found dots. On a locked bouquet the opening date takes the place of the buttons.

## How it's built

- [`src/bouquetModel.js`](./src/bouquetModel.js) builds the bouquet in 3D (stems, leaves, paper cone, ribbon, the flower heads, filler flowers, butterflies and envelope) and draws it into a small grid of colors. `BLOOM_DURATION` at the top sets the animation length, and `PALETTES` holds the wrap and ribbon colors.
- [`src/gardenTiles.js`](./src/gardenTiles.js) draws the small turning bouquets in the garden grid.
- [`src/asciiRenderer.js`](./src/asciiRenderer.js) turns each grid cell into a colored character with a WebGL shader, and also draws the stars, stardust and tap ripples. `ASCII_CONFIG` and `DENSITY_RAMP` at the top control grid size and which characters are used.
- [`src/main.js`](./src/main.js) handles the start page, the garden (which bouquet is showing and which are locked), turning, zooming, taps, the letter and the music player. To save battery it stops the animation loop while the tab is hidden, and under reduced motion it only draws a frame when something changes.
- [`vite.config.js`](./vite.config.js) copies `config.js` into the build unchanged, so it can still be edited after deploying, and fills in the page title and link preview tags from it.
- [`scripts/deploy-gh-pages.mjs`](./scripts/deploy-gh-pages.mjs) is the `npm run deploy` script.
