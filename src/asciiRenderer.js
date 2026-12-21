/**
 * ASCII renderer for the bouquet.
 *
 * Turns the `cols x rows` RGBA color buffer drawn by `bouquetModel.js` into
 * colored monospace characters over a transparent canvas, plus the stars,
 * stardust and tap ripples.
 *
 * - WebGL2 / WebGL1: one fullscreen-triangle draw call that samples a
 *   JetBrains Mono glyph atlas baked at 2x physical resolution. The ripple
 *   loop is skipped while no ripple is active (`uHasRipples`).
 * - Canvas2D fallback with the same density ramp, colors, tap ripples and
 *   hover shimmer. Used when WebGL is unavailable or with `?renderer=2d`.
 */

// 16-level shading ramp ordered by ink density.
// Index 0 is empty space; drawn cells map luminance to indices 1..15, so even
// the dark freckles and the deep purple folds get a visible character.
export const DENSITY_RAMP = ' .,:;-~=+*xo%#&@';

// Renderer constants (mentioned in README.md).
export const ASCII_CONFIG = {
  fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
  fontWeight: 500,
  desktopCols: 304,       // ~280-310 total cols -> ~130-160 cols on bouquet at 1280x800
  mobileCols: 140,        // ~130-145 total cols at 375px mobile (5.3px physical @2x)
  minCols: 112,
  maxCols: 340,
  minRows: 72,
  targetCellAspect: 0.72, // cellWidth / cellHeight (~137 rows on 1280x800, ~218 on 375x812)
  maxDpr: 2,
  rippleDuration: 1.15,   // seconds (~1.1s scatter + elastic re-form)
  reducedRippleDuration: 0.45,
  hoverRadius: 4.4,       // Gaussian sigma in normalized 100-row units
  idleShimmerAmount: 0.055,
};

const GLYPH_COUNT = DENSITY_RAMP.length; // 16
// how much the dark veil behind bouquet cells hides the nebula
const BOUQUET_BACKING = 0.5;
const MAX_RIPPLES = 8;

const VERT_SRC = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAG_SRC = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

varying vec2 vUv;

uniform sampler2D uColorTex;
uniform sampler2D uGlyphTex;
uniform vec2 uGrid;        // (cols, rows)
uniform vec2 uAtlasTile;   // (tileW, tileH) in atlas texels
uniform float uCellAspect; // cellW / cellH
uniform float uTime;
uniform float uDustScroll; // monotonically integrated upward row offset
uniform float uReducedMotion;
uniform float uHasRipples; // 0.0 when no ripple active (skips loop completely)
uniform float uCelebrate;  // 0.0..1.0 celebration shower boost when all 5 whispers are found
uniform vec3 uHover;       // (cellX, cellY, strength 0..1)
uniform vec4 uRipples[8];  // (cellX, cellY, ageSec, durationSec)
uniform float uStarShift;  // star field drift in cells so space turns slowly with the bouquet
uniform float uBacking;    // dark veil behind bouquet cells so glyphs stay readable over the nebula
uniform float uShadow;     // 1.0 draws a dark monochrome silhouette (matching locked grid tiles)

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

float sampleGlyph1Tap(float glyphIdx, vec2 localUv) {
  // Clamp strictly inside this tile's texel centers so adjacent glyphs
  // in the horizontal strip can never bleed across cell boundaries.
  vec2 halfTexel = 0.5 / uAtlasTile;
  vec2 clamped = clamp(localUv, halfTexel, 1.0 - halfTexel);
  vec2 uv = vec2((glyphIdx + clamped.x) * (1.0 / 16.0), clamped.y);
  return texture2D(uGlyphTex, uv).a;
}

vec3 evalStardust(vec2 cell, vec2 localUv) {
  if (uReducedMotion > 0.5 || uTime <= 0.01) {
    return vec3(0.0);
  }

  float scrollY = floor(cell.y + uDustScroll);
  vec2 laneCell = vec2(cell.x, scrollY);
  float rnd = hash12(laneCell + vec2(11.3, 47.9));
  float threshold = mix(0.9955, 0.968, clamp(uCelebrate, 0.0, 1.0));

  if (rnd < threshold) {
    return vec3(0.0);
  }

  float sub = fract((rnd - threshold) / max(1.0 - threshold, 0.0001));
  vec2 props = hash22(laneCell + vec2(29.1, 73.7));
  float twinkle = 0.5 + 0.5 * sin(uTime * (2.2 + props.x * 2.6 + uCelebrate * 2.0) + props.y * 6.2831853);
  float fade = mix(0.24, 0.62, twinkle) + uCelebrate * 0.36;
  fade *= smoothstep(0.0, 0.35, sub);

  float gPick = props.x;
  float gIdx = 1.0; // '.'
  if (gPick > 0.92) {
    gIdx = 2.0; // ','
  } else if (gPick > 0.78) {
    gIdx = 9.0; // '*'
  } else if (gPick > 0.58) {
    gIdx = 8.0; // '+'
  } else if (gPick > 0.36) {
    gIdx = 3.0; // ':'
  }

  float alpha = sampleGlyph1Tap(gIdx, localUv);
  if (alpha < 0.03) {
    return vec3(0.0);
  }
  float mask = smoothstep(0.03, 0.60, alpha);

  vec3 dustCol = vec3(1.0, 0.72, 0.86); // blush pink
  if (props.y > 0.66) {
    dustCol = vec3(1.0, 0.86, 0.52); // warm gold
  } else if (props.y > 0.33) {
    dustCol = vec3(0.82, 0.71, 0.98); // soft lavender
  }

  return dustCol * mask * clamp(fade, 0.0, 1.0);
}

// sparse twinkling ascii stars fixed in space returns premultiplied rgba
vec4 evalStars(vec2 cell, vec2 localUv) {
  vec2 starCell = vec2(mod(floor(cell.x + uStarShift), uGrid.x), cell.y);
  float rnd = hash12(starCell + vec2(91.7, 13.1));
  if (rnd < 0.9925) {
    return vec4(0.0);
  }
  vec2 props = hash22(starCell + vec2(5.9, 61.3));
  float still = step(0.5, uReducedMotion) + step(abs(uTime), 0.01);
  float tw = 0.5 + 0.5 * sin(uTime * (0.7 + props.x * 1.9) + props.y * 6.2831853);
  float bright = still > 0.5 ? 0.62 : mix(0.28, 0.95, tw * tw);
  float big = (rnd - 0.9925) / 0.0075;

  float gIdx = 1.0; // '.'
  if (big > 0.93) {
    gIdx = 9.0; // '*'
  } else if (big > 0.80) {
    gIdx = 8.0; // '+'
  } else if (big > 0.55) {
    gIdx = 2.0; // ','
  }
  float alpha = sampleGlyph1Tap(gIdx, localUv);
  if (alpha < 0.03) {
    return vec4(0.0);
  }
  float mask = smoothstep(0.03, 0.60, alpha) * bright;

  vec3 starCol = vec3(0.93, 0.90, 1.0); // cool white
  if (props.y > 0.72) {
    starCol = vec3(0.80, 0.62, 1.0); // violet
  } else if (props.y > 0.52) {
    starCol = vec3(1.0, 0.70, 0.90); // pink
  }
  return vec4(starCol * mask, mask);
}

