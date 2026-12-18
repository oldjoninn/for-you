import * as THREE from 'three';

const FONT_STACK =
  '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

/**
 * Collects every unique printable character from bouquetRows, envelopeFrames,
 * and optional extra ASCII lines (such as the 3D rising mini-letter card).
 *
 * @param {object} art - window.BOUQUET_ART structure
 * @param {string[]} [extraLines=[]]
 * @returns {string[]}
 */
export function collectGlyphChars(art, extraLines = []) {
  const seen = new Set();
  const addLine = (line) => {
    if (!line) return;
    for (const ch of Array.from(line)) {
      if (ch !== ' ' && ch !== '\t' && ch !== '\n' && ch !== '\r') {
        seen.add(ch);
      }
    }
  };

  if (art && Array.isArray(art.bouquetRows)) {
    for (const row of art.bouquetRows) {
      addLine(row.chars);
    }
  }

  if (art && Array.isArray(art.envelopeFrames)) {
    for (const frame of art.envelopeFrames) {
      for (const row of frame) {
        addLine(row.chars);
      }
    }
  }

  for (const line of extraLines) {
    addLine(line);
  }

  return Array.from(seen);
}

/**
 * Builds a high-DPI monospace Canvas2D sprite atlas with neon glass tube glow.
 * Renders immediately so startup never blocks, then re-bakes cleanly once
 * document.fonts finishes loading JetBrains Mono.
 *
 * @param {Iterable<string>} chars
 * @returns {{
 *   texture: THREE.CanvasTexture,
 *   uvMap: Map<string, [number, number, number, number]>,
 *   cellCountX: number,
 *   cellCountY: number,
 *   dispose: () => void
 * }}
 */
