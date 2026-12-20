# For You

A small website I'm making for my girlfriend. It's a bouquet of pink Stargazer lilies drawn entirely in colored ASCII characters. It blooms on screen, floats in a dark purple night sky, and has a letter from me tucked into the wrapping.

**Live site:** https://oldjoninn.github.io/for-you/

Everything personal (her name, the letter, the hidden messages and the song) lives in [`config.js`](./config.js), so changing the words never means touching the code.

## What she sees

The page opens on a "Tap to bloom" button. Tapping it starts an 8-second animation: stems and leaves grow, a purple paper cone wraps around them, buds swell, and seven lilies open one after another. Baby's breath, pink waxflower and purple statice fill the gaps. A cream envelope with a wax heart seal appears at the ribbon.

Once the bouquet has bloomed, she can:

- **Turn it around.** Drag sideways with a finger or mouse to spin it 360°; a flick keeps it spinning for a moment. Dragging up or down tilts it slightly. After about 4 seconds without input it turns slowly on its own.
- **Zoom in and out.** Pinch on a phone, or use the scroll wheel or a trackpad pinch on a computer, from about 0.6× to 3×. The `+` and `-` keys work too.
- **Tap the lilies.** Each open lily shows one of five short messages, and five dots track which ones she's found. Finding all five sets off a shower of stardust and a final message. The closed buds have a message of their own.
- **Tap a butterfly.** Five small butterflies with pink and purple heart-shaped wings circle the bouquet. A tapped one darts away and comes back.
- **Open the letter.** Tapping the envelope or **Open the letter** turns the bouquet to face her, opens the envelope and shows the letter on a sheet of pink paper. Long letters are split into pages; she can move between them with **Previous page** and **Next page**, a sideways swipe on a phone, or the arrow keys. Tapping the page shows all of its text at once instead of line by line. **Esc** or **Close** puts the letter away.
- **Play our song.** The music button opens a Spotify or YouTube player.
- **Watch it again.** **Bloom again** replays the whole animation.

If her device asks for reduced motion, the intro still shows, but tapping "Tap to bloom" goes straight to the finished bouquet instead of the animation. She can still turn it by dragging. If WebGL isn't available, it falls back to a plain Canvas2D renderer.

## Editing `config.js`

Open [`config.js`](./config.js), change the text inside `window.BOUQUET_CONFIG` and commit. The main fields:

| Field | What it controls |
|---|---|
| `pageTitle`, `headerEyebrow`, `headerSubtitle` | Browser tab title, and the lines above and below the heading on the intro screen |
| `recipient` | The name in the "For …" heading, on the intro screen and above the bouquet |
| `sender`, `occasion` | Shown at the top of the letter |
| `letter.date` | Optional date next to the occasion, such as `"December 18, 2026"` |
| `letter.greeting`, `letter.closing`, `letter.signature`, `letter.postscript` | The opening line, sign-off and P.S. |
| `letter.pages` | The letter itself (see below) |
| `letter.photo` | Optional photo and caption in the letter. Put the image file in `public/` and set `src` to something like `"./photo.jpg"` |
| `bloomWhispers` | The five lily messages |
| `budWhisper` | The message for the closed buds |
| `allWhispersFound` | The message after all five lilies are found |
| `music` | `enabled`, the `label`, `title` and `artist` shown on the button, and a Spotify or YouTube `url` |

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

A few URL options help with testing: `?autoplay=1` skips the intro, `?renderer=2d` forces the Canvas2D fallback, and `?og=1` shows the still frame used for the link preview image.

## Deploying

The site is hosted on GitHub Pages, which on a free account only works while the repo is public.

**Automatic (current setup):** [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml) builds and deploys on every push to `main`. In **Settings → Pages**, **Source** must be set to **GitHub Actions**. You can also start it by hand from **Actions → Deploy to GitHub Pages → Run workflow**.

**Manual:** `npm run deploy` builds the site and pushes it to a `gh-pages` branch. To serve from that branch, set **Source** to **Deploy from a branch** and pick `gh-pages` and `/ (root)`.

The site is served from `/for-you/`. If the repo is renamed, update `base` in [`vite.config.js`](./vite.config.js) and the `og:url` and `og:image` links in [`index.html`](./index.html).

## Design notes

The bouquet is the only loud thing on the page; everything around it stays quiet. If you change the styling, these are the rules [`styles.css`](./styles.css) follows:

- **Colors** come from the bouquet: night sky `#0d0618`, lily pink `#ff78bd` (only for the main button), and for the letter, pink paper `#f8e7ee` with plum ink `#3b1434`. Gold `#ffd27d` is kept for the moment all five messages are found.
- **Type** is Cormorant Garamond for all text and JetBrains Mono only for the ASCII art. Sizes step by 1.25 (the `--step-*` variables).
- **Buttons**: one filled pink button per screen ("Tap to bloom", "Open the letter"); everything else is underlined text. Every button is at least 44px tall for thumbs.
- **One message at a time** sits above the buttons: the bloom caption, the swipe hint, a lily message or the found dots.

## How it's built

- [`src/bouquetModel.js`](./src/bouquetModel.js) builds the bouquet in 3D (stems, leaves, paper cone, ribbon, lilies, filler flowers, butterflies and envelope) and draws it into a small grid of colors. `BLOOM_DURATION` at the top sets the animation length.
- [`src/asciiRenderer.js`](./src/asciiRenderer.js) turns each grid cell into a colored character with a WebGL shader, and also draws the stars, stardust and tap ripples. `ASCII_CONFIG` and `DENSITY_RAMP` at the top control grid size and which characters are used.
- [`src/main.js`](./src/main.js) handles the intro, turning, zooming, taps, the letter and the music player. To save battery it stops the animation loop while the tab is hidden, and under reduced motion it only draws a frame when something changes.
- [`vite.config.js`](./vite.config.js) copies `config.js` into the build unchanged, so it can still be edited after deploying, and fills in the page title and link preview tags from it.
- [`scripts/deploy-gh-pages.mjs`](./scripts/deploy-gh-pages.mjs) is the `npm run deploy` script.
