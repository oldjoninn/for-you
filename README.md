# For You — Blooming Dense-ASCII Stargazer Lily Bouquet

A full-screen web keepsake on pure black (`#000000`): a **blooming dense-ASCII bouquet** of 5 open Stargazer pink oriental lilies and 3 closed buds, wrapped in pleated purple paper with a rose-pink satin ribbon and a wax-sealed cream envelope tucked at the waist—plus tap-to-ripple bloom whispers, hover shimmer, a tucked letter modal, and an optional Spotify/YouTube music dock.

**Live site:** https://oldjoninn.github.io/for-you/

Everything personal lives in [`config.js`](./config.js) at the repository root—edit it directly on GitHub and GitHub Actions will rebuild and publish the site automatically.

---

## Blooming Animation & Interactions

- **~8-second blooming sequence (`BLOOM_DURATION`):**
  1. **Growth:** Curved emerald stems and long lance leaves grow upward from the base.
  2. **Wrap:** Folded purple wrapping paper and the satin ribbon bow draw in around the stems.
  3. **Staggered unfurling:** Buds swell at the stem tips, then each of the 5 Stargazer lilies unfurls its 6 recurved petals (blush-white margins, hot-pink body, and crimson freckles) one flower after another.
  4. **Stamens:** Arching filaments and glowing orange-gold anthers extend out of each opened throat.
  5. **Envelope:** The cream wax-sealed envelope fades into place at the ribbon waist.
  6. **Living idle:** Gentle breeze sway, subtle 3D pointer parallax, and delicate character shimmer continue smoothly.
- **Tap-to-ripple whispers:** Tapping any of the 5 open lilies sends a radial scatter-and-re-form ripple through its ASCII characters and reveals that flower's whisper from `config.js`.
- **Hover shimmer:** Moving your pointer across the petals gently shimmers nearby ASCII characters and tilts the bouquet with subtle 3D parallax.
- **Bloom again:** Clicking **Bloom again** replays the full ~8-second blooming choreography from `t = 0`.
- **Tucked letter modal:** Clicking the cream envelope (or **Open Letter**) lifts the envelope flap and opens the letter modal with staggered line-by-line paragraph reveal.
- **Spotify & YouTube music dock:** A collapsible bottom music pill that mounts an embedded Spotify or YouTube player on demand.
- **Reduced motion & fallback:** Honors `prefers-reduced-motion: reduce` by rendering the fully bloomed bouquet statically (with all interactions intact), and falls back automatically from WebGL to Canvas2D if WebGL is unavailable.

---

## Architecture (Zero Runtime Dependencies)

Built with **Vite** and **Vanilla JavaScript** with **zero runtime dependencies**:

- [`src/bouquetModel.js`](./src/bouquetModel.js) — 3D-projected, Z-buffered botanical bouquet engine rendering stems, leaves, folded purple paper, ribbon, 5 open Stargazer lilies, 3 buds, and the interactive tucked envelope into a cell-resolution color + part-ID buffer.
- [`src/asciiRenderer.js`](./src/asciiRenderer.js) — Dense ASCII point-cloud renderer converting each cell into crisp tiny colored monospace characters on pure `#000000` black via a single-draw-call WebGL shader with an automatic Canvas2D fallback.
- [`src/main.js`](./src/main.js) — Connects the animation loop, pointer parallax/hover/tap interactions, bloom whispers, letter modal, **Bloom again** control, and Spotify/YouTube music dock.
- [`vite.config.js`](./vite.config.js) — Keeps root [`config.js`](./config.js) unbundled, serves it live during development, and copies it verbatim into `dist/config.js` on build.

---

## Customizing Your Bouquet (`config.js`)

