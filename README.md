# For You — Pink Oriental Lilies

A small, static web keepsake: an interactive ASCII bouquet of pink oriental lilies wrapped in violet paper, with a wax-sealed envelope tucked into the ribbon that opens into a letter—plus secret whispers on every bloom and an optional music player.

**Live site:** https://oldjoninn.github.io/for-you/

No build step or backend required. Everything you want to personalize lives in [`config.js`](./config.js).

---

## Customizing Your Bouquet

Open [`config.js`](./config.js) and edit the fields inside `window.BOUQUET_CONFIG`:

1. **Page Title & Header**
   - `pageTitle`: Text shown in the browser tab.
   - `headerEyebrow`: Small label above the main heading.
   - `headerSubtitle`: Short line beneath the heading.
   - `recipient`, `sender`, `occasion`: Shown in the header/badge of the opened letter.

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

## Automatic Deployment with GitHub Pages

GitHub Pages is already enabled and live at **https://oldjoninn.github.io/for-you/**, publishing directly from the `main` branch (`/`).

Whenever you edit [`config.js`](./config.js) (even right in the GitHub web editor) and commit to `main`, GitHub Pages rebuilds and updates the live site automatically within ~1 minute (with `.nojekyll` ensuring static files are served as-is).

A manual [`Deploy to GitHub Pages`](./.github/workflows/deploy.yml) (`workflow_dispatch`) workflow is also included if you ever choose to switch **Settings → Pages → Source** to **GitHub Actions**.

---

## Previewing Locally

Serve the repository folder with any static HTTP server:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000` in your browser.
