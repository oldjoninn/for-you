# For You — Pink Oriental Lilies

A small, static web keepsake: an interactive ASCII bouquet of pink oriental lilies wrapped in violet paper, with a wax-sealed envelope tucked into the ribbon that opens into a letter—plus secret whispers on every bloom and an optional music player.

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

This repository includes [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml), which deploys the site automatically whenever you push to `main` (or trigger it manually from the **Actions** tab).

### One-Time Repository Setup

1. Push this repository to GitHub on the `main` branch.
2. In your repository on GitHub, go to **Settings → Pages**.
3. Under **Build and deployment**, set **Source** to **GitHub Actions**.
4. Wait ~1 minute for the **Deploy to GitHub Pages** workflow to finish; your live URL will appear under **Settings → Pages** and in the workflow run summary.

---

## Previewing Locally

Serve the repository folder with any static HTTP server:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000` in your browser.
