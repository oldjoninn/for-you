# For You — Blooming Dense-ASCII Stargazer Lily Bouquet

A full-screen web keepsake on pure black (`#000000`): a **blooming dense-ASCII bouquet** of 7 open Stargazer pink oriental lilies and 4 closed buds, wrapped in a pleated purple paper cone with a rose-pink satin ribbon and a pulsing wax-sealed cream envelope tucked at the waist—complete with a **"Tap to bloom" entrance**, **Messenger/iMessage Open Graph preview card**, **swipe-to-turn 360° view**, **drifting ASCII stardust**, **all-5-whispers Easter egg**, **keepsake photo/multi-note letter modal**, and a collapsible Spotify/YouTube music dock.

**Live site:** https://oldjoninn.github.io/for-you/

Everything personal lives in [`config.js`](./config.js) at the repository root—edit it directly on GitHub (`gh-pages` branch for instant updates, or `main` with GitHub Actions / `npm run deploy`).

---

## Blooming Animation & Interactions

- **"Tap to bloom" entrance & dynamic caption:** Opens cleanly on pure `#000000` black with a minimal lily crest and *"Tap to bloom"* button so mobile in-app browsers (Messenger, Instagram, iMessage) never miss frame 1. A subtle caption guides the opening (*"Growing something for you…"*) before transitioning to *"Tap a lily · Open the tucked letter"* once the envelope lands.
- **~8-second blooming sequence (`BLOOM_DURATION`):**
  1. **Growth:** Curved emerald stems and long lance leaves grow upward from the base.
  2. **Wrap:** Full 360° folded purple wrapping paper cone and the satin ribbon ring draw around the stems.
  3. **Staggered unfurling:** Buds swell at the stem tips, then all 7 Stargazer lilies (5 front-facing and 2 back-facing) unfurl their 6 recurved petals (blush-white margins, veined hot-pink body, crimson freckles) one flower after another.
  4. **Stamens:** Arching filaments and glowing orange-gold anthers extend out of each opened throat.
  5. **Envelope:** The cream envelope fades in at the ribbon waist with a gently pulsing crimson wax heart seal.
  6. **Living idle:** Gentle breeze sway, subtle 3D pointer parallax, delicate drifting ASCII stardust, and subtle character shimmer continue smoothly.
- **Swipe to turn 360°:** Dragging sideways (touch or mouse) turns the bouquet all the way around with flick inertia; vertical drags tilt it up to about 15°, the left/right arrow keys turn it in 15° steps, and after about 4 s idle it slowly turns on its own. Fast drags still rustle the stems with a light breeze. Opening the letter eases it back to the front first. Reduced-motion users keep manual drag-to-turn but get no inertia, auto-turn, or idle loop overhead.
- **Tap-to-ripple whispers & Easter egg:**
  - Tapping any of the **7 open lilies** triggers a radial character scatter-and-re-form ripple, shows its mapped whisper from `config.js`, and illuminates a subtle **5-dot discovery progress indicator** above the controls (the 2 back-facing blooms share whispers so all 5 stay discoverable).
  - Tapping any of the **4 closed buds** reveals `budWhisper`.
  - Discovering **all 5 lily whispers** triggers a celebratory pink/gold/lavender ASCII stardust shower and reveals `allWhispersFound`.
- **Tucked letter modal & keyboard controls:** Clicking the cream envelope (or **Open Letter**) eases the bouquet to face the front, lifts the 3D envelope flap, slides the ivory mini-sheet upward out of the pocket, and opens the dark obsidian stationery letter modal with staggered line-by-line paragraph reveal (plus optional keepsake date, Polaroid photo with broken-image fallback, and multi-note navigation). Supports `Enter`/`Space` to start from the intro veil, `Tab` focus trapping inside modals, `Esc` to close, and `ArrowLeft`/`ArrowRight` to flip between notes when multiple entries are configured.
- **Bloom again:** Clicking **Bloom again** replays the full ~8-second blooming choreography from `t = 0`.
- **Spotify & YouTube music dock:** A collapsible bottom music pill that mounts an embedded Spotify or YouTube player on demand.
- **Reduced motion & fallback:** Honors `prefers-reduced-motion: reduce` by skipping the intro and rendering the fully bloomed bouquet statically with no idle animation loop overhead (while keeping manual drag-to-turn interactive), and falls back automatically from WebGL to Canvas2D if WebGL is unavailable (`?renderer=2d`).

---

## Architecture (Zero Runtime Dependencies)

Built with **Vite** and **Vanilla JavaScript** with **zero runtime dependencies**:

- [`src/bouquetModel.js`](./src/bouquetModel.js) — 3D-projected, Z-buffered botanical bouquet engine rendering stems, leaves, a full 360° folded purple paper cone, ribbon ring, 7 veined Stargazer lilies (including 2 back-facing blooms), 4 buds, and the pulsing wax-sealed envelope + rising mini-sheet into a cell-resolution color + part-ID buffer.
- [`src/asciiRenderer.js`](./src/asciiRenderer.js) — Dense ASCII point-cloud renderer converting each cell into crisp tiny colored monospace characters on pure `#000000` black via a single-draw-call WebGL shader (including drifting stardust and celebration shower) with an automatic Canvas2D fallback.
- [`src/main.js`](./src/main.js) — Connects the intro entrance, battery-smart render loop, swipe-to-turn 360° rotation (inertia, auto-turn, ease-to-front), breeze spring, pointer parallax/hover/tap interactions, 5-whisper Easter egg & progress dots, keepsake letter modal with focus trapping, **Bloom again** control, and Spotify/YouTube music dock.
- [`vite.config.js`](./vite.config.js) — Keeps root [`config.js`](./config.js) unbundled, serves it live during development, copies it verbatim into `dist/config.js` on build, and synchronizes `<title>`, `description`, Open Graph, and Twitter card meta tags at build time from `config.js`.
- [`scripts/deploy-gh-pages.mjs`](./scripts/deploy-gh-pages.mjs) — One-command static deployment script building `dist/` and publishing to the `gh-pages` branch.

