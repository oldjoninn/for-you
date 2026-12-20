# For You

A static website that draws 3D bouquets in colored ASCII characters. Each bouquet blooms in an animation, can be turned and zoomed, and opens a paged letter. Several bouquets make up a garden that can be browsed with arrows or a grid, and each one can stay locked until a set date.

All text and content live in [`config.js`](./config.js). The code reads it at runtime, so changing the content never means touching the code.

## Stack

- Plain JavaScript modules, no framework
- [Vite](https://vite.dev) for the dev server and build, the only dependency
- WebGL2 (or WebGL1) for the ASCII renderer, with a Canvas2D fallback
- GitHub Pages for hosting, deployed by GitHub Actions

## Project layout

| Path | What it is |
|---|---|
| [`index.html`](./index.html) | Page markup: start page, canvas, top bar icons, arrows, bottom controls, letter dialog, grid dialog, music dock |
| [`config.js`](./config.js) | All content: shared fields and the list of bouquets. Loaded as a plain script that sets `window.BOUQUET_CONFIG` |
| [`styles.css`](./styles.css) | All styling, built on CSS custom properties |
| [`src/main.js`](./src/main.js) | App logic: start page, date locks and the midnight check, render loop, input, letter, music player, grid, saved progress |
| [`src/garden.js`](./src/garden.js) | Garden data with no DOM: builds the bouquet list (generated monthly entries, overrides, hidden entries, date order), parses dates, and validates `config.js` for the build |
| [`src/bouquetModel.js`](./src/bouquetModel.js) | 3D bouquet model and software rasterizer |
| [`src/asciiRenderer.js`](./src/asciiRenderer.js) | Turns the model's color grid into ASCII characters on screen |
| [`src/gardenTiles.js`](./src/gardenTiles.js) | Small ASCII renders for the grid tiles |
| [`src/vault.js`](./src/vault.js) | Client-side Web Crypto helpers (AES-256-GCM, PBKDF2-SHA256) and preview passphrase hash verifier |
| [`vite.config.js`](./vite.config.js) | Build config and the plugin that checks and copies `config.js` and fills the page meta tags |
| [`scripts/vault-cli.mjs`](./scripts/vault-cli.mjs) | Local CLI for initializing encryption headers and sealing or restoring `config.js` content |
| [`scripts/deploy-gh-pages.mjs`](./scripts/deploy-gh-pages.mjs) | Manual deploy to a `gh-pages` branch |
| [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml) | Automatic deploy on every push to `main` |
| `public/` | Static files copied as-is, such as the link preview image and letter photos |

## How it renders

1. **Model** ([`src/bouquetModel.js`](./src/bouquetModel.js)). `createBouquetModel()` builds each frame from parametric meshes: stems, leaves, a pleated paper cone, a satin ribbon and bow, flower heads, filler sprigs, butterflies and an envelope. A small triangle rasterizer with a per-cell Z-buffer draws them into a `cols × rows` color buffer and a matching ID buffer, which marks what each cell belongs to (a flower, the wrap, the envelope, a butterfly) so taps can be hit-tested.
   - `render(colorCtx, idCtx, cols, rows, opts)` takes the bloom time `t` (0 to `BLOOM_DURATION`), rotation, zoom, pan, breeze and the envelope state, plus `flower` and `palette`.
   - Flower heads are pluggable: `HEAD_RENDERERS` maps each name in `FLOWERS` to a function that draws it, and `FLOWER_TRAITS` says what else comes with it (buds, butterflies, leaf shade, filler colors). `"none"` draws only the wrap and ribbon.
   - `PALETTES` holds the wrap and ribbon colors; `DEFAULT_PALETTE` picks one per flower when a bouquet sets none.
   - Materials are shaded per cell with two directional lights and a specular term. `PETAL_TINTS` drives a shared petal material from a set of color stops.
2. **ASCII pass** ([`src/asciiRenderer.js`](./src/asciiRenderer.js)). A fragment shader samples the color grid and picks a glyph from `DENSITY_RAMP` by brightness, from a glyph atlas drawn in JetBrains Mono. It also draws the star field, stardust, hover shimmer and tap ripples. `ASCII_CONFIG` sets grid density for desktop and mobile. `?renderer=2d` or a missing WebGL context switches to a Canvas2D path that draws the same glyphs with `fillText`.
3. **Grid tiles** ([`src/gardenTiles.js`](./src/gardenTiles.js)). One shared model renders each tile in turn. Glyphs are copied from a pre-drawn atlas straight into the tile's pixels, which is much cheaper than `fillText` per cell. Tiles redraw at about 15 fps while the grid is open, and the main loop pauses meanwhile.
4. **App** ([`src/main.js`](./src/main.js)). A `requestAnimationFrame` loop advances the bloom, spring-based breeze, auto-turn, flick spin, zoom easing and tweens. It stops while the tab is hidden, and under `prefers-reduced-motion` it only draws when something changes. Bloom replays are the exception: they still animate, because the viewer asked for them.
   - The auto-turn makes two slow turns, then eases to face front and stops. After 90 seconds with no input and nothing moving, the loop stops and the last frame stays on screen; the next touch, key or wheel starts it again.
   - A timer set for the next local midnight (and re-checked on focus, `visibilitychange` and `pageshow`) updates countdowns and opens a bouquet that comes due while the page is open: its letter, song and buttons appear and it blooms from the start.

## Configuration

`config.js` sets `window.BOUQUET_CONFIG`. Shared fields:

| Field | Used for |
|---|---|
| `pageTitle` | Browser tab title and link preview title |
| `headerEyebrow`, `headerSubtitle` | Lines above and below the heading on the start page |
| `recipient` | Name in the start page heading, and the default bouquet heading |
| `sender` | Default letter signature |
| `monthsaries` | Optional `{ since, count }`: generates one bouquet a month on the same day as `since`, for `count` months (see below) |
| `reply` | Optional `{ endpoint, label }`: shows a "send a heart" button on the last page of each letter (see below) |
| `bouquets` | The bouquets, in any order; the app sorts them by `opensOn` |

Each entry in `bouquets` overrides the shared fields and adds:

| Field | Used for |
|---|---|
| `id` | Internal name, also used by `?bouquet=` |
| `occasion` | Label on the arrows and grid tiles, and at the top of the letter |
| `heading` | Heading above the bouquet |
| `opensOn` | `"YYYY-MM-DD"`. Before that date (by the viewer's clock) the bouquet shows only its wrap and ribbon, and its letter and song are hidden. Leave it out for always open. A date that can't be read keeps the bouquet locked |
| `hidden` | `true` leaves the bouquet out of the garden entirely |
| `flower` | Flower model to draw: a name from `FLOWERS` in `src/bouquetModel.js`, or `"none"` |
| `palette` | Optional wrap and ribbon colors: a key of `PALETTES`. Defaults to the flower's palette |
| `letter` | `date`, `greeting`, `pages` (a list of pages, each a list of paragraphs), `closing`, `signature`, `postscript`, and an optional `photo` with `src` and `caption` |
| `bloomWhispers` | Five messages revealed by tapping flower heads |
| `budWhisper` | Message for tapping a bud, for flowers that have buds |
| `allWhispersFound` | Message shown once all five are found |
| `music` | `enabled`, `label`, `title`, `artist`, and a Spotify or YouTube `url` |

After the start page, the app lands on the most recent open bouquet. In normal view both the arrows and the grid stop after the single next upcoming locked entry (with the grid showing it as a darkened, non-interactive silhouette); preview mode shows and navigates the whole list without wrapping around.

### Generated monthly bouquets

With `monthsaries: { since: "YYYY-MM-DD", count: N }`, [`src/garden.js`](./src/garden.js) adds entries `monthsary-1` to `monthsary-N`, one on the same day of each following month (a 31st falls back to the month's last day). Each gets an ordinal `occasion` and `heading`, its `opensOn` and `letter.date`, and a flower from `BIRTH_FLOWERS` for that month, or `"none"` for months with no model. A bouquet in `bouquets` with the same `id` is merged over the generated one, so it only needs the fields it changes. `{ id: "monthsary-7", hidden: true }` removes one.

### Reply button

`reply.endpoint` is an `https://` URL that accepts a plain POST, such as an [ntfy](https://ntfy.sh) topic or a [Formspree](https://formspree.io) form. The button sends a short message naming the bouquet, as a `no-cors` request, and remembers that it was sent. It stays hidden while `endpoint` is empty. The address is public in `config.js`, so an ntfy topic should be long and random.

### Build checks

The build runs `config.js` in a sandbox and stops with a message if it has a syntax error, a date that doesn't exist, an unknown `flower` or `palette`, or two bouquets with one `id`. When `encryption` is not yet configured, the build prints a warning; once `encryption` is present, the build validates the header and sealed tokens and stops if any plaintext `reply.endpoint`, `letter`, `bloomWhispers`, `budWhisper`, `allWhispersFound`, or non-empty `music` remains in `config.js`. Unsealed bouquets that are open, or open within 14 days, and still contain "goes here" placeholder text or an empty letter only print a warning.

The build copies `pageTitle`, `recipient` and `headerSubtitle` into the `<title>` and Open Graph tags. The preview image is `public/og-image.png` (1200×630); `?og=1` shows the still frame used to capture it.

### Encryption and authoring

[`src/vault.js`](./src/vault.js) provides client-side encryption using the Web Crypto API (`PBKDF2-SHA256` key derivation and `AES-256-GCM` authenticated encryption):

- `encryption` holds `{ v: 1, kdf: "PBKDF2-SHA256", iterations, salt, check }`, where `check` seals a sentinel payload verified against the derived key.
- Each encrypted bouquet replaces its plaintext content fields with a `sealed` token (`v1.<iv>.<ciphertext>`, authenticated with the bouquet `id`) encrypting `{ letter, bloomWhispers, budWhisper, allWhispersFound, music }`, plus a boolean `hasSong` flag so the player dock can prompt without exposing track details.
- `reply.sealed` encrypts the reply endpoint URL string (authenticated with `"__reply__"`).

[`scripts/vault-cli.mjs`](./scripts/vault-cli.mjs) manages encryption locally using a gitignored `letters.private.js` file:

| Command | Action |
|---|---|
| `npm run vault:init` | Creates an `encryption` header in `config.js` and writes the initial plaintext template to `letters.private.js` |
| `npm run encrypt` | Encrypts `letters.private.js` into `config.js` (supports `--rotate-salt` to generate a new salt and re-seal all entries) |
| `npm run decrypt` | Decrypts `config.js` back into `letters.private.js` for editing |

## Running locally

Requires Node.js 20.19+ or 22+.

```bash
npm install
```

```bash
npm run dev
```

The dev server reloads on edits to `config.js`. To check a production build:

```bash
npm run build
```

```bash
npm run preview
```

The preview runs at http://localhost:4173/for-you/.

### URL options

| Option | Effect |
|---|---|
| `?preview=1` | On local dev servers and loopback hosts (`localhost`, `127.0.0.1`, `[::1]`), opens every bouquet regardless of its date without saving progress. On deployed hosts, preview mode is instead unlocked from a hidden corner trigger using a passphrase hash check (`sessionStorage`, per tab, without saving progress) |
| `?bouquet=<id>` | Starts on that bouquet |
| `?autoplay=1` | Skips the start page |
| `?renderer=2d` | Forces the Canvas2D renderer |
| `?og=1` | Still frame for the link preview image. Date locks still apply |
| `?debug=1` | Exposes `window.__BOUQUET__` (always on under `npm run dev`) |

Options combine with `&`. `window.__BOUQUET__` exposes `getState()`, `refreshClock()` and setters for bloom time, rotation, zoom and butterflies, for automated testing.

## Saved progress

Besides the swipe-hint flag, `localStorage` stores:

- `for-you-garden-v1`: found messages per bouquet, entries already seen, and replies sent. Losing it only resets progress. On a first visit every entry already open counts as seen, so the "new" mark on grid tiles and arrows only appears for entries that opened since the last visit. "Bloom again" replays the animation and keeps found messages.
- `for-you-vault-key-v1`: when encryption is enabled and unlocked outside preview mode, the exported vault key and matching salt are saved here so subsequent visits open without re-entering the passphrase. A "Lock letters on this device" control in the grid footer clears this key and reloads.

`sessionStorage` stores `for-you-preview-unlocked` while preview mode is active in the current tab. Preview mode never writes progress or the vault key to `localStorage`.

## Calendar and printing

- The grid ends with a link that downloads an `.ics` file: one all-day event per upcoming bouquet with a 9 a.m. reminder, titled only with the occasion.
- The letter's last page has a "Keep a copy" button. Print styles show only the letter, with every page in one run.
- The music panel links to the song in the Spotify or YouTube app, since signed-out embeds play only a preview.

## Privacy

The page has `noindex, nofollow`. Date locks alone only keep entries closed in the UI and do not protect content in the source or bundle. When encryption is enabled, client-side `AES-256-GCM` protects encrypted letter text, messages, music metadata, and reply endpoints in future commits and in the deployed `config.js`. Static hosting still serves the ciphertext and structural metadata (`id`, dates, labels, model names, palette names, and `hasSong`). Any plaintext committed in earlier public git history remains accessible unless the repository history is rewritten.

## Deploying

**Automatic:** [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml) builds and deploys to GitHub Pages on every push to `main`. In **Settings → Pages**, **Source** must be **GitHub Actions**. It can also be run by hand from the Actions tab.

**Manual:** `npm run deploy` builds and pushes `dist/` to a `gh-pages` branch. To serve it, set **Source** to **Deploy from a branch** with `gh-pages` and `/ (root)`.

The site is served from `/for-you/`. If the repo is renamed, update `base` in [`vite.config.js`](./vite.config.js) and the `og:url` and `og:image` links in [`index.html`](./index.html).

## Styling

- **Type:** Cormorant Garamond for all text, JetBrains Mono only for the ASCII art. Sizes follow a 1.25 ratio (`--step--1` to `--step-5`).
- **Color tokens** live in `:root` in [`styles.css`](./styles.css): the night background, text, one accent pink for the primary button, and paper and ink colors for the letter.
- **Controls:** one filled primary button per screen; the rest are underlined text buttons, plus two line icons in the top corners. Every control is at least 44px tall.
- **Bottom slot:** one message at a time (bloom caption, swipe hint, flower message or progress dots); on a locked bouquet its opening date and countdown replace the buttons.
- **Landscape phones** (landscape, at most 500px tall): a smaller heading, the controls in the bottom corners and no swipe hint, so the bouquet keeps the middle.

## Accessibility

- The letter and the grid are modal dialogs with focus trapping, Esc to close, and focus returned to the control that opened them.
- Focus rings show only for keyboard users (`body.uses-keyboard`).
- `prefers-reduced-motion` turns off drifting, auto-turn, flick spin and CSS transitions.
- The canvas `aria-label` names the bouquet, its flower, and its opening date while locked, and changes with it. Whispers and captions are announced through `aria-live` regions.
- Each hidden flower message also has a button, out of sight until keyboard focus reaches it, so it can be found without aiming at a flower.