Open [`config.js`](./config.js) (locally or with the pencil icon in GitHub's web editor), edit any field inside `window.BOUQUET_CONFIG`, and commit to `main`:

1. **Names, Title & Header**
   - `pageTitle`: Browser tab title.
   - `headerEyebrow`: Small uppercase label above the title.
   - `headerSubtitle`: Short italic line beneath the title.
   - `recipient`: Used in the main `"For <recipient>"` header and inside the letter.
   - `sender` & `occasion`: Sender name and occasion badge shown inside the letter modal.

2. **Tucked Letter (`letter`)**
   - `greeting`: Opening line (e.g., `"Dearest,"`).
   - `paragraphs`: Array of paragraph strings that fade in line by line. Add or remove entries freely.
   - `closing` & `signature`: Sign-off and signature at the end of the letter.
   - `postscript`: Optional `P.S.` note below the signature.

3. **5 Bloom Whispers (`bloomWhispers`)**
   - An array of **5** short messages—one for each of the 5 open Stargazer lilies. Tapping a lily triggers a character ripple and displays its matching whisper.

4. **Music Dock (`music`)**
   - Set `enabled: true` to show the music dock, or `enabled: false` to hide it completely.
   - Customize `label`, `title`, and `artist` for the collapsed music pill.
   - Paste **any Spotify URL** (track, album, or playlist—e.g. `https://open.spotify.com/track/...`) **or any YouTube URL** (`https://www.youtube.com/watch?v=...`, `https://youtu.be/...`, `https://www.youtube.com/shorts/...`, or `live`/`embed` links) into `url`. The dock converts it to an embed automatically.

---

## Tuning Bloom Timing, Density & Shimmer

- **Bloom duration & choreography ([`src/bouquetModel.js`](./src/bouquetModel.js)):**
  - Adjust the exported `BLOOM_DURATION` constant (default `8` seconds) at the top of [`src/bouquetModel.js`](./src/bouquetModel.js) to speed up or slow down the overall bloom timeline (stem/leaf growth, wrap draw-in, bud swell, staggered 5-lily unfurling, stamen reveal, and envelope fade-in).
  - Flower count (`LILY_COUNT = 5`), staggered unfurl start times, gentle idle sway amplitude, and pointer parallax angles are also defined in [`src/bouquetModel.js`](./src/bouquetModel.js).
- **ASCII density, shimmer & ripples ([`src/asciiRenderer.js`](./src/asciiRenderer.js)):**
  - Adjust responsive column targets (`~165–205` columns on desktop, `~105–120` columns on mobile phones), the monospace luminance-to-character density ramp, hover shimmer radius/strength, idle character twinkle, and tap-ripple scatter duration (`~1.1s`) in [`src/asciiRenderer.js`](./src/asciiRenderer.js).
  - Append `?renderer=2d` to the URL at any time to preview the automatic Canvas2D fallback.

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

[`vite.config.js`](./vite.config.js) configures `base: '/for-you/'` for project-page hosting at `https://<username>.github.io/for-you/`. If you fork this repository under a different name, update `base` in [`vite.config.js`](./vite.config.js) to `'/<your-repo-name>/'`.

### Option 1: GitHub Actions (Recommended)

This repository includes [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml), which sets up Node 20, runs `npm ci` and `npm run build`, and deploys `./dist` to GitHub Pages automatically on every push to `main` (and on manual **Run workflow** dispatch).

1. Open your repository on GitHub and go to **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. Push to `main` (or trigger **Actions → Deploy to GitHub Pages → Run workflow**).

Once deployed, the site is live at **https://oldjoninn.github.io/for-you/**, and any future edit to [`config.js`](./config.js) on `main` automatically rebuilds and publishes.

### Option 2: `gh-pages` Branch

If you prefer branch-based static publishing instead of GitHub Actions:

1. Build the site locally:
   ```bash
   npm ci
   npm run build
   touch dist/.nojekyll
   ```
2. Publish the contents of `./dist` to a `gh-pages` branch (for example, `git subtree push --prefix dist origin gh-pages`, or push `./dist` from a clean `gh-pages` worktree).
3. In GitHub **Settings → Pages**, set **Source** to **Deploy from a branch**, select **`gh-pages`** and **`/ (root)`**, and save.