---

## Customizing Your Bouquet (`config.js`)

Open [`config.js`](./config.js), edit any field inside `window.BOUQUET_CONFIG`, and commit:

1. **Names, Title & Header**
   - `pageTitle`: Browser tab title.
   - `headerEyebrow`: Small uppercase label above the title.
   - `headerSubtitle`: Short italic line beneath the title (also shown on the intro screen).
   - `recipient`: Used in the main `"For <recipient>"` header and intro screen.
   - `sender` & `occasion`: Sender name and occasion badge shown inside the letter modal.

2. **Tucked Letter & Keepsake Extras (`letter` / `notes`)**
   - `date`: Optional date stamp beside the occasion badge (e.g., `"December 18, 2026"`).
   - `greeting`, `paragraphs`, `closing`, `signature`, `postscript`: Letter content with staggered line reveal.
   - `photo`: Optional keepsake photo inside the letter (`{ src: "./photo.jpg", caption: "Our evening" }` — place local image files in `public/`).
   - `notes`: Optional array of multiple dated note objects. When `notes` has 2+ entries, `← Earlier` / `Later →` switcher buttons (plus `ArrowLeft` / `ArrowRight` keys) appear automatically inside the letter modal.

3. **Whispers & Easter Egg (`bloomWhispers`, `budWhisper`, `allWhispersFound`)**
   - `bloomWhispers`: Array of **5** romantic notes—mapped across all open Stargazer lilies.
   - `budWhisper`: Message shown when tapping any closed lily bud.
   - `allWhispersFound`: Celebratory message revealed once she discovers all 5 lily whispers.

4. **Music Dock (`music`)**
   - Set `enabled: true` to show the music dock, or `enabled: false` to hide it completely.
   - Customize `label`, `title`, and `artist` for the collapsed music pill.
   - Paste **any Spotify URL** (track, album, or playlist—e.g. `https://open.spotify.com/track/...`) **or any YouTube URL** (`https://www.youtube.com/watch?v=...`, `https://youtu.be/...`, `https://www.youtube.com/shorts/...`, or `live`/`embed` links) into `url`.

5. **Link Preview Card (`public/og-image.png`)**
   - Built-in Open Graph and Twitter metadata point to `https://oldjoninn.github.io/for-you/og-image.png` (`1200×630`) and automatically stay synced with `recipient`, `pageTitle`, and `headerSubtitle` in [`config.js`](./config.js) on every Vite build so shared links always match your personalization.

---

## Tuning Bloom Timing, Density & Shimmer

- **Bloom duration & choreography ([`src/bouquetModel.js`](./src/bouquetModel.js)):**
  - Adjust [`BLOOM_DURATION`](./src/bouquetModel.js#L6) (default `8` seconds), staggered unfurl timings, idle breeze sway, and pointer parallax angles.
- **ASCII density, shimmer & stardust ([`src/asciiRenderer.js`](./src/asciiRenderer.js)):**
  - Adjust `ASCII_CONFIG` (`desktopCols`, `mobileCols`, `targetCellAspect`, `rippleDuration`, `idleShimmerAmount`) and `DENSITY_RAMP` at the top of [`src/asciiRenderer.js`](./src/asciiRenderer.js).
  - Query parameters for quick testing: `?autoplay=1` skips the intro overlay, `?renderer=2d` tests the Canvas2D fallback, and `?og=1` displays the clean poster frame used for `og-image.png`.

---

## Local Development

Requires **Node.js 20+** (`20.19+` or `22+`).

```bash
# 1. Install dependencies (Vite only)
npm install

# 2. Start the Vite dev server (live reload, including root config.js edits)
npm run dev

# 3. Build the production bundle into ./dist
npm run build

# 4. Preview the production build locally at http://localhost:4173/for-you/
npm run preview
```

---

## Deploying to GitHub Pages

[`vite.config.js`](./vite.config.js) configures `base: '/for-you/'` for project-page hosting at `https://<username>.github.io/for-you/`. If you fork this repository under a different name, update `base` in [`vite.config.js`](./vite.config.js) and the `og:url`/`og:image` URLs in [`index.html`](./index.html).

### Option 1: One-Command `gh-pages` Deploy (`npm run deploy`)

Build `./dist` and publish directly to the `gh-pages` branch in one step:

```bash
npm run deploy
```

In GitHub **Settings → Pages**, set **Source** to **Deploy from a branch**, select **`gh-pages`** and **`/ (root)`**, and save. (While serving from `gh-pages`, editing `config.js` directly on `gh-pages` updates the live site immediately; run `npm run deploy` anytime you edit `src/` or `main`'s `config.js`.)

### Option 2: GitHub Actions

This repository includes [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml), which builds `./dist` with Node 20 and deploys to GitHub Pages automatically on every push to `main`:

1. Open your repository on GitHub and go to **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. Push to `main` (or trigger **Actions → Deploy to GitHub Pages → Run workflow**).
