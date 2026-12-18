# For You — 3D Neon Pink Oriental Lilies

A small web keepsake: an interactive, glowing **3D neon ASCII bouquet** of pink oriental lilies wrapped in violet paper, spinning smoothly with a wax-sealed envelope tucked into the ribbon that opens into a letter—plus secret whispers on every bloom, an optional music player, and an automatic 2D ASCII fallback.

**Live site:** https://oldjoninn.github.io/for-you/

Everything you want to personalize still lives in [`config.js`](./config.js) at the repository root—you can edit it right on GitHub and GitHub Actions will rebuild and publish the site automatically.

---

## Why Vite + Vanilla JS?

This project intentionally pairs **Vite** with **Vanilla JavaScript** and **Three.js** instead of a UI framework:

- **Tiny bundle:** Only the application logic and tree-shaken Three.js modules are shipped—no framework runtime, virtual DOM, or hydration overhead.
- **Imperative WebGL harmony:** Three.js runs an imperative `requestAnimationFrame` render loop with instanced GPU buffers and postprocessing bloom. Driving the lightweight DOM overlay (letter modal, whispers, music dock) directly in Vanilla JS avoids reconciliation overhead and keeps the animation locked at a smooth **60 fps on phones**.
- **Zero-friction editing:** A small Vite plugin in [`vite.config.js`](./vite.config.js) copies root [`config.js`](./config.js) verbatim into `dist/config.js`, keeping all personal copy decoupled from the bundled code.

---

## Customizing Your Bouquet (Directly on GitHub)

Open [`config.js`](./config.js) (you can click the pencil icon directly in GitHub's web editor), edit any field inside `window.BOUQUET_CONFIG`, and commit to `main`:

1. **Page Title, Header & Names**
   - `pageTitle`: Text shown in the browser tab.
   - `headerEyebrow`: Small label above the main heading.
   - `headerSubtitle`: Short line beneath the heading.
   - `recipient`, `sender`, `occasion`: Names and occasion badge shown inside the opened letter.

2. **Your Letter (`letter`)**
   - `greeting`: Opening line (e.g., `"Dearest,"`).
   - `paragraphs`: List of strings—each item becomes a paragraph that fades in line by line. Add or remove paragraphs freely.
   - `closing` & `signature`: Sign-off and name at the bottom of the letter.
   - `postscript`: Optional `P.S.` note below the signature.

3. **Bloom Whispers (`bloomWhispers`)**
   - An array of **5** short messages—one for each lily bloom and bud in the bouquet. Tapping a lily reveals its whisper and releases a burst of petals.

4. **Our Song (`music`)**
   - Set `enabled: true` to show the music dock, or `enabled: false` to hide it.
   - Update `label`, `title`, and `artist` for the button text.
   - Paste **any Spotify URL** (track, album, or playlist—e.g. `https://open.spotify.com/track/...`) **or any YouTube URL** (`https://www.youtube.com/watch?v=...`, `https://youtu.be/...`, or `https://www.youtube.com/shorts/...`) into `url`. The player converts it to an embed automatically.

---

## Tuning the 3D Neon Bouquet (`src/scene.js`)

All primary 3D look-and-feel knobs are exported constants at the top of [`src/scene.js`](./src/scene.js):

| Constant | Default | What it controls |
| --- | --- | --- |
| `ROTATION_PERIOD_SECONDS` | `11` | Seconds for one full 360° turn (higher = slower, lower = faster). |
| `EXTRUDE_DEPTH` | `0.48` | Total 3D neon sign thickness along the Z-axis. |
| `EXTRUDE_LAYERS` | `10` | Number of stacked depth slices forming the neon extrusion sides. |
| `BLOOM_STRENGTH` | `0.92` | Intensity of the UnrealBloom neon glow halo. |
| `BLOOM_RADIUS` | `0.52` | Spread radius of the neon glow. |
| `BLOOM_THRESHOLD` | `0.2` | Luminance threshold above which glyphs emit bloom. |

> **Tip:** You can preview the classic 2D ASCII fallback at any time by adding `?fallback=2d` to the URL (it also activates automatically if WebGL is unavailable). Reduced-motion preferences (`prefers-reduced-motion: reduce`) are respected automatically.

---

## Local Development

Requires **Node.js 20+** (20.19+ or 22+).

```bash
# 1. Install dependencies
npm install

# 2. Start the Vite dev server (with live reload, including config.js edits)
npm run dev

# 3. Build the production bundle into ./dist
npm run build

# 4. Preview the production build locally at http://localhost:4173/for-you/
npm run preview
```

---

## Deploying to GitHub Pages (GitHub Actions)

This repository includes [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml), which automatically installs dependencies (`npm ci`), builds `./dist` (`npm run build`), and deploys to GitHub Pages on every push to `main` (and via manual **Run workflow** dispatch).

To enable GitHub Actions deployment in your repository:

1. Open your repository on GitHub and go to **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. Push to `main` (or trigger **Actions → Deploy to GitHub Pages → Run workflow**).

Once the workflow completes, the live site is published at **https://oldjoninn.github.io/for-you/**. Every future edit to [`config.js`](./config.js) on `main` rebuilds and updates the site automatically.