void main() {
  // Top-down UV matching Canvas2D coordinate space (0,0 = top-left).
  vec2 screenUv = vec2(vUv.x, 1.0 - vUv.y);
  vec2 gridPos = screenUv * uGrid;
  vec2 cell = floor(gridPos);
  vec2 localUv = fract(gridPos);

  vec2 srcCell = cell;
  float rippleSparkle = 0.0;
  float rippleGlyphShift = 0.0;

  // Normalize visual effect distances against a 100-row baseline so ripples and
  // hover shimmer keep the same physical flower-relative scale on any grid density.
  float gridScale = max(uGrid.y, 54.0) * 0.01;
  float invGridScale = 1.0 / gridScale;

  // 1. Tap scatter, expanding ripple and elastic re-form wave
  //    (skipped entirely when no ripple is active).
  if (uHasRipples > 0.5) {
    vec2 cellOffset = vec2(0.0);
    for (int i = 0; i < 8; i++) {
      vec4 rip = uRipples[i];
      float dur = rip.w;
      if (dur > 0.0) {
        float age = rip.z;
        if (age >= 0.0 && age < dur) {
          vec2 dVis = vec2((cell.x + 0.5 - rip.x) * uCellAspect, (cell.y + 0.5 - rip.y)) * invGridScale;
          float dist = length(dVis);
          if (dist < 24.0) {
            float delay = dist * 0.015;
            float span = max(0.18, dur - delay);
            float lp = clamp((age - delay) / span, 0.0, 1.0);
            if (lp > 0.0 && lp < 1.0) {
              float spatial = exp(-(dist * dist) / (2.0 * 8.6 * 8.6));
              // Fast outward burst, then a small elastic overshoot, at rest by lp=1.
              float env = sin(lp * 6.7544242) * pow(1.0 - lp, 2.0) * exp(-lp * 1.25) * 2.15;
              vec2 dir = dist > 0.001 ? (dVis / dist) : vec2(0.0);
              vec2 jitter = (hash22(cell + vec2(float(i) * 19.7, 5.3)) - 0.5) * 2.0;
              float motionScale = mix(1.0, 0.14, uReducedMotion);

              vec2 dispVis = (dir * 2.6 + jitter * 2.5 * (1.0 - uReducedMotion)) * env * spatial * motionScale * gridScale;
              cellOffset += vec2(dispVis.x / max(uCellAspect, 0.1), dispVis.y);

              float ringRadius = age * 19.5;
              float ring = exp(-pow(dist - ringRadius, 2.0) * 0.20) * (1.0 - age / dur) * spatial;
              float twSign = (hash12(cell + vec2(float(i) * 7.1, 2.3)) - 0.5) * 2.0;
              rippleSparkle += ring * 0.78 + abs(env) * spatial * 0.22 * motionScale;
              rippleGlyphShift += env * spatial * twSign * 3.2 * (1.0 - uReducedMotion);
            }
          }
        }
      }
    }
    srcCell = floor(cell - cellOffset + 0.5);
  }

  vec4 src = vec4(0.0);
  if (srcCell.x >= 0.0 && srcCell.y >= 0.0 && srcCell.x < uGrid.x && srcCell.y < uGrid.y) {
    src = texture2D(uColorTex, (srcCell + 0.5) / uGrid);
  }
  if (src.a < 0.04) {
    // empty space is transparent so the css nebula shows through behind stars and dust
    vec3 dust = evalStardust(cell, localUv);
    vec4 star = evalStars(cell, localUv);
    vec3 rgb = min(dust + star.rgb, vec3(1.0));
    float a = max(max(dust.r, max(dust.g, dust.b)), star.a);
    gl_FragColor = vec4(rgb, a);
    return;
  }
  float backing = uBacking * src.a;

  // 2. Peak-weighted luminance (62% max channel) with a slight lift (~pow(0.95)),
  //    so the hot-pink petals land on * x o % #, rims and anthers on # & @,
  //    the freckles on . : ; and the deep purple folds on - = +.
  float recLuma = dot(src.rgb, vec3(0.299, 0.587, 0.114));
  float maxChan = max(src.r, max(src.g, src.b));
  float shade = clamp(mix(recLuma, maxChan, 0.62) * src.a, 0.0, 1.0);
  float density = shade * (1.06 - 0.06 * shade);

  float activeMotion = (1.0 - uReducedMotion) * step(0.0001, abs(uTime));
  float cellHash = (activeMotion > 0.5 || uHover.z > 0.001) ? hash12(srcCell) : 0.0;

  // 3. Hover shimmer near pointer.
  float hoverFalloff = 0.0;
  float hoverWave = 0.0;
  if (uHover.z > 0.001) {
    vec2 hVis = vec2((cell.x + 0.5 - uHover.x) * uCellAspect, (cell.y + 0.5 - uHover.y)) * invGridScale;
    float hDistSq = dot(hVis, hVis);
    if (hDistSq < 196.0) {
      hoverFalloff = exp(-hDistSq / (2.0 * 4.4 * 4.4)) * uHover.z;
      if (activeMotion > 0.5) {
        hoverWave = sin(uTime * 7.2 + cellHash * 6.2831853 + sqrt(hDistSq) * 0.85);
      }
    }
  }

  // 4. Idle shimmer (off under reduced motion or at time=0).
  float idleLift = 0.0;
  float highlightTwinkle = 0.0;
  if (activeMotion > 0.5) {
    float idleWave = sin(uTime * 2.0 + cellHash * 6.2831853 + srcCell.x * 0.075 - srcCell.y * 0.11);
    idleLift = idleWave * 0.055;
    if (shade >= 0.72) {
      highlightTwinkle = step(0.95, sin(uTime * 3.3 + cellHash * 53.7));
    }
  }

  // Map density to glyph index 1..15, nudged by shimmer and ripples.
  float glyphFloat = 1.0 + density * 14.0;
  glyphFloat += highlightTwinkle;
  glyphFloat += hoverWave * hoverFalloff * 1.15 * activeMotion;
  glyphFloat += rippleGlyphShift;
  float glyphIdx = clamp(floor(glyphFloat + 0.5), 1.0, 15.0);

  // 5. Sample the glyph mask from the 2x atlas with one LINEAR tap.
  float rawAlpha = sampleGlyph1Tap(glyphIdx, localUv);
  if (rawAlpha < 0.03) {
    gl_FragColor = vec4(0.0, 0.0, 0.0, backing);
    return;
  }

  // Stroke curve that brightens the glyph core while keeping a dark gap
  // around every character cell.
  float glyphMask = smoothstep(0.03, 0.60, rawAlpha);
  float strokeCore = smoothstep(0.50, 0.90, rawAlpha);

  // 6. Color boost (~pow(c,0.96)*1.24) that keeps saturation, with the stroke
  //    core lifted multiplicatively so bright cells don't wash out to white.
  //    In shadow mode (locked bouquets), render the same dark monochrome violet
  //    silhouette used in the garden grid tiles.
  vec3 col;
  if (uShadow > 0.5) {
    float lum = pow(shade, 0.85);
    vec3 shadowBase = vec3(34.0 / 255.0, 28.0 / 255.0, 52.0 / 255.0)
      + lum * vec3(68.0 / 255.0, 54.0 / 255.0, 102.0 / 255.0);
    float shadowGain = 1.0 + idleLift * 0.45 + hoverFalloff * 0.14 + rippleSparkle * 0.25;
    col = shadowBase * shadowGain * (1.0 + strokeCore * 0.08);
    if (rippleSparkle > 0.001) {
      col = mix(col, vec3(0.55, 0.46, 0.78), clamp(rippleSparkle * 0.28, 0.0, 0.36));
    }
  } else {
    vec3 vivid = src.rgb * (vec3(1.30) - vec3(0.06) * src.rgb);
    float hoverBright = hoverFalloff * (0.18 + 0.10 * (hoverWave * 0.5 + 0.5) * activeMotion);
    float totalGain = 1.0 + idleLift + hoverBright + rippleSparkle * 0.42;
    col = vivid * totalGain * (1.0 + strokeCore * 0.12);

    if (rippleSparkle > 0.001) {
      col = mix(col, vec3(1.0, 0.88, 0.95), clamp(rippleSparkle * 0.34, 0.0, 0.44));
    }
  }
  col = clamp(col, 0.0, 1.0);

  float cover = glyphMask * src.a;
  vec3 outRgb = col * cover;
  gl_FragColor = vec4(outRgb, 1.0 - (1.0 - cover) * (1.0 - backing));
}
`;

function nowSeconds() {
  return (typeof performance !== 'undefined' ? performance.now() : Date.now()) * 0.001;
}

function hash12JS(x, y) {
  let p3x = (x * 0.1031) % 1;
  let p3y = (y * 0.1031) % 1;
  let p3z = p3x;
  if (p3x < 0) p3x += 1;
  if (p3y < 0) p3y += 1;
  if (p3z < 0) p3z += 1;
  const d = p3x * (p3y + 33.33) + p3y * (p3z + 33.33) + p3z * (p3x + 33.33);
  p3x += d;
  p3y += d;
  p3z += d;
  const v = ((p3x + p3y) * p3z) % 1;
  return v < 0 ? v + 1 : v;
}

function hash22JS(x, y) {
  let p3x = (x * 0.1031) % 1;
  let p3y = (y * 0.1030) % 1;
  let p3z = (x * 0.0973) % 1;
  if (p3x < 0) p3x += 1;
  if (p3y < 0) p3y += 1;
  if (p3z < 0) p3z += 1;
  const d = p3x * (p3y + 33.33) + p3y * (p3z + 33.33) + p3z * (p3x + 33.33);
  p3x += d;
  p3y += d;
  p3z += d;
  let rx = ((p3x + p3y) * p3z) % 1;
  let ry = ((p3x + p3z) * p3y) % 1;
  if (rx < 0) rx += 1;
  if (ry < 0) ry += 1;
  return [rx, ry];
}

function shouldForceCanvas2D() {
  try {
    if (typeof window === 'undefined' || !window.location) return false;
    return new URLSearchParams(window.location.search).get('renderer') === '2d';
  } catch {
    return false;
  }
}

function computeGridDimensions(cssW, cssH) {
  const safeW = Math.max(160, cssW || 1280);
  const safeH = Math.max(160, cssH || 800);

  let desiredCols;
  if (safeW <= 375) {
    desiredCols = ASCII_CONFIG.mobileCols * (safeW / 375);
  } else if (safeW <= 1280) {
    const u = (safeW - 375) / (1280 - 375);
    desiredCols = ASCII_CONFIG.mobileCols + u * (ASCII_CONFIG.desktopCols - ASCII_CONFIG.mobileCols);
  } else {
    desiredCols = ASCII_CONFIG.desktopCols + (safeW - 1280) * 0.03;
  }

  const cols = Math.max(
    ASCII_CONFIG.minCols,
    Math.min(ASCII_CONFIG.maxCols, Math.round(desiredCols))
  );
  const cellW = safeW / cols;
  const idealCellH = cellW / ASCII_CONFIG.targetCellAspect;
  const rows = Math.max(ASCII_CONFIG.minRows, Math.round(safeH / idealCellH));
  const cellH = safeH / rows;
  const cellAspect = cellW / cellH;

  return { cols, rows, cellW, cellH, cellAspect };
}

function createGlyphAtlasCanvas(physCellW, physCellH) {
  // Bake each glyph into a 2x physical-resolution tile with the real cell
  // aspect ratio, so one GL_LINEAR tap stays sharp even at 4px cells.
  const physAspect = physCellW / Math.max(1, physCellH);
  const tileH = Math.max(12, Math.min(160, Math.round(physCellH * 2)));
  const tileW = Math.max(8, Math.min(96, Math.round(tileH * physAspect)));

  const atlas = document.createElement('canvas');
  atlas.width = tileW * GLYPH_COUNT;
  atlas.height = tileH;

  const ctx = atlas.getContext('2d', { alpha: true });
  ctx.clearRect(0, 0, atlas.width, atlas.height);

  // Leave ~14% empty margin around each character so neighbouring # and @
  // don't merge at small sizes.
  const maxByHeight = tileH * 0.86;
  const maxByWidth = (tileW * 0.85) / 0.60;
  const fontSize = Math.max(6, Math.round(Math.min(maxByHeight, maxByWidth)));

  ctx.font = `${ASCII_CONFIG.fontWeight} ${fontSize}px ${ASCII_CONFIG.fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';

  const centerY = tileH * 0.52;
  for (let i = 0; i < GLYPH_COUNT; i++) {
    const ch = DENSITY_RAMP[i];
    if (ch === ' ') continue;
    const cx = i * tileW + tileW * 0.5;
    ctx.fillText(ch, cx, centerY);
  }

  return { canvas: atlas, tileW, tileH };
}

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createProgram(gl, vertSrc, fragSrc) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vertSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }
  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  return program;
}

