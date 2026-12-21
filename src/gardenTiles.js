// ============================================================================
//  Small ASCII bouquets for the garden grid.
//  One shared model draws each tile in turn; glyphs are copied from a
//  pre-drawn atlas into the tile's pixels, which is much cheaper than
//  calling fillText for every cell of every tile.
// ============================================================================

import { createBouquetModel, BLOOM_DURATION } from './bouquetModel.js';
import { DENSITY_RAMP, ASCII_CONFIG } from './asciiRenderer.js';

const GLYPH_COUNT = DENSITY_RAMP.length;
const CELL_ASPECT = 0.72;

export function createGardenTiles() {
  const model = createBouquetModel();
  let atlas = null; // { cw, ch, masks: Uint8Array[] } for the current cell size
  const tileCache = new WeakMap(); // canvas -> { cols, rows, cw, ch, img, img32, gen }
  let layoutGen = 0;

  function invalidateSizes() {
    layoutGen += 1;
  }

  // white glyph masks at a whole number of device pixels per cell
  function buildAtlas(cw, ch) {
    if (atlas && atlas.cw === cw && atlas.ch === ch) {
      return atlas;
    }
    const canvas = document.createElement('canvas');
    canvas.width = cw * GLYPH_COUNT;
    canvas.height = ch;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const masks = [];
    if (ctx) {
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `${ASCII_CONFIG.fontWeight} ${Math.round(ch * 1.02)}px ${ASCII_CONFIG.fontFamily}`;
      for (let i = 0; i < GLYPH_COUNT; i += 1) {
        ctx.fillText(DENSITY_RAMP[i], (i + 0.5) * cw, ch * 0.54);
      }
      const data = ctx.getImageData(0, 0, canvas.width, ch).data;
      for (let i = 0; i < GLYPH_COUNT; i += 1) {
        const mask = new Uint8Array(cw * ch);
        for (let y = 0; y < ch; y += 1) {
          for (let x = 0; x < cw; x += 1) {
            mask[y * cw + x] = data[((y * canvas.width) + i * cw + x) * 4 + 3];
          }
        }
        masks.push(mask);
      }
    }
    atlas = { cw, ch, masks };
    return atlas;
  }

  // sizes the canvas to its box and returns its cached grid + reusable ImageData
  function fit(canvas, ctx) {
    const cached = tileCache.get(canvas);
    if (cached && cached.gen === layoutGen && canvas.width === cached.cols * cached.cw && canvas.height === cached.rows * cached.ch) {
      return cached;
    }
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 8 || rect.height < 8) {
      return null;
    }
    const dpr = Math.min(window.devicePixelRatio || 1, ASCII_CONFIG.maxDpr);
    const cw = dpr >= 1.5 ? 5 : 4;
    const ch = Math.round(cw / CELL_ASPECT);
    const cols = Math.max(16, Math.floor((rect.width * dpr) / cw));
    const rows = Math.max(16, Math.floor((rect.height * dpr) / ch));
    const width = cols * cw;
    const height = rows * ch;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const img = cached && cached.img && cached.img.width === width && cached.img.height === height
      ? cached.img
      : ctx.createImageData(width, height);
    const img32 = new Uint32Array(img.data.buffer, img.data.byteOffset, width * height);
    const entry = { cols, rows, cw, ch, img, img32, gen: layoutGen };
    tileCache.set(canvas, entry);
    return entry;
  }

  // draws one bouquet into a tile canvas
  //   flower, palette   what to draw (flower 'none' is the empty wrap)
  //   rotationY         the slow turn
  //   shadow            draws a dark monochrome silhouette without the envelope
  function draw(canvas, { flower, palette, rotationY = 0, bloomT = BLOOM_DURATION, shadow = false } = {}) {
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }
    const grid = fit(canvas, ctx);
    if (!grid) {
      return;
    }
    const { cols, rows, cw, ch, img, img32 } = grid;
    const { masks } = buildAtlas(cw, ch);
    if (!masks.length) {
      return;
    }

    model.render(null, null, cols, rows, {
      t: bloomT,
      flower,
      palette,
      rotationY,
      cellAspect: CELL_ASPECT,
      zoom: 1.2,
      panY: 0.03,
      envelope: !shadow,
    });
    const src = model.getColorData();

    const width = cols * cw;
    img32.fill(0);
    const out = img.data;

    for (let cy = 0; cy < rows; cy += 1) {
      for (let cx = 0; cx < cols; cx += 1) {
        const s = (cy * cols + cx) * 4;
        const a = src[s + 3];
        if (a === 0) {
          continue;
        }
        const r0 = src[s] / 255;
        const g0 = src[s + 1] / 255;
        const b0 = src[s + 2] / 255;
        // same glyph choice and color lift as the main renderer
        const luma = 0.299 * r0 + 0.587 * g0 + 0.114 * b0;
        const maxChan = Math.max(r0, g0, b0);
        const shade = Math.min(1, luma * 0.38 + maxChan * 0.62);
        const density = shade * (1.06 - 0.06 * shade);
        const glyph = Math.max(1, Math.min(15, Math.round(1 + density * 14)));
        const mask = masks[glyph];
        let rr;
        let gg;
        let bb;
        if (shadow) {
          const lum = Math.pow(shade, 0.85);
          rr = Math.round(34 + lum * 68);
          gg = Math.round(28 + lum * 54);
          bb = Math.round(52 + lum * 102);
        } else {
          rr = Math.min(255, r0 * (1.3 - 0.06 * r0) * 255);
          gg = Math.min(255, g0 * (1.3 - 0.06 * g0) * 255);
          bb = Math.min(255, b0 * (1.3 - 0.06 * b0) * 255);
        }

        const ox = cx * cw;
        const oy = cy * ch;
        for (let y = 0; y < ch; y += 1) {
          let o = ((oy + y) * width + ox) * 4;
          const m = y * cw;
          for (let x = 0; x < cw; x += 1, o += 4) {
            const ma = mask[m + x];
            if (ma) {
              out[o] = rr;
              out[o + 1] = gg;
              out[o + 2] = bb;
              out[o + 3] = ma;
            }
          }
        }
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  return { draw, invalidateSizes };
}