export function createGlyphAtlas(chars) {
  const uniqueChars = [];
  const seen = new Set();

  for (const ch of chars || []) {
    if (typeof ch !== 'string' || ch.length === 0) continue;
    if (ch === ' ' || ch === '\n' || ch === '\r' || ch === '\t') continue;
    if (!seen.has(ch)) {
      seen.add(ch);
      uniqueChars.push(ch);
    }
  }

  // Reserve cell 0 as a clean transparent empty cell for hidden/space slots.
  const totalSlots = Math.max(2, uniqueChars.length + 1);

  // Cell proportions match monospace grid step aspect (0.128 / 0.240 = 0.5333)
  // with generous internal padding so neon tube glow never bleeds across cells.
  let cellWidth = 128;
  let cellHeight = 240;

  // Choose near-square atlas grid for optimal GPU texture cache & mipmaps.
  const cellAspect = cellHeight / cellWidth;
  const cellCountX = Math.max(2, Math.ceil(Math.sqrt(totalSlots * cellAspect)));
  const cellCountY = Math.max(1, Math.ceil(totalSlots / cellCountX));

  // Keep total atlas comfortably within mobile GPU texture limits (<= 2048px).
  const maxAtlasDim = 2048;
  const rawW = cellCountX * cellWidth;
  const rawH = cellCountY * cellHeight;
  if (rawW > maxAtlasDim || rawH > maxAtlasDim) {
    const downscale = Math.min(maxAtlasDim / rawW, maxAtlasDim / rawH);
    cellWidth = Math.max(48, Math.floor(cellWidth * downscale));
    cellHeight = Math.max(90, Math.floor(cellHeight * downscale));
  }

  const atlasWidth = cellCountX * cellWidth;
  const atlasHeight = cellCountY * cellHeight;

  const canvas = document.createElement('canvas');
  canvas.width = atlasWidth;
  canvas.height = atlasHeight;
  const ctx = canvas.getContext('2d', { alpha: true });

  const uvMap = new Map();
  const insetU = 0.5 / atlasWidth;
  const insetV = 0.5 / atlasHeight;

  // Map blank space to cell 0
  uvMap.set(' ', [
    insetU,
    1.0 - cellHeight / atlasHeight + insetV,
    cellWidth / atlasWidth - 2 * insetU,
    cellHeight / atlasHeight - 2 * insetV,
  ]);

  for (let i = 0; i < uniqueChars.length; i++) {
    const slot = i + 1;
    const gx = slot % cellCountX;
    const gy = Math.floor(slot / cellCountX);

    const px0 = gx * cellWidth;
    const py0 = gy * cellHeight;
    const py1 = py0 + cellHeight;

    // Three.js CanvasTexture has flipY = true, so canvas top (y=0) maps to v=1.
    const u0 = px0 / atlasWidth + insetU;
    const uScale = cellWidth / atlasWidth - 2 * insetU;
    const v0 = 1.0 - py1 / atlasHeight + insetV;
    const vScale = cellHeight / atlasHeight - 2 * insetV;

    uvMap.set(uniqueChars[i], [u0, v0, uScale, vScale]);
  }

  const bake = () => {
    if (!ctx) return;
    ctx.clearRect(0, 0, atlasWidth, atlasHeight);

    const baseFontSize = Math.round(cellHeight * 0.68);
    const maxGlyphWidth = cellWidth * 0.82;
    const outerBlur = Math.max(4, Math.round(cellWidth * 0.065));
    const midBlur = Math.max(2, Math.round(cellWidth * 0.028));
    const tubeStroke = Math.max(1.2, cellWidth * 0.021);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    for (let i = 0; i < uniqueChars.length; i++) {
      const ch = uniqueChars[i];
      const slot = i + 1;
      const gx = slot % cellCountX;
      const gy = Math.floor(slot / cellCountX);

      const x0 = gx * cellWidth;
      const y0 = gy * cellHeight;
      const cx = x0 + cellWidth * 0.5;
      const cy = y0 + cellHeight * 0.51;

      ctx.save();
      ctx.beginPath();
      ctx.rect(x0 + 1, y0 + 1, cellWidth - 2, cellHeight - 2);
      ctx.clip();

      let fontSize = baseFontSize;
      ctx.font = `500 ${fontSize}px ${FONT_STACK}`;
      const measured = ctx.measureText(ch).width;
      if (measured > maxGlyphWidth && measured > 0) {
        fontSize = Math.max(24, Math.floor(fontSize * (maxGlyphWidth / measured)));
        ctx.font = `500 ${fontSize}px ${FONT_STACK}`;
      }

      // Pass 1: Tight outer neon tube aura
      ctx.shadowColor = 'rgba(255, 255, 255, 0.55)';
      ctx.shadowBlur = outerBlur;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.fillText(ch, cx, cy);

      // Pass 2: Crisp glowing glass tube stroke
      ctx.shadowColor = 'rgba(255, 255, 255, 0.88)';
      ctx.shadowBlur = midBlur;
      ctx.lineWidth = tubeStroke;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.strokeText(ch, cx, cy);

      // Pass 3: Razor-sharp incandescent neon core
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(ch, cx, cy);

      ctx.restore();
    }
  };

  // Immediate synchronous render so first WebGL frame never waits on web fonts.
  bake();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.flipY = true;
  texture.needsUpdate = true;

  let disposed = false;
  const handleFontRefresh = () => {
    if (disposed) return;
    bake();
    texture.needsUpdate = true;
  };

  const fontSet = typeof document !== 'undefined' ? document.fonts : null;
  if (fontSet) {
    if (fontSet.ready && typeof fontSet.ready.then === 'function') {
      fontSet.ready.then(handleFontRefresh).catch(() => {});
    }
    if (typeof fontSet.addEventListener === 'function') {
      fontSet.addEventListener('loadingdone', handleFontRefresh);
    }
  }

  return {
    texture,
    uvMap,
    cellCountX,
    cellCountY,
    dispose() {
      if (disposed) return;
      disposed = true;
      if (fontSet && typeof fontSet.removeEventListener === 'function') {
        fontSet.removeEventListener('loadingdone', handleFontRefresh);
      }
      texture.dispose();
      canvas.width = 0;
      canvas.height = 0;
    },
  };
}