export function createAsciiRenderer(canvasEl, options = {}) {
  if (!canvasEl) {
    throw new Error('createAsciiRenderer requires a valid canvas element');
  }

  const isReducedMotion =
    typeof options.reducedMotion === 'function'
      ? options.reducedMotion
      : () => Boolean(options.reducedMotion);

  // Owned offscreen source canvases (exact cols x rows; 1 pixel = 1 ASCII cell).
  const colorCanvas = document.createElement('canvas');
  const idCanvas = document.createElement('canvas');
  const colorCtx = colorCanvas.getContext('2d', { willReadFrequently: true, alpha: true });
  const idCtx = idCanvas.getContext('2d', { willReadFrequently: true, alpha: true });
  colorCtx.imageSmoothingEnabled = false;
  idCtx.imageSmoothingEnabled = false;

  // Grid & viewport state.
  let cssW = 1280;
  let cssH = 800;
  let dpr = 1;
  let physW = 1280;
  let physH = 800;
  let cols = ASCII_CONFIG.desktopCols;
  let rows = 80;
  let cellW = cssW / cols;
  let cellH = cssH / rows;
  let cellAspect = cellW / cellH;

  // Rendering mode & contexts.
  let mode = 'canvas2d';
  let gl = null;
  let ctx2d = null;
  let contextLost = false;
  let disposed = false;

  // WebGL resources.
  let program = null;
  let vbo = null;
  let colorTex = null;
  let glyphTex = null;
  let colorTexW = 0;
  let colorTexH = 0;
  let directColorBytes = null;
  let directIdBytes = null;
  let directColorDirty = false;
  let atlasTileW = 16;
  let atlasTileH = 26;
  let atlasBuilt = false;
  let uniforms = null;

  // Interactive state: ripples & hover.
  const ripples = Array.from({ length: MAX_RIPPLES }, () => ({
    x: 0,
    y: 0,
    startSec: -100,
    duration: 0,
  }));
  const rippleUniformBuf = new Float32Array(MAX_RIPPLES * 4);

  let celebrateStartSec = -100;
  let celebrateDurationSec = 0;
  let dustScroll = 0;
  let starShift = 0;
  let shadowMode = false;
  // star column wraps so the field repeats seamlessly as the bouquet turns
  const starColumn = (cx) => {
    const span = Math.max(1, cols);
    const c = Math.floor(cx + starShift) % span;
    return c < 0 ? c + span : c;
  };

  const hover = {
    x: 0,
    y: 0,
    active: false,
    strength: 0,
    lastTickSec: nowSeconds(),
  };

  // Rolling FPS monitor.
  let fps = 60;
  let fpsFrameCount = 0;
  let fpsWindowStart = nowSeconds();

  function initWebGLResources() {
    if (!gl) return false;
    program = createProgram(gl, VERT_SRC, FRAG_SRC);
    if (!program) return false;

    const aPos = gl.getAttribLocation(program, 'aPos');
    if (aPos < 0) return false;
    vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW
    );
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    colorTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, colorTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    colorTexW = 0;
    colorTexH = 0;

    glyphTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, glyphTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    atlasBuilt = false;

    uniforms = {
      uColorTex: gl.getUniformLocation(program, 'uColorTex'),
      uGlyphTex: gl.getUniformLocation(program, 'uGlyphTex'),
      uGrid: gl.getUniformLocation(program, 'uGrid'),
      uAtlasTile: gl.getUniformLocation(program, 'uAtlasTile'),
      uCellAspect: gl.getUniformLocation(program, 'uCellAspect'),
      uTime: gl.getUniformLocation(program, 'uTime'),
      uDustScroll: gl.getUniformLocation(program, 'uDustScroll'),
      uStarShift: gl.getUniformLocation(program, 'uStarShift'),
      uBacking: gl.getUniformLocation(program, 'uBacking'),
      uShadow: gl.getUniformLocation(program, 'uShadow'),
      uReducedMotion: gl.getUniformLocation(program, 'uReducedMotion'),
      uHasRipples: gl.getUniformLocation(program, 'uHasRipples'),
      uCelebrate: gl.getUniformLocation(program, 'uCelebrate'),
      uHover: gl.getUniformLocation(program, 'uHover'),
      uRipples: gl.getUniformLocation(program, 'uRipples[0]'),
    };

    gl.useProgram(program);
    gl.uniform1i(uniforms.uColorTex, 0);
    gl.uniform1i(uniforms.uGlyphTex, 1);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.clearColor(0, 0, 0, 0);

    return true;
  }

  function rebuildGlyphAtlas() {
    if (disposed || !gl || contextLost || !glyphTex) return;
    const physCellW = physW / cols;
    const physCellH = physH / rows;
    const { canvas: atlasCanvas, tileW, tileH } = createGlyphAtlasCanvas(physCellW, physCellH);
    atlasTileW = tileW;
    atlasTileH = tileH;
    atlasBuilt = true;

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, glyphTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlasCanvas);
  }

  // Acquire WebGL2 -> WebGL1 -> Canvas2D automatically.
  if (!shouldForceCanvas2D()) {
    const glAttrs = {
      // transparent canvas lets the nebula backdrop show through empty space
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: Boolean(options.preserveDrawingBuffer),
      powerPreference: 'high-performance',
    };
    const gl2 = canvasEl.getContext('webgl2', glAttrs);
    if (gl2) {
      gl = gl2;
      mode = 'webgl2';
    } else {
      const gl1 =
        canvasEl.getContext('webgl', glAttrs) ||
        canvasEl.getContext('experimental-webgl', glAttrs);
      if (gl1) {
        gl = gl1;
        mode = 'webgl';
      }
    }

    if (gl && !initWebGLResources()) {
      gl = null;
      mode = 'canvas2d';
    }
  }

  if (!gl) {
    mode = 'canvas2d';
    ctx2d = canvasEl.getContext('2d', { alpha: true });
  }

  // Context loss resilience for WebGL.
  function handleContextLost(event) {
    event.preventDefault();
    contextLost = true;
  }

  function handleContextRestored() {
    if (disposed || !gl) return;
    contextLost = false;
    if (initWebGLResources()) {
      gl.viewport(0, 0, physW, physH);
      rebuildGlyphAtlas();
    }
  }

  if (gl) {
    canvasEl.addEventListener('webglcontextlost', handleContextLost, false);
    canvasEl.addEventListener('webglcontextrestored', handleContextRestored, false);
  }

  // Re-bake the glyph atlas automatically once JetBrains Mono finishes loading.
  function handleFontsLoaded() {
    if (disposed) return;
    rebuildGlyphAtlas();
  }

  if (typeof document !== 'undefined' && document.fonts) {
    if (document.fonts.ready && typeof document.fonts.ready.then === 'function') {
      document.fonts.ready.then(handleFontsLoaded).catch(() => {});
    }
    if (typeof document.fonts.addEventListener === 'function') {
      document.fonts.addEventListener('loadingdone', handleFontsLoaded);
    }
  }

  function getCanvasRect() {
    const rect = canvasEl.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) return rect;
    return {
      left: 0,
      top: 0,
      width: cssW,
      height: cssH,
    };
  }

  function resize() {
    if (disposed) {
      return { cols, rows, cellAspect };
    }

    const rect = canvasEl.getBoundingClientRect();
    const nextCssW = Math.max(
      160,
      Math.round(rect.width || canvasEl.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 1280) || 1280)
    );
    const nextCssH = Math.max(
      160,
      Math.round(rect.height || canvasEl.clientHeight || (typeof window !== 'undefined' ? window.innerHeight : 800) || 800)
    );
    const nextDpr = Math.min(
      (typeof window !== 'undefined' && window.devicePixelRatio) || 1,
      ASCII_CONFIG.maxDpr
    );

    const grid = computeGridDimensions(nextCssW, nextCssH);
    const nextPhysW = Math.max(1, Math.round(nextCssW * nextDpr));
    const nextPhysH = Math.max(1, Math.round(nextCssH * nextDpr));

    const physChanged = nextPhysW !== physW || nextPhysH !== physH || canvasEl.width !== nextPhysW || canvasEl.height !== nextPhysH;
    const gridChanged = grid.cols !== cols || grid.rows !== rows || colorCanvas.width !== grid.cols || colorCanvas.height !== grid.rows;

    cssW = nextCssW;
    cssH = nextCssH;
    dpr = nextDpr;
    physW = nextPhysW;
    physH = nextPhysH;
    cols = grid.cols;
    rows = grid.rows;
    cellW = grid.cellW;
    cellH = grid.cellH;
    cellAspect = grid.cellAspect;

    if (physChanged) {
      canvasEl.width = physW;
      canvasEl.height = physH;
    }

    if (gridChanged) {
      colorCanvas.width = cols;
      colorCanvas.height = rows;
      idCanvas.width = cols;
      idCanvas.height = rows;
      colorCtx.imageSmoothingEnabled = false;
      idCtx.imageSmoothingEnabled = false;
      colorTexW = 0;
      colorTexH = 0;
    }

    if (gl && !contextLost) {
      gl.viewport(0, 0, physW, physH);
      if (!atlasBuilt || physChanged || gridChanged) {
        rebuildGlyphAtlas();
      }
    }

    return { cols, rows, cellAspect };
  }

  function updateInteractiveState(wallNow, reduced = false, timeSeconds = 0) {
    const dt = Math.min(0.1, Math.max(0, wallNow - hover.lastTickSec));
    hover.lastTickSec = wallNow;
    const target = hover.active ? 1 : 0;
    const rate = hover.active ? 9.0 : 5.5;
    hover.strength += (target - hover.strength) * Math.min(1, dt * rate);
    if (Math.abs(hover.strength - target) < 0.002) {
      hover.strength = target;
    }

    if (!reduced && Math.abs(timeSeconds) > 0.0001) {
      const cel = getCelebrateLevel(wallNow, reduced);
      const gridScale = Math.max(rows, 54) * 0.01;
      dustScroll += dt * (3.4 + 2.4 * cel) * gridScale;
    }
  }

  function updateFps(wallNow) {
    fpsFrameCount += 1;
    const elapsed = wallNow - fpsWindowStart;
    if (elapsed >= 0.45) {
      const measured = fpsFrameCount / elapsed;
      fps = Math.round(fps * 0.35 + measured * 0.65);
      fpsFrameCount = 0;
      fpsWindowStart = wallNow;
    }
  }

  function getCelebrateLevel(wallNow, reduced) {
    if (reduced || celebrateDurationSec <= 0) {
      return 0;
    }
    const age = wallNow - celebrateStartSec;
    if (age < 0 || age >= celebrateDurationSec) {
      celebrateDurationSec = 0;
      return 0;
    }
    const p = age / celebrateDurationSec;
    return Math.sin(Math.min(1, 0.35 + p * 6.5) * Math.PI * 0.5) * Math.pow(1 - p, 1.35);
  }

  function drawWebGL(timeSeconds, wallNow, reduced) {
    if (!gl || contextLost || !program) return;

    gl.useProgram(program);

    // Upload the cols x rows bouquet color buffer (reallocate only on resize).
    // When setFrameBuffers() provides a raw Uint8Array, upload it directly
    // without touching a 2D canvas, and skip redundant uploads when unchanged.
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, colorTex);
    if (directColorBytes) {
      if (colorTexW !== cols || colorTexH !== rows) {
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, directColorBytes);
        colorTexW = cols;
        colorTexH = rows;
        directColorDirty = false;
      } else if (directColorDirty) {
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, cols, rows, gl.RGBA, gl.UNSIGNED_BYTE, directColorBytes);
        directColorDirty = false;
      }
    } else {
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
      if (colorTexW !== cols || colorTexH !== rows) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, colorCanvas);
        colorTexW = cols;
        colorTexH = rows;
      } else {
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, colorCanvas);
      }
    }

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, glyphTex);

    // Pack active ripple uniforms and detect idle state so the shader can skip the loop.
    let hasActiveRipple = false;
    for (let i = 0; i < MAX_RIPPLES; i++) {
      const r = ripples[i];
      const base = i * 4;
      const age = wallNow - r.startSec;
      if (r.duration > 0 && age >= 0 && age < r.duration) {
        hasActiveRipple = true;
        rippleUniformBuf[base] = r.x;
        rippleUniformBuf[base + 1] = r.y;
        rippleUniformBuf[base + 2] = age;
        rippleUniformBuf[base + 3] = r.duration;
      } else {
        r.duration = 0;
        rippleUniformBuf[base] = 0;
        rippleUniformBuf[base + 1] = 0;
        rippleUniformBuf[base + 2] = 0;
        rippleUniformBuf[base + 3] = 0;
      }
    }

    const celebrateLevel = getCelebrateLevel(wallNow, reduced);

    gl.uniform2f(uniforms.uGrid, cols, rows);
    gl.uniform2f(uniforms.uAtlasTile, atlasTileW, atlasTileH);
    gl.uniform1f(uniforms.uCellAspect, cellAspect);
    gl.uniform1f(uniforms.uTime, reduced ? 0 : timeSeconds);
    gl.uniform1f(uniforms.uDustScroll, dustScroll);
    gl.uniform1f(uniforms.uStarShift, starShift);
    gl.uniform1f(uniforms.uBacking, BOUQUET_BACKING);
    gl.uniform1f(uniforms.uShadow, shadowMode ? 1 : 0);
    gl.uniform1f(uniforms.uReducedMotion, reduced ? 1 : 0);
    gl.uniform1f(uniforms.uHasRipples, hasActiveRipple ? 1 : 0);
    gl.uniform1f(uniforms.uCelebrate, celebrateLevel);
    gl.uniform3f(uniforms.uHover, hover.x, hover.y, hover.strength);
    if (hasActiveRipple) {
      gl.uniform4fv(uniforms.uRipples, rippleUniformBuf);
    }

    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function drawCanvas2D(timeSeconds, wallNow, reduced) {
    if (!ctx2d) return;

    ctx2d.clearRect(0, 0, physW, physH);

    const data = directColorBytes || colorCtx.getImageData(0, 0, cols, rows).data;

    const physCellW = physW / cols;
    const physCellH = physH / rows;
    const fontSize = Math.max(
      4,
      Math.round(Math.min(physCellH * 0.86, (physCellW * 0.85) / 0.60))
    );

    ctx2d.font = `${ASCII_CONFIG.fontWeight} ${fontSize}px ${ASCII_CONFIG.fontFamily}`;
    ctx2d.textAlign = 'center';
    ctx2d.textBaseline = 'middle';

    // Gather currently active ripples once per frame.
    const activeRipples = [];
    for (let i = 0; i < MAX_RIPPLES; i++) {
      const r = ripples[i];
      const age = wallNow - r.startSec;
      if (r.duration > 0 && age >= 0 && age < r.duration) {
        activeRipples.push({ x: r.x, y: r.y, age, dur: r.duration, idx: i });
      } else {
        r.duration = 0;
      }
    }

    const t = reduced ? 0 : timeSeconds;
    const activeMotion = !reduced && Math.abs(t) > 0.0001 ? 1 : 0;
    const celebrateLevel = getCelebrateLevel(wallNow, reduced);
    const hoverActive = hover.strength > 0.001;
    const invAspect = 1 / Math.max(cellAspect, 0.1);
    const gridScale = Math.max(rows, 54) * 0.01;
    const invGridScale = 1 / gridScale;
    const reducedF = reduced ? 1 : 0;
    const motionScale = reduced ? 0.14 : 1.0;

    const dustThreshold = 0.9955 + (0.968 - 0.9955) * celebrateLevel;

    let lastColorKey = -1;

    for (let cy = 0; cy < rows; cy++) {
      const drawY = (cy + 0.52) * physCellH;
      const scrollY = Math.floor(cy + dustScroll);
      for (let cx = 0; cx < cols; cx++) {
        let offX = 0;
        let offY = 0;
        let rippleSparkle = 0;
        let rippleGlyphShift = 0;

        if (activeRipples.length > 0) {
          for (let i = 0; i < activeRipples.length; i++) {
            const rip = activeRipples[i];
            const dxVis = (cx + 0.5 - rip.x) * cellAspect * invGridScale;
            const dyVis = (cy + 0.5 - rip.y) * invGridScale;
            const dist = Math.hypot(dxVis, dyVis);
            if (dist < 24.0) {
              const delay = dist * 0.015;
              const span = Math.max(0.18, rip.dur - delay);
              const lp = Math.max(0, Math.min(1, (rip.age - delay) / span));
              if (lp > 0 && lp < 1) {
                const spatial = Math.exp(-(dist * dist) / (2 * 8.6 * 8.6));
                const env =
                  Math.sin(lp * 6.7544242) *
                  Math.pow(1 - lp, 2.0) *
                  Math.exp(-lp * 1.25) *
                  2.15;
                const dirX = dist > 0.001 ? dxVis / dist : 0;
                const dirY = dist > 0.001 ? dyVis / dist : 0;
                const [jx, jy] = hash22JS(cx + rip.idx * 19.7, cy + 5.3);
                const jitX = (jx - 0.5) * 2 * (1 - reducedF);
                const jitY = (jy - 0.5) * 2 * (1 - reducedF);

                offX += (dirX * 2.6 + jitX * 2.5) * env * spatial * motionScale * gridScale * invAspect;
                offY += (dirY * 2.6 + jitY * 2.5) * env * spatial * motionScale * gridScale;

                const ringRadius = rip.age * 19.5;
                const ringDiff = dist - ringRadius;
                const ring =
                  Math.exp(-(ringDiff * ringDiff) * 0.20) *
                  (1 - rip.age / rip.dur) *
                  spatial;
                const twSign = (hash12JS(cx + rip.idx * 7.1, cy + 2.3) - 0.5) * 2;
                rippleSparkle += ring * 0.78 + Math.abs(env) * spatial * 0.22 * motionScale;
                rippleGlyphShift += env * spatial * twSign * 3.2 * (1 - reducedF);
              }
            }
          }
        }

        const sx = Math.floor(cx - offX + 0.5);
        const sy = Math.floor(cy - offY + 0.5);
        const inBounds = sx >= 0 && sy >= 0 && sx < cols && sy < rows;
        const pIdx = inBounds ? (sy * cols + sx) * 4 : -1;
        const aByte = inBounds ? data[pIdx + 3] : 0;

        if (aByte < 10) {
          const starRnd = hash12JS(starColumn(cx) + 91.7, cy + 13.1);
          if (starRnd >= 0.9925) {
            const [spx, spy] = hash22JS(starColumn(cx) + 5.9, cy + 61.3);
            const tw = 0.5 + 0.5 * Math.sin(t * (0.7 + spx * 1.9) + spy * 6.2831853);
            const bright = activeMotion ? 0.28 + 0.67 * tw * tw : 0.62;
            const big = (starRnd - 0.9925) / 0.0075;
            const sg = big > 0.93 ? 9 : big > 0.8 ? 8 : big > 0.55 ? 2 : 1;
            let sr = 0.93, sgc = 0.90, sb = 1.0;
            if (spy > 0.72) { sr = 0.80; sgc = 0.62; sb = 1.0; } else if (spy > 0.52) { sr = 1.0; sgc = 0.70; sb = 0.90; }
            ctx2d.fillStyle = `rgba(${Math.round(sr * 255)},${Math.round(sgc * 255)},${Math.round(sb * 255)},${bright.toFixed(2)})`;
            lastColorKey = -1;
            ctx2d.fillText(DENSITY_RAMP[sg], (cx + 0.5) * physCellW, drawY);
          }
          if (activeMotion) {
            const rnd = hash12JS(cx + 11.3, scrollY + 47.9);
            if (rnd >= dustThreshold) {
              const sub = ((rnd - dustThreshold) / Math.max(1 - dustThreshold, 0.0001)) % 1;
              const [px0, py0] = hash22JS(cx + 29.1, scrollY + 73.7);
              const twinkle = 0.5 + 0.5 * Math.sin(t * (2.2 + px0 * 2.6 + celebrateLevel * 2.0) + py0 * 6.2831853);
              const subFade = Math.min(1, sub / 0.35);
              const fade = Math.min(1, (0.24 + (0.62 - 0.24) * twinkle + celebrateLevel * 0.36) * subFade);
              let gIdx = 1;
              if (px0 > 0.92) gIdx = 2;
              else if (px0 > 0.78) gIdx = 9;
              else if (px0 > 0.58) gIdx = 8;
              else if (px0 > 0.36) gIdx = 3;

              let dr = 1.0, dg = 0.72, db = 0.86;
              if (py0 > 0.66) {
                dr = 1.0; dg = 0.86; db = 0.52;
              } else if (py0 > 0.33) {
                dr = 0.82; dg = 0.71; db = 0.98;
              }
              const rOut = Math.round(dr * fade * 255);
              const gOut = Math.round(dg * fade * 255);
              const bOut = Math.round(db * fade * 255);
              const colorKey = (rOut << 16) | (gOut << 8) | bOut;
              if (colorKey !== lastColorKey) {
                ctx2d.fillStyle = `rgb(${rOut},${gOut},${bOut})`;
                lastColorKey = colorKey;
              }
              ctx2d.fillText(DENSITY_RAMP[gIdx], (cx + 0.5) * physCellW, drawY);
            }
          }
          continue;
        }

        const a = aByte / 255;
        const r0 = data[pIdx] / 255;
        const g0 = data[pIdx + 1] / 255;
        const b0 = data[pIdx + 2] / 255;

        const recLuma = 0.299 * r0 + 0.587 * g0 + 0.114 * b0;
        const maxChan = Math.max(r0, g0, b0);
        const shade = Math.max(0, Math.min(1, (recLuma * 0.38 + maxChan * 0.62) * a));
        const density = shade * (1.06 - 0.06 * shade);

        const h = activeMotion || hoverActive ? hash12JS(sx, sy) : 0;

        let hoverFalloff = 0;
        let hoverWave = 0;
        if (hoverActive) {
          const hdx = (cx + 0.5 - hover.x) * cellAspect * invGridScale;
          const hdy = (cy + 0.5 - hover.y) * invGridScale;
          const hDistSq = hdx * hdx + hdy * hdy;
          if (hDistSq < 196) {
            hoverFalloff = Math.exp(-hDistSq / (2 * 4.4 * 4.4)) * hover.strength;
            if (activeMotion) {
              hoverWave = Math.sin(t * 7.2 + h * 6.2831853 + Math.sqrt(hDistSq) * 0.85);
            }
          }
        }

        let idleLift = 0;
        let highlightTwinkle = 0;
        if (activeMotion) {
          idleLift = Math.sin(t * 2.0 + h * 6.2831853 + sx * 0.075 - sy * 0.11) * 0.055;
          if (shade >= 0.72 && Math.sin(t * 3.3 + h * 53.7) >= 0.95) {
            highlightTwinkle = 1;
          }
        }

        let glyphFloat = 1 + density * 14;
        glyphFloat += highlightTwinkle;
        glyphFloat += hoverWave * hoverFalloff * 1.15 * activeMotion;
        glyphFloat += rippleGlyphShift;
        const glyphIdx = Math.max(1, Math.min(15, Math.round(glyphFloat)));

        const hoverBright = hoverFalloff * (0.18 + 0.10 * (hoverWave * 0.5 + 0.5) * activeMotion);
        let rr;
        let gg;
        let bb;

        if (shadowMode) {
          const lum = Math.pow(shade, 0.85);
          const shadowGain = (1 + idleLift * 0.45 + hoverFalloff * 0.14 + rippleSparkle * 0.25) * a;
          rr = ((34 + lum * 68) / 255) * shadowGain;
          gg = ((28 + lum * 54) / 255) * shadowGain;
          bb = ((52 + lum * 102) / 255) * shadowGain;
          const sFlash = Math.max(0, Math.min(0.36, rippleSparkle * 0.28));
          if (sFlash > 0) {
            rr = rr * (1 - sFlash) + 0.55 * sFlash;
            gg = gg * (1 - sFlash) + 0.46 * sFlash;
            bb = bb * (1 - sFlash) + 0.78 * sFlash;
          }
        } else {
          const gain = (1 + idleLift + hoverBright + rippleSparkle * 0.42) * a;
          const flashMix = Math.max(0, Math.min(0.44, rippleSparkle * 0.34));

          rr = r0 * (1.30 - 0.06 * r0) * gain;
          gg = g0 * (1.30 - 0.06 * g0) * gain;
          bb = b0 * (1.30 - 0.06 * b0) * gain;

          if (flashMix > 0) {
            rr = rr * (1 - flashMix) + 1.0 * flashMix;
            gg = gg * (1 - flashMix) + 0.88 * flashMix;
            bb = bb * (1 - flashMix) + 0.95 * flashMix;
          }
        }

        const rOut = Math.max(0, Math.min(255, Math.round(rr * 255)));
        const gOut = Math.max(0, Math.min(255, Math.round(gg * 255)));
        const bOut = Math.max(0, Math.min(255, Math.round(bb * 255)));

        const colorKey = (rOut << 16) | (gOut << 8) | bOut;
        if (colorKey !== lastColorKey) {
          ctx2d.fillStyle = `rgb(${rOut},${gOut},${bOut})`;
          lastColorKey = colorKey;
        }

        ctx2d.fillText(DENSITY_RAMP[glyphIdx], (cx + 0.5) * physCellW, drawY);
      }
    }
  }

  function draw(timeSeconds = 0) {
    if (disposed) return;
    const wallNow = nowSeconds();
    const reduced = Boolean(isReducedMotion());
    const t = Number(timeSeconds) || 0;
    updateInteractiveState(wallNow, reduced, t);
    updateFps(wallNow);

    if (gl && !contextLost) {
      drawWebGL(t, wallNow, reduced);
    } else if (ctx2d) {
      drawCanvas2D(t, wallNow, reduced);
    }
  }

  function ripple(cellX, cellY) {
    if (disposed) return;
    if (!Number.isFinite(cellX) || !Number.isFinite(cellY)) return;

    const wallNow = nowSeconds();
    const duration = isReducedMotion()
      ? ASCII_CONFIG.reducedRippleDuration
      : ASCII_CONFIG.rippleDuration;

    // Pick first inactive slot, or recycle the oldest active slot.
    let targetIdx = 0;
    let oldestStart = Infinity;
    for (let i = 0; i < MAX_RIPPLES; i++) {
      const r = ripples[i];
      if (r.duration <= 0 || wallNow - r.startSec >= r.duration) {
        targetIdx = i;
        break;
      }
      if (r.startSec < oldestStart) {
        oldestStart = r.startSec;
        targetIdx = i;
      }
    }

    ripples[targetIdx].x = cellX;
    ripples[targetIdx].y = cellY;
    ripples[targetIdx].startSec = wallNow;
    ripples[targetIdx].duration = duration;
  }

  function setHover(cellX, cellY) {
    if (disposed) return;
    if (cellX === null || cellX === undefined) {
      hover.active = false;
      return;
    }
    if (typeof cellX === 'object') {
      const x = cellX.x;
      const y = cellX.y;
      if (Number.isFinite(x) && Number.isFinite(y)) {
        hover.x = x;
        hover.y = y;
        hover.active = true;
      } else {
        hover.active = false;
      }
      return;
    }
    if (Number.isFinite(cellX) && Number.isFinite(cellY)) {
      hover.x = cellX;
      hover.y = cellY;
      hover.active = true;
    } else {
      hover.active = false;
    }
  }

  function clientToCell(clientX, clientY) {
    const rect = getCanvasRect();
    const normX = (clientX - rect.left) / Math.max(1, rect.width);
    const normY = (clientY - rect.top) / Math.max(1, rect.height);
    return {
      x: normX * cols,
      y: normY * rows,
    };
  }

  function cellToClient(x, y) {
    const rect = getCanvasRect();
    return {
      x: rect.left + ((x + 0.5) / cols) * rect.width,
      y: rect.top + ((y + 0.5) / rows) * rect.height,
    };
  }

  function sampleId(cellX, cellY) {
    if (disposed || !Number.isFinite(cellX) || !Number.isFinite(cellY)) return 0;
    const cx = Math.floor(cellX);
    const cy = Math.floor(cellY);
    if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) return 0;

    // Read a 3x3 neighborhood so taps that land just off a petal tip or the
    // envelope edge still count.
    const x0 = Math.max(0, cx - 1);
    const y0 = Math.max(0, cy - 1);
    const x1 = Math.min(cols - 1, cx + 1);
    const y1 = Math.min(rows - 1, cy + 1);
    const w = x1 - x0 + 1;
    const h = y1 - y0 + 1;

    let decode;
    if (directIdBytes && directIdBytes.length >= cols * rows) {
      decode = (gx, gy) => directIdBytes[gy * cols + gx] || 0;
    } else {
      const data = idCtx.getImageData(x0, y0, w, h).data;
      decode = (gx, gy) => {
        const idx = ((gy - y0) * w + (gx - x0)) * 4;
        if (data[idx + 3] < 128) return 0;
        return Math.round(data[idx] / 20);
      };
    }

    // 1. The center pixel wins if it isn't empty.
    const centerId = decode(cx, cy);
    if (centerId > 0) return centerId;

    // 2. Fallback to 3x3 neighborhood (orthogonal first, then diagonal),
    //    preferring interactive targets (envelope=12, lilies=1..5).
    const offsets = [
      [0, -1], [1, 0], [0, 1], [-1, 0],
      [-1, -1], [1, -1], [1, 1], [-1, 1],
    ];
    let fallbackId = 0;
    for (let i = 0; i < offsets.length; i++) {
      const nx = cx + offsets[i][0];
      const ny = cy + offsets[i][1];
      if (nx < x0 || nx > x1 || ny < y0 || ny > y1) continue;
      const nid = decode(nx, ny);
      if (nid === 12 || (nid >= 1 && nid <= 5)) {
        return nid;
      }
      if (nid > 0 && fallbackId === 0) {
        fallbackId = nid;
      }
    }

    return fallbackId;
  }

  function celebrate(durationSec = 2.6) {
    if (disposed || isReducedMotion()) return;
    const d = Number(durationSec);
    if (!Number.isFinite(d) || d <= 0) return;
    celebrateStartSec = nowSeconds();
    celebrateDurationSec = d;
  }

  function getGrid() {
    return { cols, rows, cellAspect, cellW, cellH };
  }

  function getSourceContexts() {
    return { colorCtx, idCtx };
  }

  // star field drift in cells driven by the bouquet rotation
  function setStarShift(cells) {
    starShift = Number.isFinite(cells) ? cells : 0;
  }

  function setShadow(enabled) {
    shadowMode = Boolean(enabled);
  }

  function setFrameBuffers(colorBytes, idBytes) {
    if (colorBytes && colorBytes.byteLength === cols * rows * 4) {
      directColorBytes = colorBytes instanceof Uint8Array
        ? colorBytes
        : new Uint8Array(colorBytes.buffer, colorBytes.byteOffset, colorBytes.byteLength);
      directColorDirty = true;
    } else {
      directColorBytes = null;
      directColorDirty = false;
    }
    directIdBytes = idBytes && idBytes.length >= cols * rows ? idBytes : null;
  }

  function clearSource() {
    directColorBytes = null;
    directIdBytes = null;
    directColorDirty = false;
    colorCtx.clearRect(0, 0, colorCanvas.width, colorCanvas.height);
    idCtx.clearRect(0, 0, idCanvas.width, idCanvas.height);
  }

  function getDebugInfo() {
    const celebrateLevel = getCelebrateLevel(nowSeconds(), Boolean(isReducedMotion()));
    return { mode, cols, rows, fps, dustScroll, celebrateLevel };
  }

  function dispose() {
    if (disposed) return;
    disposed = true;

    if (typeof document !== 'undefined' && document.fonts && typeof document.fonts.removeEventListener === 'function') {
      document.fonts.removeEventListener('loadingdone', handleFontsLoaded);
    }

    if (gl) {
      canvasEl.removeEventListener('webglcontextlost', handleContextLost, false);
      canvasEl.removeEventListener('webglcontextrestored', handleContextRestored, false);

      if (!contextLost) {
        if (colorTex) gl.deleteTexture(colorTex);
        if (glyphTex) gl.deleteTexture(glyphTex);
        if (vbo) gl.deleteBuffer(vbo);
        if (program) gl.deleteProgram(program);
      }
      colorTex = null;
      glyphTex = null;
      vbo = null;
      program = null;
      gl = null;
    }

    ctx2d = null;
  }

  // Initialize grid & offscreen buffers immediately so callers can inspect
  // getGrid() / getSourceContexts() right away even before an explicit resize().
  resize();

  return {
    resize,
    getGrid,
    getSourceContexts,
    clearSource,
    setStarShift,
    setShadow,
    setFrameBuffers,
    draw,
    ripple,
    celebrate,
    setHover,
    clientToCell,
    cellToClient,
    sampleId,
    getDebugInfo,
    dispose,
  };
}
