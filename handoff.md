# Handoff: for-you

Written 2026-12-20 for whoever picks this up next, whether that's you or an agent in another editor.

## What this is

A personal gift website: a garden of 3D bouquets drawn in colored ASCII characters with WebGL. Each bouquet blooms, can be turned and zoomed, and holds a paged letter. Each one stays locked (an empty wrap with a countdown) until its date.

- Repo: `oldjoninn/for-you` (**public**)
- Live: https://oldjoninn.github.io/for-you/
- Deploys automatically to GitHub Pages on every push to `main` (`.github/workflows/deploy.yml`)
- `main` is at `e1c53c7` (merge of PR #10). All work below is merged and deployed.

## Rules to keep following

These are the owner's standing preferences from earlier sessions:

1. **The owner writes every letter and whisper and picks every song.** Don't write letter content or choose music. Placeholder text ("… goes here.") is fine as scaffolding.
2. **The README stays impersonal.** It describes only the build components: no flower names, occasions, recipient or anything personal.
3. **Don't add or change flowers unless asked.** The owner once pushed back hard on unrequested flowers ("DONT MAKE THE FLOWERS FOR THE MONTHSARY"), then later asked for the birth-month ones. Ask first.
4. **Commits and merges go under the owner's name.** The author is `Ralph Crisostomo <77477815+oldjoninn@users.noreply.github.com>`. PRs are opened and merged from the owner's GitHub account.
5. The owner likes being asked questions before big features ("grill me"). For small fixes, just do them.

## Stack and layout

Plain JS modules, no framework. Vite 8 is the only dependency. Node 20.19+ or 22+.

| Path | What it is |
|---|---|
| `config.js` | **All content.** A plain (non-module) script that sets `window.BOUQUET_CONFIG`. It's copied byte-for-byte into `dist/`, so it can be edited on GitHub directly |
| `index.html` | Markup: start page, canvas, corner icons, arrows, bottom bar, music dock, grid dialog, letter dialog |
| `styles.css` | All styling. Tokens in `:root`; breakpoints at 760px, landscape (≤500px tall), reduced motion, print |
| `src/main.js` | App logic (~3k lines): start page, date locks, midnight check, render loop, input, whispers, letter, music, grid, saved progress, reply, print, .ics |
| `src/garden.js` | Pure data, no DOM. `buildGarden()` (generated monthsaries, overrides by id, `hidden`, date sort), `parseDate`, `isOpenAt`, `validateConfig`. Imported by both the page and `vite.config.js` |
| `src/bouquetModel.js` | 3D parametric meshes and a CPU rasterizer with a per-cell Z-buffer. Exports `FLOWERS`, `PALETTES`, `DEFAULT_PALETTE`, `BLOOM_DURATION=8`, `ID`, etc. Flower heads are pluggable via `HEAD_RENDERERS` and `FLOWER_TRAITS` |
| `src/asciiRenderer.js` | WebGL glyph shader, star field and ripples. Canvas2D fallback with `?renderer=2d` |
| `src/gardenTiles.js` | Cheap small renders for the grid tiles |
| `vite.config.js` | `base: '/for-you/'`. Plugin that serves and copies `config.js`, fills the title and OG meta tags, and **validates config.js** (build fails on errors) |
| `scripts/deploy-gh-pages.mjs` | Manual deploy to a `gh-pages` branch (not normally used) |
| `public/og-image.png` | Link preview image (1200×630) |
| `reports/`, `research_notes/` | Local-only research output, excluded via `.git/info/exclude`. **Never commit them** |

The README has the full technical write-up (rendering pipeline, config schema, URL options).

## Running

```bash
npm install
```

```bash
npm run dev
```

```bash
npm run build && npm run preview
```

The preview runs at http://localhost:4173/for-you/.

- `vite preview` serves `dist/`, so **rebuild after every change** before testing in the preview.
- URL options:
  - `?preview=1` opens every bouquet early and saves no progress
  - `?bouquet=<id>` starts on that bouquet
  - `?autoplay=1` skips the start page
  - `?renderer=2d` forces the Canvas2D renderer
  - `?og=1` shows the still frame for the link preview; locks still apply
  - `?debug=1` exposes `window.__BOUQUET__` (always on in dev)
- Testing has been done with Playwright: `require('playwright')`, `devices['iPhone 13']`, `context.clock.install({ time })` to fake dates, and `?debug=1` with `window.__BOUQUET__.getState()`, `setBloomTime(t)`, `setRotation()` and `refreshClock()`. There's no test suite in the repo.

## How content works (config.js)

- **Shared fields:** `pageTitle`, `headerEyebrow`, `headerSubtitle`, `recipient`, `sender`.
- **`monthsaries: { since: "2026-09-06", count: 12 }`** generates `monthsary-1` … `monthsary-12` on the 6th of each month, through 2027-09-06.
  - Each one gets an occasion, heading, date, letter date and a birth flower where a model exists: Jan carnation, Mar narcissus, Oct cosmos, Nov chrysanthemum, Dec narcissus. Other months get `"none"`, an empty wrap with only the ribbon.
  - A bouquet in `bouquets` with the same `id` is merged over the generated one.
- **`reply: { endpoint: "", label }`** is an optional "send a heart" button. It stays hidden until `endpoint` is an `https://` ntfy topic or Formspree form. It's a no-cors POST, remembered per bouquet.
- **`bouquets: [...]`** can be in any order; they're sorted by `opensOn`.
  - Fields: `id`, `occasion`, `heading`, `opensOn` (`YYYY-MM-DD`; omit for always open), `hidden`, `flower`, `palette`, `letter` (`date`, `greeting`, `pages` as a list of pages of paragraphs, `closing`, `signature`, `postscript`, `photo`), `bloomWhispers` (5), `budWhisper`, `allWhispersFound`, `music` (`enabled`, `label`, `title`, `artist`, Spotify or YouTube `url`).
- **Build checks:**
  - These fail the deploy: syntax errors (reported with a line number), impossible dates, unknown flower or palette, duplicate ids.
  - These only warn: bouquets that are open, or open within 14 days, and still contain "goes here" or have an empty letter.

## Current content status (as of 2026-12-20)

| Bouquet | Opens | Flower | Letter | Notes |
|---|---|---|---|---|
| monthsary-1 | 2026-10-06 | cosmos | placeholder | **already open** |
| monthsary-2 | 2026-11-06 | chrysanthemum | placeholder | **already open** |
| monthsary-3 | 2026-12-06 | narcissus | placeholder | **already open** |
| christmas | 2026-12-25 | poinsettia | placeholder | opens in 5 days |
| birthday | 2027-01-04 | lily | written (4 paragraphs) | music set (From The Start, Laufey) |
| monthsary-4 | 2027-01-06 | carnation | placeholder | |
| monthsary-5 | 2027-02-06 | none | generated placeholder | generated, no written entry |
| valentines | 2027-02-14 | peony | placeholder | |
| monthsary-6 | 2027-03-06 | narcissus | generated placeholder | generated; has a flower but no whispers |
| monthsary-7 … 12 | Apr–Sep 2027 | none | generated placeholder | generated |

Everything marked placeholder is waiting on the owner. `npm run build` lists which ones are urgent.

## What was built, by PR

All PRs are in `oldjoninn/for-you` and merged into `main`.

- **#1–#4** (earlier sessions): rebuilt as a blooming ASCII lily bouquet, tap-to-bloom intro, 360° swipe, space background, zoom, filler flowers, butterflies, paged letters, OG preview, reduced-motion fixes.
- **#5:** cleanup audit. AI-sounding copy and comments rewritten, unused `bouquet.js` dropped.
- **#6:** design pass. Page chrome rebuilt around the bouquet, a paper letter, a type scale and tokens.
- **#7:** the garden. Multiple dated bouquets, prev/next arrows, back-to-start, fixed bloom animation on "Tap to bloom", date locks.
- **#8:** poinsettia and peony models, per-occasion palettes, empty-wrap locked state, monthsaries 1–4, home and grid icons, the garden grid.
- **#9:** birth flowers for monthsaries 1–4 (cosmos, chrysanthemum, narcissus, carnation) with matching palettes; impersonal README rewrite.
- **#10** (latest):
  - **Locks:** midnight unlock while the page is open; bad dates stay locked; `?og=1` no longer unlocks.
  - **Privacy and safety:** noindex; build-time config validation; the debug handle gated behind `?debug=1`.
  - **Garden growth:** generated monthsaries and `hidden`; countdowns and years; days-together and next-opening lines on the start page; "More is growing" and an `.ics` calendar download in the grid.
  - **Saved progress:** localStorage progress (`for-you-garden-v1`: found whispers, seen bouquets, hearts sent); "new" marks; "Bloom again" keeps found whispers.
  - **Letter and music:** optional reply button; "Keep a copy" print; open-in-Spotify/YouTube link.
  - **Battery and layout:** auto-turn stops after two turns; the loop rests after 90 s idle; landscape layout.
  - **Accessibility:** keyboard buttons for the hidden messages; dynamic canvas label.
  - **Small fixes:** taps ignored mid-switch; home resets the view.

## Known gaps and ideas not done

- **Letters and music:** owner's job (see the table above). monthsary-1 to 3 are live with placeholder text right now.
- **Reply button:** needs the owner to set `reply.endpoint` (e.g. a long random ntfy.sh topic plus the ntfy app).
- **No birth-flower models for Feb and Apr–Sep.** Those monthsaries are empty wraps unless given an existing `flower`. Building new flowers means adding a head renderer in `bouquetModel.js` (see `HEAD_RENDERERS`, `FLOWER_TRAITS`, `PALETTES`, `PETAL_TINTS`); ask the owner first.
- **No real encryption.** The repo is public, so every letter is readable in `config.js` and the git history no matter the lock. Time-lock encryption (drand/tlock) was considered and skipped: it couldn't be tested, it would change the writing workflow, and history is already public. If privacy matters, the realistic path is a private repo with a separate public deploy, or encrypting letters before committing.
- The research report with the full list of ideas is at `reports/Garden site missing features.md` (local only; it won't exist in a fresh clone).

## Gotchas

- `config.js` must stay a plain script (not a module): the build copies it unchanged and the page reads `window.BOUQUET_CONFIG`.
- `src/garden.js` runs in both Node (vite config) and the browser, so keep it DOM-free.
- Bouquets open at local midnight by the **viewer's** clock.
- Every flower type reuses the same 7 head slots and IDs (`ID.LILY_BASE` + 0..6, 5 front whispers), so whispers work for any flower.
- Locked bouquets stop the bloom at `t = 3.3` (wrap and ribbon done, before the envelope at 6.4).
- On a first visit, every bouquet already open counts as "seen", so "new" marks only bouquets that opened since the last visit.
- The CI build passes with warnings; only errors fail it.
