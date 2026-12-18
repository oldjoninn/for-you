import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { createGlyphAtlas, collectGlyphChars } from './glyphAtlas.js';

export const ROTATION_PERIOD_SECONDS = 11;
export const EXTRUDE_DEPTH = 0.48;
export const EXTRUDE_LAYERS = 10;
export const BLOOM_STRENGTH = 0.92;
export const BLOOM_RADIUS = 0.52;
export const BLOOM_THRESHOLD = 0.2;

const TWO_PI = Math.PI * 2;
const BG_COLOR_HEX = '#120a14';
const EXTRUDE_PLUM_HEX = '#280f3d';

const GRID_COLS = 64;
const GRID_ROWS = 36;
const STEP_X = 0.128;
const STEP_Y = 0.24;
const QUAD_PAD_SCALE = 1.18;
const QUAD_W = STEP_X * QUAD_PAD_SCALE;
const QUAD_H = STEP_Y * QUAD_PAD_SCALE;

// Exact palette mapping matching styles.css tok-* tokens
const PALETTE_HEX = {
  p: '#ffd1e3',
  P: '#ff7eb3',
  m: '#e03e84',
  s: '#d62472',
  g: '#ffd27d',
  l: '#63c78a',
  L: '#3a8f5e',
  v: '#cdb4f6',
  u: '#9b6fe0',
  U: '#5c3799',
  r: '#f4a7c1',
  e: '#fff1e6',
  E: '#d9b4a7',
  w: '#e63956',
  k: '#ffe7a3',
};

// Calibrated front-face neon luminance per palette key:
// vivid saturated petals/wrap/crimson wax/gold stamens with clean velvet #120a14 corners
const PALETTE_GLOW = {
  p: 0.9,
  P: 1.1,
  m: 1.18,
  s: 1.12,
  g: 1.32,
  l: 0.9,
  L: 0.84,
  v: 0.88,
  u: 0.96,
  U: 0.92,
  r: 1.02,
  e: 0.82,
  E: 0.88,
  w: 1.36,
  k: 1.28,
};

// Continuous pleated purple wrapping paper rendered across envelopeBox on the back face
// (rows 22..28, cols 23..40 — 18 chars each) so the back looks like real wrapped flowers.
const BACK_ENVELOPE_WRAP = [
  { chars: '..~^~^~^~^~^~^~^..', colors: 'uuvvvvvvvvvvvvvvuu' },
  { chars: '::::----------::::', colors: 'uUUUUuuuuuuuuUUUUu' },
  { chars: '::::\\::::::::/::::', colors: 'uuuuUuuuuuuuuUuuuu' },
  { chars: ':::::\\::::::/:::::', colors: 'UUUUUuUUUUUUuUUUUU' },
  { chars: '::::\\::\\::/::/::::', colors: 'uuuuUuuUuuUuuUuuuu' },
  { chars: ':::::\\:\\::/:/:::::', colors: 'UUUUUuUuUUuUuUUUUU' },
  { chars: '::::::\\::::/::::::', colors: 'uuuuuuUuuuuUuuuuuu' },
];

// 3D glowing rose-gold/ivory ASCII stationery card tucked inside the envelope
const RISING_LETTER_ROWS = [
  { chars: '.----------------.', colors: 'eeeeeeeeeeeeeeeeee' },
  { chars: '|   ~ For You ~  |', colors: 'e   r pPPPPPp r  e' },
  { chars: '|  *   .  ♥  .   |', colors: 'e  k   g  w  g   e' },
  { chars: '|  ____________  |', colors: 'e  EEEEEEEEEEEE  e' },
  { chars: "'----------------'", colors: 'eeeeeeeeeeeeeeeeee' },
];

const MIRROR_GLYPH = {
  '/': '\\',
  '\\': '/',
  '(': ')',
  ')': '(',
  '[': ']',
  ']': '[',
  '<': '>',
  '>': '<',
  '`': "'",
  "'": '`',
};

const GLYPH_VERTEX_SHADER = /* glsl */ `
  attribute vec4 aUvRect;
  attribute vec3 aColor;
  attribute float aGlow;
  attribute float aZoneId;
  attribute float aTwinklePhase;

  uniform float uRiseOffsetY;

  varying vec2 vUv;
  varying vec4 vUvRect;
  varying vec3 vColor;
  varying float vGlow;
  varying float vZoneId;
  varying float vTwinklePhase;
  varying vec3 vLocalPos;
  varying float vBouquetY;

  void main() {
    vUv = uv;
    vUvRect = aUvRect;
    vColor = aColor;
    vGlow = aGlow;
    vZoneId = aZoneId;
    vTwinklePhase = aTwinklePhase;

    vec4 instPos = instanceMatrix * vec4(position, 1.0);
    vLocalPos = instPos.xyz;
    vBouquetY = instPos.y + uRiseOffsetY;

    gl_Position = projectionMatrix * modelViewMatrix * instPos;
  }
`;

const GLYPH_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform float uFlicker;
  uniform float uTime;
  uniform vec4 uHoverHighlight; // x: hoverZone, y: hoverStrength, z: pulseZone, w: pulseStrength
  uniform float uMode;          // 0: extrude sides, 1: front neon, 2: back face, 3: rising letter
  uniform float uClipY;
  uniform float uOpacity;

  varying vec2 vUv;
  varying vec4 vUvRect;
  varying vec3 vColor;
  varying float vGlow;
  varying float vZoneId;
  varying float vTwinklePhase;
  varying vec3 vLocalPos;
  varying float vBouquetY;

  void main() {
    if (vUvRect.z <= 0.00001 || vGlow <= 0.0001) {
      discard;
    }

    float clipMask = 1.0;
    if (uMode > 2.5) {
      clipMask = smoothstep(uClipY - 0.04, uClipY + 0.09, vBouquetY);
      if (clipMask < 0.01) discard;
    }

    vec2 atlasUv = vUvRect.xy + vUv * vUvRect.zw;
    vec4 tex = texture2D(uAtlas, atlasUv);

    float hoverMatch = (uHoverHighlight.x >= -0.5 && abs(vZoneId - uHoverHighlight.x) < 0.25)
      ? uHoverHighlight.y
      : 0.0;
    float pulseMatch = (uHoverHighlight.z >= -0.5 && abs(vZoneId - uHoverHighlight.z) < 0.25)
      ? uHoverHighlight.w
      : 0.0;

    // Mode 0: Solid extruded plum neon side body (depthWrite = true, opaque silhouette)
    if (uMode < 0.5) {
      float body = smoothstep(0.28, 0.56, tex.a);
      if (body < 0.14) discard;

      float interactive = 1.0 + hoverMatch * 0.18 + pulseMatch * 0.38;
      vec3 sideRgb = vColor * (vGlow * interactive * uFlicker) * mix(0.66, 1.0, body);
      gl_FragColor = vec4(sideRgb, 1.0);
      return;
    }

    // Mode 2: Intentional dimmed atmospheric back face
    if (uMode > 1.5 && uMode < 2.5) {
      float core = smoothstep(0.30, 0.86, tex.a);
      float halo = smoothstep(0.05, 0.50, tex.a) * 0.30;
      float alpha = clamp(core + halo, 0.0, 1.0);
      if (alpha < 0.015) discard;

      float breath = 0.96 + 0.04 * sin(uTime * 1.2 + vLocalPos.y * 0.4);
      vec3 backRgb = vColor * (vGlow * breath * uFlicker) * mix(0.68, 1.0, core);
      gl_FragColor = vec4(backRgb, alpha * uOpacity);
      return;
    }

    // Mode 1 (Front bright neon) & Mode 3 (Rising letter ASCII glyphs)
    float core = smoothstep(0.28, 0.78, tex.a);
    float halo = smoothstep(0.08, 0.54, tex.a) * 0.15;
    float alpha = clamp(core + halo, 0.0, 1.0);
    if (alpha < 0.015) discard;

    float twinkle = vTwinklePhase > 0.0
      ? (0.82 + 0.26 * sin(uTime * 2.5 + vTwinklePhase))
      : 1.0;
    float breath = 0.98 + 0.02 * sin(uTime * 1.35 + vLocalPos.y * 0.45);
    float interactive = 1.0 + hoverMatch * 0.28 + pulseMatch * 0.65;

    // Gentle glass filament sheen without bleaching saturated neon colors to white
    float hotFactor = core * core * smoothstep(1.05, 1.40, vGlow) * 0.05;
    vec3 neonColor = mix(vColor, mix(vColor, vec3(1.0, 0.96, 0.99), 0.65), hotFactor);
    neonColor = mix(neonColor, vec3(1.0, 0.93, 0.98), pulseMatch * 0.16 * core);

    vec3 finalRgb = neonColor * (vGlow * interactive * twinkle * breath * uFlicker) * mix(0.74, 1.0, core);
    gl_FragColor = vec4(finalRgb, alpha * uOpacity * clipMask);
  }
`;

const FLOOR_HALO_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FLOOR_HALO_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uSpinY;
  uniform float uFlicker;

  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;

    // Subtle anisotropic reflection ellipse rotating gently with the neon bouquet above
    float facing = abs(cos(uSpinY));
    float side = abs(sin(uSpinY));
    vec2 q = vec2(p.x / mix(0.76, 1.04, facing), p.y / mix(0.82, 0.96, side));
    float r = length(q);
    float rRaw = length(p);

    // Smooth boundary fade well before disc edge so zero square clipping ever appears
    float edgeFade = 1.0 - smoothstep(0.22, 0.96, rRaw);

    // Velvety magenta-violet reflection pool directly under stems & wrap
    float innerPool = exp(-r * r * 5.6);
    float midPool = exp(-r * r * 2.1);
    float shimmer = 0.93 + 0.07 * sin(uTime * 1.35 - r * 5.5 + uSpinY * 2.0);
    float ring = (1.0 - smoothstep(0.34, 0.58, r)) * smoothstep(0.14, 0.34, r) * 0.11;

    vec3 pinkGlow = vec3(0.78, 0.18, 0.46);
    vec3 violetGlow = vec3(0.30, 0.11, 0.58);

    vec3 col =
      pinkGlow * (innerPool * 0.24 + ring * 0.22) +
      violetGlow * (midPool * 0.22);

    float intensity = (0.70 + 0.30 * facing) * shimmer * uFlicker * edgeFade;
    float alpha = clamp((innerPool * 0.38 + midPool * 0.26 + ring * 0.5) * intensity, 0.0, 0.62);

    gl_FragColor = vec4(col * intensity, alpha);
  }
`;

const CARD_BACKING_VERTEX_SHADER = /* glsl */ `
  uniform float uRiseOffsetY;
  varying vec2 vUv;
  varying float vBouquetY;

  void main() {
    vUv = uv;
    vBouquetY = position.y + uRiseOffsetY;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CARD_BACKING_FRAGMENT_SHADER = /* glsl */ `
  uniform float uClipY;
  uniform float uOpacity;
  uniform float uFlicker;

  varying vec2 vUv;
  varying float vBouquetY;

  void main() {
    float clipMask = smoothstep(uClipY - 0.03, uClipY + 0.08, vBouquetY);
    if (clipMask < 0.01) discard;

    vec2 d = min(vUv, 1.0 - vUv);
    float border = 1.0 - smoothstep(0.012, 0.065, min(d.x, d.y * 0.65));

    vec3 velvetCard = vec3(0.055, 0.022, 0.072);
    vec3 roseGoldRim = vec3(1.05, 0.74, 0.78);
    vec3 col = mix(velvetCard, roseGoldRim, border * 0.52) * uFlicker;

    float alpha = mix(0.84, 0.96, border) * uOpacity * clipMask;
    gl_FragColor = vec4(col, alpha);
  }
`;

const SPARKLE_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute float aSpeed;
  attribute vec3 aColor;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uMotionScale;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float angle = uTime * aSpeed * uMotionScale;
    float c = cos(angle);
    float s = sin(angle);

    vec3 pos = position;
    vec3 rotated = vec3(
      pos.x * c - pos.z * s,
      pos.y + sin(uTime * 0.85 * uMotionScale + aPhase) * 0.22,
      pos.x * s + pos.z * c
    );

    float twinkle = 0.45 + 0.55 * sin(uTime * 2.1 * uMotionScale + aPhase * 3.1);
    vColor = aColor * (0.68 + 0.36 * twinkle);
    vAlpha = (0.24 + 0.54 * twinkle);

    vec4 mvPosition = modelViewMatrix * vec4(rotated, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = clamp(aSize * uPixelRatio * (14.5 / max(1.0, -mvPosition.z)), 2.0, 20.0);
  }
`;

const SPARKLE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uFlicker;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float r = length(p);
    if (r > 0.5) discard;

    // Crisp 4-point star sparkle + soft glowing core
    float core = exp(-r * r * 32.0);
    float starH = exp(-abs(p.y) * 28.0) * exp(-abs(p.x) * 7.5);
    float starV = exp(-abs(p.x) * 28.0) * exp(-abs(p.y) * 7.5);
    float shape = clamp(core * 1.15 + (starH + starV) * 0.72, 0.0, 1.0) * (1.0 - smoothstep(0.16, 0.5, r));

    gl_FragColor = vec4(vColor * uFlicker, shape * vAlpha * uFlicker);
  }
`;

/**
 * Converts grid (col, row) to bouquetGroup local (x, y).
 */
function gridToXY(col, row) {
  return {
    x: (col - (GRID_COLS - 1) * 0.5) * STEP_X,
    y: ((GRID_ROWS - 1) * 0.5 - row) * STEP_Y,
  };
}

/**
 * Computes an organic, sculpted 3D surface Z-profile for each bouquet cell:
 * - Crown and side oriental lilies cup gently forward with layered depth
 * - Buds & foliage tuck slightly behind main petals
 * - Wrapping cone bows smoothly forward in the center like a cylindrical floral wrap
 * - Satin ribbon bow pops slightly forward at the cinched waist
 */
function computeSculptZ(col, row, colorKey) {
  const nx = (col - 31.5) / 31.5;

  // Floating background starlight sparkles staggered in 3D space
  if (colorKey === 'k') {
    const wave = Math.sin(col * 0.73 + row * 1.17);
    return wave * 0.24;
  }

  let z = 0;

  // Lower floral wrapping cone (rows 19..35)
  if (row >= 19) {
    // Taper expected half-width along the cone so curvature stays graceful
    const widthNorm =
      row <= 28
        ? 0.88 - ((row - 19) / 9) * 0.36
        : 0.52 + ((row - 28) / 7) * 0.22;
    const t = Math.min(1.0, Math.abs(nx) / Math.max(0.28, widthNorm));
    z = 0.28 * Math.cos(t * Math.PI * 0.54) - 0.1;

    // Scalloped lavender tissue ruffle
    if (colorKey === 'v') {
      z += 0.04 * Math.sin(col * 0.65) + 0.03;
    }

    // Embossed satin ribbon bow cinching the cone waist
    if (colorKey === 'r') {
      z += 0.075;
    }

    // Cut emerald stems tucked subtly inside the lower cone skirt
    if ((colorKey === 'l' || colorKey === 'L') && row >= 33) {
      z -= 0.06;
    }

    return z;
  }

  // Upper floral canopy (rows 0..18)
  // Smooth organic dome across the bouquet crown
  z = 0.14 * Math.cos(Math.min(1.0, Math.abs(nx) / 0.92) * Math.PI * 0.5) - 0.03;

  // Crown Oriental Lily (center around row 5, col 31)
  {
    const dx = (col - 31) / 11;
    const dy = (row - 5) / 4.8;
    const d2 = dx * dx + dy * dy;
    if (d2 < 1.25) {
      const cup = Math.max(0, 1.0 - d2 / 1.25);
      z += 0.2 * cup;
    }
  }

  // Mid-Left Oriental Lily (center around row 13.5, col 12)
  {
    const dx = (col - 12) / 10.5;
    const dy = (row - 13.5) / 5.0;
    const d2 = dx * dx + dy * dy;
    if (d2 < 1.25) {
      const cup = Math.max(0, 1.0 - d2 / 1.25);
      z += 0.17 * cup;
    }
  }

  // Mid-Right Oriental Lily (center around row 13.5, col 50)
  {
    const dx = (col - 50) / 10.5;
    const dy = (row - 13.5) / 5.0;
    const d2 = dx * dx + dy * dy;
    if (d2 < 1.25) {
      const cup = Math.max(0, 1.0 - d2 / 1.25);
      z += 0.17 * cup;
    }
  }

  // Left & Right Lily Buds nestled softly behind the hero lilies
  if (row >= 2 && row <= 9 && ((col >= 6 && col <= 15) || (col >= 48 && col <= 57))) {
    z -= 0.05;
  }

  // Golden stamens project softly forward; emerald foliage tucks softly back
  if (colorKey === 'g') {
    z += 0.06;
  } else if (colorKey === 'l' || colorKey === 'L') {
    z -= 0.07;
  } else if (colorKey === 'v') {
    z += 0.03 * Math.sin(col * 0.65);
  }

  return z;
}

/**
 * Evaluates a realistic ~1.05s neon tube ignition flicker curve (0..1.12 -> 1.0).
 */
function evaluateNeonFlicker(elapsedSec) {
  if (elapsedSec >= 1.05) return 1.0;
  if (elapsedSec < 0.08) return 0.24 + (elapsedSec / 0.08) * 0.42;
  if (elapsedSec < 0.16) return 0.66 - ((elapsedSec - 0.08) / 0.08) * 0.44;
  if (elapsedSec < 0.3) return 0.22 + ((elapsedSec - 0.16) / 0.14) * 0.74;
  if (elapsedSec < 0.4) return 0.96 - ((elapsedSec - 0.3) / 0.1) * 0.42;
  if (elapsedSec < 0.56) return 0.54 + ((elapsedSec - 0.4) / 0.16) * 0.58;
  if (elapsedSec < 0.68) return 1.12 - ((elapsedSec - 0.56) / 0.12) * 0.24;
  const t = (elapsedSec - 0.68) / (1.05 - 0.68);
  const smooth = t * t * (3 - 2 * t);
  return 0.88 + 0.12 * smooth;
}

function normalizeAngle(rad) {
  const m = ((rad % TWO_PI) + TWO_PI) % TWO_PI;
  return m > Math.PI ? m - TWO_PI : m;
}

function nearestFrontAngle(rad) {
  return Math.round(rad / TWO_PI) * TWO_PI;
}

/**
 * Safely detects whether WebGL2 or WebGL1 is usable in the current browser.
 */
export function isWebGLAvailable() {
  try {
    if (typeof document === 'undefined') return false;
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext('webgl', { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext('experimental-webgl', { failIfMajorPerformanceCaveat: false });
    if (!gl) return false;
    const loseExt = gl.getExtension('WEBGL_lose_context');
    if (loseExt) {
      loseExt.loseContext();
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Creates a reusable instanced glyph mesh with custom neon ShaderMaterial.
 */
function createGlyphInstancedMesh({
  geometry,
  count,
  atlasTexture,
  mode,
  side,
  transparent,
  depthWrite,
  renderOrder,
  clipY = -1000,
}) {
  const uvRects = new Float32Array(count * 4);
  const colors = new Float32Array(count * 3);
  const glows = new Float32Array(count);
  const zoneIds = new Float32Array(count);
  const twinklePhases = new Float32Array(count);

  const instGeo = geometry.clone();
  instGeo.setAttribute('aUvRect', new THREE.InstancedBufferAttribute(uvRects, 4));
  instGeo.setAttribute('aColor', new THREE.InstancedBufferAttribute(colors, 3));
  instGeo.setAttribute('aGlow', new THREE.InstancedBufferAttribute(glows, 1));
  instGeo.setAttribute('aZoneId', new THREE.InstancedBufferAttribute(zoneIds, 1));
  instGeo.setAttribute('aTwinklePhase', new THREE.InstancedBufferAttribute(twinklePhases, 1));

  const material = new THREE.ShaderMaterial({
    vertexShader: GLYPH_VERTEX_SHADER,
    fragmentShader: GLYPH_FRAGMENT_SHADER,
    uniforms: {
      uAtlas: { value: atlasTexture },
      uFlicker: { value: 1.0 },
      uTime: { value: 0.0 },
      uHoverHighlight: { value: new THREE.Vector4(-1, 0, -1, 0) },
      uMode: { value: mode },
      uClipY: { value: clipY },
      uOpacity: { value: 1.0 },
      uRiseOffsetY: { value: 0.0 },
    },
    side,
    transparent,
    depthTest: true,
    depthWrite,
    blending: THREE.NormalBlending,
  });

  const mesh = new THREE.InstancedMesh(instGeo, material, count);
  mesh.frustumCulled = false;
  mesh.renderOrder = renderOrder;

  return {
    mesh,
    geometry: instGeo,
    material,
    attributes: {
      uvRect: instGeo.getAttribute('aUvRect'),
      color: instGeo.getAttribute('aColor'),
      glow: instGeo.getAttribute('aGlow'),
      zoneId: instGeo.getAttribute('aZoneId'),
      twinklePhase: instGeo.getAttribute('aTwinklePhase'),
    },
  };
}

/**
 * Creates the full 3D Sculpted Neon ASCII Bouquet Three.js scene inside `container`.
 */
export function createBouquetScene(
  container,
  { art, reducedMotion, onBloomClick, onEnvelopeClick }
) {
  if (!container) {
    throw new Error('createBouquetScene requires a valid DOM container element.');
  }
  if (!art || !Array.isArray(art.bouquetRows) || !art.envelopeBox || !art.envelopeFrames) {
    throw new Error('createBouquetScene requires valid window.BOUQUET_ART data.');
  }

  const isReducedMotion = () =>
    typeof reducedMotion === 'function' ? Boolean(reducedMotion()) : Boolean(reducedMotion);

  const envelopeBox = art.envelopeBox;
  const bloomZones = Array.isArray(art.bloomZones) ? art.bloomZones : [];

  const isInEnvelopeBox = (row, col) =>
    row >= envelopeBox.startRow &&
    row < envelopeBox.startRow + envelopeBox.height &&
    col >= envelopeBox.startCol &&
    col < envelopeBox.startCol + envelopeBox.width;

  const getBloomZoneId = (row, col) => {
    for (let i = 0; i < bloomZones.length; i++) {
      const z = bloomZones[i];
      if (row >= z.rowStart && row <= z.rowEnd && col >= z.colStart && col <= z.colEnd) {
        return z.index;
      }
    }
    return -1;
  };

  // Pre-convert palette hexes to linear THREE.Color once
  const linearPalette = {};
  for (const [key, hex] of Object.entries(PALETTE_HEX)) {
    linearPalette[key] = new THREE.Color(hex);
  }
  const extrudePlumColor = new THREE.Color(EXTRUDE_PLUM_HEX);
  const backTintViolet = new THREE.Color('#7a4eb8');
  const defaultColor = linearPalette.p;

  const getColorForKey = (key) => linearPalette[key] || defaultColor;
  const getGlowForKey = (key) => PALETTE_GLOW[key] || 1.45;

  // Build High-DPI Glyph Atlas from bouquet, envelope frames, back wrap & rising letter
  const extraAtlasLines = [
    ...BACK_ENVELOPE_WRAP.map((r) => r.chars),
    ...RISING_LETTER_ROWS.map((r) => r.chars),
    '/\\()[]<>`\'"',
  ];
  const allChars = collectGlyphChars(art, extraAtlasLines);
  const glyphAtlas = createGlyphAtlas(allChars);
  const blankUv = glyphAtlas.uvMap.get(' ') || [0, 0, 0, 0];
  const getUvRect = (ch) => glyphAtlas.uvMap.get(ch) || blankUv;

  // Renderer setup
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(pixelRatio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(new THREE.Color(BG_COLOR_HEX), 1);

  if (glyphAtlas.texture && renderer.capabilities) {
    glyphAtlas.texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  }

  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  // Scene & Camera
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BG_COLOR_HEX);

  const initialWidth = Math.max(1, container.clientWidth || 620);
  const initialHeight = Math.max(1, container.clientHeight || 480);
  const camera = new THREE.PerspectiveCamera(38, initialWidth / initialHeight, 0.1, 100);

  // Track genuine 3D scene draw calls (captured right after RenderPass, before Bloom passes)
  let lastSceneDrawCalls = 0;
  scene.onAfterRender = (r) => {
    lastSceneDrawCalls = r.info.render.calls;
  };

  // Postprocessing: EffectComposer + RenderPass + UnrealBloomPass + OutputPass
  renderer.setSize(initialWidth, initialHeight, false);
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(pixelRatio);
  composer.setSize(initialWidth, initialHeight);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomHalfW = Math.max(1, Math.floor(initialWidth * 0.5));
  const bloomHalfH = Math.max(1, Math.floor(initialHeight * 0.5));
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(bloomHalfW, bloomHalfH),
    BLOOM_STRENGTH,
    BLOOM_RADIUS,
    BLOOM_THRESHOLD
  );
  composer.addPass(bloomPass);
  bloomPass.setSize(bloomHalfW, bloomHalfH);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  // Unified bouquetGroup — EVERYTHING rotates 360° together as one sculptural object
  const bouquetGroup = new THREE.Group();
  scene.add(bouquetGroup);

  const baseQuadGeo = new THREE.PlaneGeometry(QUAD_W, QUAD_H);

  // -------------------------------------------------------------------------
  // 1. Collect Static Bouquet Front, Extruded Layers, and Intentional Back Face
  // -------------------------------------------------------------------------
  const frontCells = [];
  const extrudeStaticCells = [];
  const backCells = [];

  const totalLayers = Math.max(2, Math.round(EXTRUDE_LAYERS));
  const halfDepth = EXTRUDE_DEPTH * 0.5;
  const backHalfLayers = Math.max(1, Math.floor(totalLayers * 0.5));

  for (let row = 0; row < art.bouquetRows.length; row++) {
    const rowObj = art.bouquetRows[row];
    const len = Math.min(rowObj.chars.length, rowObj.colors.length, GRID_COLS);

    for (let col = 0; col < len; col++) {
      const ch = rowObj.chars[col];
      const colorKey = rowObj.colors[col];
      const inEnv = isInEnvelopeBox(row, col);

      if (!inEnv) {
        if (ch !== ' ' && colorKey !== ' ') {
          const { x, y } = gridToXY(col, row);
          const zS = computeSculptZ(col, row, colorKey);
          const zoneId = getBloomZoneId(row, col);
          const twinkle = colorKey === 'k' ? (col * 0.91 + row * 1.37) % TWO_PI + 0.1 : 0.0;

          frontCells.push({ x, y, z: zS + halfDepth + 0.012, ch, colorKey, zoneId, twinkle });

          // Full Z-extrusion across EXTRUDE_LAYERS slices for bouquet flora & wrap
          // (floating night sparkles stay crisp delicate points instead of extruded rods)
          if (colorKey !== 'k') {
            for (let layer = 0; layer < totalLayers; layer++) {
              const t = layer / (totalLayers - 1);
              const zL = zS + (t - 0.5) * EXTRUDE_DEPTH;
              extrudeStaticCells.push({ x, y, z: zL, ch, colorKey, zoneId, layerT: t });
            }
          }

          // Intentional Back Face: mirror column index 63 - col so back silhouette aligns 1:1
          const mirroredChar = MIRROR_GLYPH[ch] || ch;
          const backCol = GRID_COLS - 1 - col;
          const backPos = gridToXY(backCol, row);
          const backZ = halfDepth + 0.012 - zS;
          backCells.push({
            x: backPos.x,
            y: backPos.y,
            z: backZ,
            ch: mirroredChar,
            colorKey,
            zoneId: -1,
          });
        }
      } else {
        // Inside envelopeBox: render continuous pleated purple wrapping paper on Back Face
        // AND across the back half of extruded layers so the cone stays solid behind the envelope.
        const envRow = row - envelopeBox.startRow;
        const envCol = col - envelopeBox.startCol;
        const wrapRow = BACK_ENVELOPE_WRAP[envRow];
        if (wrapRow && envCol < wrapRow.chars.length) {
          const wCh = wrapRow.chars[envCol];
          const wColor = wrapRow.colors[envCol];
          if (wCh !== ' ' && wColor !== ' ') {
            const { x, y } = gridToXY(col, row);
            const zS = computeSculptZ(col, row, wColor);

            for (let layer = 0; layer < backHalfLayers; layer++) {
              const t = layer / (totalLayers - 1);
              const zL = zS + (t - 0.5) * EXTRUDE_DEPTH;
              extrudeStaticCells.push({
                x,
                y,
                z: zL,
                ch: wCh,
                colorKey: wColor,
                zoneId: -1,
                layerT: t,
              });
            }

            const mirroredWrapChar = MIRROR_GLYPH[wCh] || wCh;
            const backCol = GRID_COLS - 1 - col;
            const backPos = gridToXY(backCol, row);
            const backZ = halfDepth + 0.012 - zS;
            backCells.push({
              x: backPos.x,
              y: backPos.y,
              z: backZ,
              ch: mirroredWrapChar,
              colorKey: wColor,
              zoneId: -1,
            });
          }
        }
      }
    }
  }

  const tmpMatrix = new THREE.Matrix4();
  const tmpPos = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpScale = new THREE.Vector3(1, 1, 1);
  const tmpColor = new THREE.Color();

  // Helper to populate static InstancedMesh
  const populateStaticMesh = (instObj, cells, style) => {
    const { mesh, attributes } = instObj;
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i];
      tmpPos.set(c.x, c.y, c.z);
      tmpScale.set(1, 1, 1);
      tmpMatrix.compose(tmpPos, tmpQuat, tmpScale);
      mesh.setMatrixAt(i, tmpMatrix);

      const uv = getUvRect(c.ch);
      attributes.uvRect.setXYZW(i, uv[0], uv[1], uv[2], uv[3]);

      const baseCol = getColorForKey(c.colorKey);
      const baseGlow = getGlowForKey(c.colorKey);

      if (style === 'front') {
        attributes.color.setXYZ(i, baseCol.r, baseCol.g, baseCol.b);
        attributes.glow.setX(i, baseGlow);
        attributes.zoneId.setX(i, c.zoneId);
        attributes.twinklePhase.setX(i, c.twinkle || 0);
      } else if (style === 'extrude') {
        // Rich dark plum neon-sign casing: mix(#280f3d, baseColor, 0.32)
        // Kept below heavy bloom blowout so only front neon tubes bloom while 48° depth pops
        tmpColor.copy(extrudePlumColor).lerp(baseCol, 0.32);
        const sideGlow = 0.22 + 0.12 * c.layerT;
        attributes.color.setXYZ(i, tmpColor.r, tmpColor.g, tmpColor.b);
        attributes.glow.setX(i, sideGlow);
        attributes.zoneId.setX(i, c.zoneId);
        attributes.twinklePhase.setX(i, 0);
      } else if (style === 'back') {
        // Dimmed atmospheric violet/plum/rose luminescence
        tmpColor.copy(baseCol).lerp(backTintViolet, 0.24);
        attributes.color.setXYZ(i, tmpColor.r, tmpColor.g, tmpColor.b);
        attributes.glow.setX(i, baseGlow * 0.5);
        attributes.zoneId.setX(i, -1);
        attributes.twinklePhase.setX(i, 0);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    attributes.uvRect.needsUpdate = true;
    attributes.color.needsUpdate = true;
    attributes.glow.needsUpdate = true;
    attributes.zoneId.needsUpdate = true;
    attributes.twinklePhase.needsUpdate = true;
  };

  // Draw Call #1: Static Extruded Neon Sides (all EXTRUDE_LAYERS combined!)
  const staticExtrudeObj = createGlyphInstancedMesh({
    geometry: baseQuadGeo,
    count: Math.max(1, extrudeStaticCells.length),
    atlasTexture: glyphAtlas.texture,
    mode: 0.0,
    side: THREE.DoubleSide,
    transparent: false,
    depthWrite: true,
    renderOrder: 1,
  });
  populateStaticMesh(staticExtrudeObj, extrudeStaticCells, 'extrude');
  bouquetGroup.add(staticExtrudeObj.mesh);

  // Draw Call #2: Static Front Bright Neon Face
  const staticFrontObj = createGlyphInstancedMesh({
    geometry: baseQuadGeo,
    count: Math.max(1, frontCells.length),
    atlasTexture: glyphAtlas.texture,
    mode: 1.0,
    side: THREE.FrontSide,
    transparent: true,
    depthWrite: false,
    renderOrder: 2,
  });
  populateStaticMesh(staticFrontObj, frontCells, 'front');
  bouquetGroup.add(staticFrontObj.mesh);

  // Draw Call #3: Intentional Atmospheric Back Face (FrontSide rotated Math.PI around Y)
  const staticBackObj = createGlyphInstancedMesh({
    geometry: baseQuadGeo,
    count: Math.max(1, backCells.length),
    atlasTexture: glyphAtlas.texture,
    mode: 2.0,
    side: THREE.FrontSide,
    transparent: true,
    depthWrite: false,
    renderOrder: 2,
  });
  populateStaticMesh(staticBackObj, backCells, 'back');
  staticBackObj.mesh.rotation.y = Math.PI;
  bouquetGroup.add(staticBackObj.mesh);

  // -------------------------------------------------------------------------
  // 2. Dynamic Envelope InstancedMesh (Front + Extruded Plum Layers, Zero-Alloc Frame Updates)
  // -------------------------------------------------------------------------
  const envCellCount = envelopeBox.width * envelopeBox.height;
  const envExtrudeLayers = Math.max(5, Math.ceil(totalLayers * 0.6));
  const envExtrudeCount = envCellCount * envExtrudeLayers;
  const ENVELOPE_ZONE_ID = 5.0;

  // FrontSide culls envelope extrusion cleanly from the back (180°) while keeping full 3D depth across ±88°
  const envExtrudeObj = createGlyphInstancedMesh({
    geometry: baseQuadGeo,
    count: envExtrudeCount,
    atlasTexture: glyphAtlas.texture,
    mode: 0.0,
    side: THREE.FrontSide,
    transparent: false,
    depthWrite: true,
    renderOrder: 1,
  });
  bouquetGroup.add(envExtrudeObj.mesh);

  const envFrontObj = createGlyphInstancedMesh({
    geometry: baseQuadGeo,
    count: envCellCount,
    atlasTexture: glyphAtlas.texture,
    mode: 1.0,
    side: THREE.FrontSide,
    transparent: true,
    depthWrite: false,
    renderOrder: 2,
  });
  bouquetGroup.add(envFrontObj.mesh);

  // Precompute grid coordinates & base sculpted cone surface for every envelopeBox cell
  const envBasePositions = new Array(envCellCount);
  for (let er = 0; er < envelopeBox.height; er++) {
    const gridRow = envelopeBox.startRow + er;
    for (let ec = 0; ec < envelopeBox.width; ec++) {
      const gridCol = envelopeBox.startCol + ec;
      const idx = er * envelopeBox.width + ec;
      const { x, y } = gridToXY(gridCol, gridRow);
      const zCone = computeSculptZ(gridCol, gridRow, 'u');
      envBasePositions[idx] = { x, y, zCone, er, ec };
    }
  }

  let currentEnvelopeFrame = 0;

  // Reusable scratch objects for zero-allocation envelope frame updates
  const envScratchMatrix = new THREE.Matrix4();
  const envScratchPos = new THREE.Vector3();
  const envScratchScale = new THREE.Vector3();
  const envScratchColor = new THREE.Color();

  function setEnvelopeFrame(frameIndex) {
    const clamped = Math.max(0, Math.min(art.envelopeFrames.length - 1, Math.round(frameIndex)));
    currentEnvelopeFrame = clamped;
    const frame = art.envelopeFrames[clamped];

    const frontAttrs = envFrontObj.attributes;
    const extAttrs = envExtrudeObj.attributes;

    for (let er = 0; er < envelopeBox.height; er++) {
      const rowData = frame[er];
      const chars = rowData ? rowData.chars : '';
      const colors = rowData ? rowData.colors : '';

      for (let ec = 0; ec < envelopeBox.width; ec++) {
        const idx = er * envelopeBox.width + ec;
        const base = envBasePositions[idx];
        const ch = ec < chars.length ? chars[ec] : ' ';
        const colorKey = ec < colors.length ? colors[ec] : ' ';
        const visible = ch !== ' ' && colorKey !== ' ';

        // Envelope stationery sits crisply embossed right onto the front purple wrap surface;
        // surrounding tissue/wrap cells in rows 0..1 stay flush with the cone.
        const isStationery = colorKey === 'e' || colorKey === 'E' || colorKey === 'w';
        const relief = isStationery ? 0.055 : 0.0;
        const zFront = base.zCone + halfDepth + relief;

        if (!visible) {
          envScratchScale.set(0, 0, 0);
          envScratchPos.set(base.x, base.y, zFront);
          envScratchMatrix.compose(envScratchPos, tmpQuat, envScratchScale);
          envFrontObj.mesh.setMatrixAt(idx, envScratchMatrix);
          frontAttrs.uvRect.setXYZW(idx, 0, 0, 0, 0);
          frontAttrs.glow.setX(idx, 0);

          for (let l = 0; l < envExtrudeLayers; l++) {
            const eIdx = idx * envExtrudeLayers + l;
            envExtrudeObj.mesh.setMatrixAt(eIdx, envScratchMatrix);
            extAttrs.uvRect.setXYZW(eIdx, 0, 0, 0, 0);
            extAttrs.glow.setX(eIdx, 0);
          }
          continue;
        }

        const uv = getUvRect(ch);
        const col = getColorForKey(colorKey);
        const glow = getGlowForKey(colorKey);
        const zone = isStationery || er >= 2 ? ENVELOPE_ZONE_ID : -1.0;

        // Front envelope glyph
        envScratchScale.set(1, 1, 1);
        envScratchPos.set(base.x, base.y, zFront + 0.012);
        envScratchMatrix.compose(envScratchPos, tmpQuat, envScratchScale);
        envFrontObj.mesh.setMatrixAt(idx, envScratchMatrix);

        frontAttrs.uvRect.setXYZW(idx, uv[0], uv[1], uv[2], uv[3]);
        frontAttrs.color.setXYZ(idx, col.r, col.g, col.b);
        frontAttrs.glow.setX(idx, glow);
        frontAttrs.zoneId.setX(idx, zone);
        frontAttrs.twinklePhase.setX(idx, 0);

        // Extruded plum depth layers seamlessly bridging envelope to the cone core
        envScratchColor.copy(extrudePlumColor).lerp(col, 0.32);
        const zStart = base.zCone - 0.02;
        for (let l = 0; l < envExtrudeLayers; l++) {
          const eIdx = idx * envExtrudeLayers + l;
          const t = envExtrudeLayers > 1 ? l / (envExtrudeLayers - 1) : 1.0;
          const zL = zStart + t * (zFront - zStart);
          envScratchPos.set(base.x, base.y, zL);
          envScratchMatrix.compose(envScratchPos, tmpQuat, envScratchScale);
          envExtrudeObj.mesh.setMatrixAt(eIdx, envScratchMatrix);

          extAttrs.uvRect.setXYZW(eIdx, uv[0], uv[1], uv[2], uv[3]);
          extAttrs.color.setXYZ(eIdx, envScratchColor.r, envScratchColor.g, envScratchColor.b);
          extAttrs.glow.setX(eIdx, 0.22 + 0.12 * t);
          extAttrs.zoneId.setX(eIdx, zone);
          extAttrs.twinklePhase.setX(eIdx, 0);
        }
      }
    }

    envFrontObj.mesh.instanceMatrix.needsUpdate = true;
    frontAttrs.uvRect.needsUpdate = true;
    frontAttrs.color.needsUpdate = true;
    frontAttrs.glow.needsUpdate = true;
    frontAttrs.zoneId.needsUpdate = true;

    envExtrudeObj.mesh.instanceMatrix.needsUpdate = true;
    extAttrs.uvRect.needsUpdate = true;
    extAttrs.color.needsUpdate = true;
    extAttrs.glow.needsUpdate = true;
    extAttrs.zoneId.needsUpdate = true;
  }

  // Initialize closed envelope (Frame 0)
  setEnvelopeFrame(0);

  // -------------------------------------------------------------------------
  // 3. 3D Rising Letter Card (Child of bouquetGroup, tucked inside envelope slot)
  // -------------------------------------------------------------------------
  const envelopeLipPos = gridToXY(
    envelopeBox.startCol + (envelopeBox.width - 1) * 0.5,
    envelopeBox.startRow + 2
  );
  const envelopeCenterZ = computeSculptZ(31.5, envelopeBox.startRow + 3, 'u') + halfDepth;
  const envelopeLipY = envelopeLipPos.y;

  const risingLetterGroup = new THREE.Group();
  risingLetterGroup.visible = false;
  bouquetGroup.add(risingLetterGroup);

  const cardStepX = STEP_X * 0.84;
  const cardStepY = STEP_Y * 0.86;
  const cardCols = RISING_LETTER_ROWS[0].chars.length;
  const cardRowsCount = RISING_LETTER_ROWS.length;
  const cardW = cardCols * cardStepX + 0.16;
  const cardH = cardRowsCount * cardStepY + 0.14;

  const cardBackingGeo = new THREE.PlaneGeometry(cardW, cardH);
  const cardBackingMat = new THREE.ShaderMaterial({
    vertexShader: CARD_BACKING_VERTEX_SHADER,
    fragmentShader: CARD_BACKING_FRAGMENT_SHADER,
    uniforms: {
      uClipY: { value: envelopeLipY },
      uOpacity: { value: 0.0 },
      uFlicker: { value: 1.0 },
      uRiseOffsetY: { value: envelopeLipY - cardH * 0.6 },
    },
    side: THREE.DoubleSide,
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  const cardBackingMesh = new THREE.Mesh(cardBackingGeo, cardBackingMat);
  cardBackingMesh.position.set(0, 0, -0.015);
  cardBackingMesh.renderOrder = 3;
  risingLetterGroup.add(cardBackingMesh);

  const cardGlyphCells = [];
  for (let r = 0; r < cardRowsCount; r++) {
    const rowData = RISING_LETTER_ROWS[r];
    for (let c = 0; c < rowData.chars.length; c++) {
      const ch = rowData.chars[c];
      const colorKey = rowData.colors[c];
      if (ch !== ' ' && colorKey !== ' ') {
        const cx = (c - (cardCols - 1) * 0.5) * cardStepX;
        const cy = ((cardRowsCount - 1) * 0.5 - r) * cardStepY;
        cardGlyphCells.push({ x: cx, y: cy, z: 0.008, ch, colorKey });
      }
    }
  }

  const cardGlyphQuadGeo = new THREE.PlaneGeometry(
    cardStepX * QUAD_PAD_SCALE,
    cardStepY * QUAD_PAD_SCALE
  );
  const risingGlyphObj = createGlyphInstancedMesh({
    geometry: cardGlyphQuadGeo,
    count: Math.max(1, cardGlyphCells.length),
    atlasTexture: glyphAtlas.texture,
    mode: 3.0,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    renderOrder: 4,
    clipY: envelopeLipY,
  });

  for (let i = 0; i < cardGlyphCells.length; i++) {
    const cell = cardGlyphCells[i];
    tmpPos.set(cell.x, cell.y, cell.z);
    tmpScale.set(1, 1, 1);
    tmpMatrix.compose(tmpPos, tmpQuat, tmpScale);
    risingGlyphObj.mesh.setMatrixAt(i, tmpMatrix);

    const uv = getUvRect(cell.ch);
    const col = getColorForKey(cell.colorKey);
    const glow = getGlowForKey(cell.colorKey);
    risingGlyphObj.attributes.uvRect.setXYZW(i, uv[0], uv[1], uv[2], uv[3]);
    risingGlyphObj.attributes.color.setXYZ(i, col.r, col.g, col.b);
    risingGlyphObj.attributes.glow.setX(i, glow * 1.04);
    risingGlyphObj.attributes.zoneId.setX(i, -1);
    risingGlyphObj.attributes.twinklePhase.setX(i, cell.colorKey === 'k' ? i * 1.2 + 0.5 : 0);
  }
  risingGlyphObj.mesh.instanceMatrix.needsUpdate = true;
  risingGlyphObj.attributes.uvRect.needsUpdate = true;
  risingGlyphObj.attributes.color.needsUpdate = true;
  risingGlyphObj.attributes.glow.needsUpdate = true;
  risingGlyphObj.attributes.zoneId.needsUpdate = true;
  risingGlyphObj.attributes.twinklePhase.needsUpdate = true;
  risingLetterGroup.add(risingGlyphObj.mesh);

  const cardRestY = envelopeLipY - cardH * 0.62;
  const cardRisenY = envelopeLipY + cardH * 0.72;
  const cardRestZ = envelopeCenterZ + 0.025;
  const cardRisenZ = envelopeCenterZ + 0.19;

  let risingLetterState = 'hidden';
  let riseProgress = 0;
  let riseTarget = 0;

  function applyRisingCardTransform(p, elapsed) {
    const clamped = Math.max(0, Math.min(1, p));
    const eased = 1 - Math.pow(1 - clamped, 3);
    const floatY =
      risingLetterState === 'open' && !isReducedMotion() ? Math.sin(elapsed * 2.1) * 0.035 : 0;
    const yPos = cardRestY + (cardRisenY - cardRestY) * eased + floatY;
    const zPos = cardRestZ + (cardRisenZ - cardRestZ) * eased;
    const opacity = Math.min(1, clamped * 1.6);

    risingLetterGroup.visible = clamped > 0.005;
    risingLetterGroup.position.set(envelopeLipPos.x, yPos, zPos);

    cardBackingMat.uniforms.uRiseOffsetY.value = yPos;
    cardBackingMat.uniforms.uOpacity.value = opacity;
    risingGlyphObj.material.uniforms.uRiseOffsetY.value = yPos;
    risingGlyphObj.material.uniforms.uOpacity.value = opacity;
  }

  function setRisingLetterState(state) {
    const valid =
      state === 'hidden' || state === 'rising' || state === 'open' || state === 'tucking'
        ? state
        : 'hidden';
    risingLetterState = valid;

    if (valid === 'hidden') {
      riseTarget = 0;
      riseProgress = 0;
      applyRisingCardTransform(0, elapsedTime);
    } else if (valid === 'rising') {
      riseTarget = 1;
      if (isReducedMotion()) {
        riseProgress = 1;
        applyRisingCardTransform(1, elapsedTime);
      }
    } else if (valid === 'open') {
      riseTarget = 1;
      riseProgress = 1;
      applyRisingCardTransform(1, elapsedTime);
    } else if (valid === 'tucking') {
      riseTarget = 0;
      if (isReducedMotion()) {
        riseProgress = 0;
        applyRisingCardTransform(0, elapsedTime);
      }
    }
  }

  // -------------------------------------------------------------------------
  // 4. Reflective Velvet Floor Halo (1 draw call)
  // -------------------------------------------------------------------------
  const floorGeo = new THREE.PlaneGeometry(9.4, 9.4);
  const floorMat = new THREE.ShaderMaterial({
    vertexShader: FLOOR_HALO_VERTEX_SHADER,
    fragmentShader: FLOOR_HALO_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uSpinY: { value: 0 },
      uFlicker: { value: 1 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.rotation.x = -Math.PI * 0.5;
  floorMesh.position.set(0, -4.52, 0);
  floorMesh.renderOrder = 0;
  scene.add(floorMesh);

  // -------------------------------------------------------------------------
  // 5. Gentle 3D Orbiting ASCII Sparkle Particles (1 draw call)
  // -------------------------------------------------------------------------
  const SPARKLE_COUNT = 38;
  const sparklePositions = new Float32Array(SPARKLE_COUNT * 3);
  const sparkleColors = new Float32Array(SPARKLE_COUNT * 3);
  const sparkleSizes = new Float32Array(SPARKLE_COUNT);
  const sparklePhases = new Float32Array(SPARKLE_COUNT);
  const sparkleSpeeds = new Float32Array(SPARKLE_COUNT);

  const sparklePalette = [
    linearPalette.k,
    linearPalette.p,
    linearPalette.v,
    linearPalette.P,
    linearPalette.g,
  ];

  // Deterministic golden-angle spiral distribution so particles look art-directed & balanced
  const GOLDEN_ANGLE = 2.399963229728653;
  for (let i = 0; i < SPARKLE_COUNT; i++) {
    const t = (i + 0.5) / SPARKLE_COUNT;
    const angle = i * GOLDEN_ANGLE;
    const radius = 3.15 + ((i * 19) % 11) * 0.24;
    const height = -3.6 + t * 8.1;

    sparklePositions[i * 3] = Math.cos(angle) * radius;
    sparklePositions[i * 3 + 1] = height;
    sparklePositions[i * 3 + 2] = Math.sin(angle) * radius;

    const c = sparklePalette[i % sparklePalette.length];
    sparkleColors[i * 3] = c.r;
    sparkleColors[i * 3 + 1] = c.g;
    sparkleColors[i * 3 + 2] = c.b;

    sparkleSizes[i] = 5.2 + ((i * 7) % 5) * 1.5;
    sparklePhases[i] = i * 1.13;
    sparkleSpeeds[i] = (i % 2 === 0 ? 1 : -1) * (0.08 + ((i * 5) % 7) * 0.018);
  }

  const sparkleGeo = new THREE.BufferGeometry();
  sparkleGeo.setAttribute('position', new THREE.BufferAttribute(sparklePositions, 3));
  sparkleGeo.setAttribute('aColor', new THREE.BufferAttribute(sparkleColors, 3));
  sparkleGeo.setAttribute('aSize', new THREE.BufferAttribute(sparkleSizes, 1));
  sparkleGeo.setAttribute('aPhase', new THREE.BufferAttribute(sparklePhases, 1));
  sparkleGeo.setAttribute('aSpeed', new THREE.BufferAttribute(sparkleSpeeds, 1));

  const sparkleMat = new THREE.ShaderMaterial({
    vertexShader: SPARKLE_VERTEX_SHADER,
    fragmentShader: SPARKLE_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uMotionScale: { value: isReducedMotion() ? 0.0 : 1.0 },
      uFlicker: { value: 1.0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const sparklePoints = new THREE.Points(sparkleGeo, sparkleMat);
  sparklePoints.renderOrder = 3;
  scene.add(sparklePoints);

  // -------------------------------------------------------------------------
  // 6. Lightweight Invisible Raycast Hit Planes (Layer 1 => 0 GPU draw calls!)
  // -------------------------------------------------------------------------
  const hitMaterial = new THREE.MeshBasicMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    colorWrite: false,
  });

  const hitMeshes = [];
  const bloomAnchorLocals = [];

  for (let i = 0; i < bloomZones.length; i++) {
    const z = bloomZones[i];
    const centerCol = (z.colStart + z.colEnd) * 0.5;
    const centerRow = (z.rowStart + z.rowEnd) * 0.5;
    const widthCols = z.colEnd - z.colStart + 1.4;
    const heightRows = z.rowEnd - z.rowStart + 1.2;

    const { x, y } = gridToXY(centerCol, centerRow);
    const zSurf = computeSculptZ(centerCol, centerRow, 'P') + halfDepth + 0.04;

    const geo = new THREE.PlaneGeometry(widthCols * STEP_X, heightRows * STEP_Y);
    const hitMesh = new THREE.Mesh(geo, hitMaterial);
    hitMesh.position.set(x, y, zSurf);
    hitMesh.layers.set(1);
    hitMesh.userData = { type: 'bloom', index: z.index };
    bouquetGroup.add(hitMesh);
    hitMeshes.push(hitMesh);

    bloomAnchorLocals[z.index] = new THREE.Vector3(x, y, zSurf);
  }

  // Envelope hit plane covering envelopeBox (centered right over the wax seal / body)
  const envHitCenterCol = envelopeBox.startCol + (envelopeBox.width - 1) * 0.5;
  const envHitCenterRow = envelopeBox.startRow + 3.6;
  const envHitPos = gridToXY(envHitCenterCol, envHitCenterRow);
  const envHitZ = computeSculptZ(envHitCenterCol, envHitCenterRow, 'u') + halfDepth + 0.08;
  const envHitGeo = new THREE.PlaneGeometry(
    (envelopeBox.width + 1.0) * STEP_X,
    (envelopeBox.height - 0.6) * STEP_Y
  );
  const envHitMesh = new THREE.Mesh(envHitGeo, hitMaterial);
  envHitMesh.position.set(envHitPos.x, envHitPos.y, envHitZ);
  envHitMesh.layers.set(1);
  envHitMesh.userData = { type: 'envelope', index: 0 };
  bouquetGroup.add(envHitMesh);
  hitMeshes.push(envHitMesh);

  // Anchor right inside the upper-center of the envelope hit plane (ideal for both clicks & petal bursts)
  const envScreenAnchorLocal = new THREE.Vector3(
    envHitPos.x,
    gridToXY(envHitCenterCol, envelopeBox.startRow + 3.2).y,
    envHitZ
  );

  // Raycaster restricted exclusively to Layer 1 hit planes
  const raycaster = new THREE.Raycaster();
  raycaster.layers.set(1);
  const pointerNdc = new THREE.Vector2();

  // -------------------------------------------------------------------------
  // 7. Dynamic Camera Framing & Resize Handling (Desktop & 375px Mobile Safe)
  // -------------------------------------------------------------------------
  function updateCameraFraming(width, height) {
    const safeW = Math.max(1, width);
    const safeH = Math.max(1, height);
    const aspect = safeW / safeH;

    camera.aspect = aspect;
    const vFovRad = THREE.MathUtils.degToRad(camera.fov);
    const tanHalfV = Math.tan(vFovRad * 0.5);
    const tanHalfH = tanHalfV * aspect;

    // Fit full 64x36 bouquet + floor glow halo + bloom breathing room cleanly on any aspect ratio
    const halfVisualH = 4.92;
    const halfVisualW = 4.48;
    const distV = halfVisualH / tanHalfV + 0.72;
    const distH = halfVisualW / tanHalfH + 0.72;
    const camZ = Math.max(distV, distH);

    camera.position.set(0, 0.44, camZ);
    camera.lookAt(0, -0.22, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
  }

  function resize() {
    const width = Math.max(1, container.clientWidth || initialWidth);
    const height = Math.max(1, container.clientHeight || initialHeight);
    const pr = Math.min(window.devicePixelRatio || 1, 2);

    renderer.setPixelRatio(pr);
    renderer.setSize(width, height, false);
    composer.setPixelRatio(pr);
    composer.setSize(width, height);

    const halfW = Math.max(1, Math.floor(width * 0.5));
    const halfH = Math.max(1, Math.floor(height * 0.5));
    bloomPass.resolution.set(halfW, halfH);
    bloomPass.setSize(halfW, halfH);

    sparkleMat.uniforms.uPixelRatio.value = pr;

    updateCameraFraming(width, height);
  }

  updateCameraFraming(initialWidth, initialHeight);

  let resizeObserver = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      if (!disposed) resize();
    });
    resizeObserver.observe(container);
  }
  window.addEventListener('resize', resize);

  // -------------------------------------------------------------------------
  // 8. Rotation, Drag-with-Inertia, Tilt, Hover Pause & Ease-to-Front Physics
  // -------------------------------------------------------------------------
  const AUTO_SPIN_SPEED = TWO_PI / ROTATION_PERIOD_SECONDS;
  const DRAG_THRESHOLD_PX = 6;
  const DRAG_SENSITIVITY = 0.0085;

  let spinY = isReducedMotion() ? -0.22 : 0.0;
  let tiltX = isReducedMotion() ? 0.05 : 0.0;
  let tiltZ = 0.0;
  let targetTiltX = isReducedMotion() ? 0.05 : 0.0;
  let targetTiltZ = 0.0;
  let angularVelY = 0.0;
  let autoSpinBlend = isReducedMotion() ? 0.0 : AUTO_SPIN_SPEED;

  let letterActive = false;
  let isHovering = false;
  let holdDragAngle = false;
  let isPointerDown = false;
  let isDragging = false;
  let activePointerId = null;
  let downX = 0;
  let downY = 0;
  let lastPointerX = 0;
  let lastPointerTime = 0;
  let pointerTravel = 0;

  let hoveredTarget = null;
  let hoverStrength = 0;
  let pulseZoneId = -1;
  let pulseStrength = 0;

  let easeAnim = null;

  let elapsedTime = 0;
  let flickerElapsed = isReducedMotion() ? 2.0 : 0.0;
  let flickerProgress = isReducedMotion() ? 1.0 : evaluateNeonFlicker(0);

  function cancelEaseAnim() {
    if (easeAnim) {
      const resolve = easeAnim.resolve;
      easeAnim = null;
      resolve();
    }
  }

  function easeToFront(durationMs = 420) {
    cancelEaseAnim();
    angularVelY = 0;
    autoSpinBlend = 0;
    holdDragAngle = false;
    targetTiltX = 0;
    targetTiltZ = 0;

    const targetY = nearestFrontAngle(spinY);
    const delta = targetY - spinY;

    if (isReducedMotion() || durationMs <= 0 || Math.abs(delta) < 0.006) {
      spinY = targetY;
      tiltX = 0;
      tiltZ = 0;
      bouquetGroup.rotation.set(tiltX, spinY, tiltZ);
      bouquetGroup.updateMatrixWorld(true);
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      easeAnim = {
        startY: spinY,
        targetY,
        startTiltX: tiltX,
        startTiltZ: tiltZ,
        startMs: performance.now(),
        durationMs,
        resolve,
      };
    });
  }

  function setLetterActive(active) {
    letterActive = Boolean(active);
    isHovering = false;
    holdDragAngle = false;
    hoveredTarget = null;
    updateCursorClasses();
    if (letterActive) {
      targetTiltX = 0;
      targetTiltZ = 0;
    } else if (isReducedMotion()) {
      targetTiltX = 0.05;
      targetTiltZ = 0;
    }
  }

  // Screen-space projection helpers for petal bursts and testing
  const projVec = new THREE.Vector3();

  function projectLocalToScreen(localPoint) {
    bouquetGroup.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    projVec.copy(localPoint).applyMatrix4(bouquetGroup.matrixWorld).project(camera);
    const rect = renderer.domElement.getBoundingClientRect();
    return {
      x: rect.left + (projVec.x * 0.5 + 0.5) * rect.width,
      y: rect.top + (-projVec.y * 0.5 + 0.5) * rect.height,
    };
  }

  function getEnvelopeScreenCoords() {
    return projectLocalToScreen(envScreenAnchorLocal);
  }

  function getBloomScreenCoords(index) {
    const anchor = bloomAnchorLocals[index] || bloomAnchorLocals[0];
    if (!anchor) return getEnvelopeScreenCoords();
    return projectLocalToScreen(anchor);
  }

  function performRaycast(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    bouquetGroup.updateMatrixWorld(true);
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(hitMeshes, false);
    if (hits.length === 0) return null;

    // Prefer envelope if overlapping or closest hit
    for (let i = 0; i < hits.length; i++) {
      if (hits[i].object.userData?.type === 'envelope') {
        return { type: 'envelope', index: 0 };
      }
    }
    const first = hits[0].object.userData;
    return first ? { type: first.type, index: first.index } : null;
  }

  function updateCursorClasses() {
    container.classList.toggle('is-dragging', isDragging);
    container.classList.toggle('is-interactive-hover', Boolean(hoveredTarget) && !isDragging);
  }

  function updateTiltFromPointer(clientX, clientY) {
    if (letterActive || isReducedMotion()) return;
    const rect = container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((clientY - rect.top) / rect.height) * 2 - 1;
    targetTiltX = THREE.MathUtils.clamp(ny * 0.14, -0.16, 0.16);
    targetTiltZ = THREE.MathUtils.clamp(-nx * 0.08, -0.1, 0.1);
  }

  // Pointer handlers
  function onPointerEnter(e) {
    if (e.pointerType !== 'touch') {
      isHovering = true;
      holdDragAngle = false;
    }
    updateTiltFromPointer(e.clientX, e.clientY);
  }

  function onPointerDown(e) {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
    cancelEaseAnim();
    isPointerDown = true;
    isDragging = false;
    activePointerId = e.pointerId;
    downX = e.clientX;
    downY = e.clientY;
    lastPointerX = e.clientX;
    lastPointerTime = performance.now();
    pointerTravel = 0;
    angularVelY = 0;

    if (e.pointerType === 'touch') {
      isHovering = true;
    }

    try {
      container.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without active pointer capture support
    }
  }

  function onPointerMove(e) {
    if (e.pointerType !== 'touch') {
      isHovering = true;
    }

    updateTiltFromPointer(e.clientX, e.clientY);

    if (isPointerDown && (activePointerId === null || e.pointerId === activePointerId)) {
      const dx = e.clientX - lastPointerX;
      const totalDx = e.clientX - downX;
      const totalDy = e.clientY - downY;
      pointerTravel = Math.hypot(totalDx, totalDy);

      if (!isDragging && pointerTravel >= DRAG_THRESHOLD_PX) {
        isDragging = true;
        holdDragAngle = true;
        hoveredTarget = null;
        updateCursorClasses();
      }

      if (isDragging) {
        const now = performance.now();
        const dtMs = Math.max(8, now - lastPointerTime);
        const deltaAngle = dx * DRAG_SENSITIVITY;
        spinY += deltaAngle;
        const instantVel = deltaAngle / (dtMs / 1000);
        angularVelY = THREE.MathUtils.clamp(angularVelY * 0.45 + instantVel * 0.55, -14, 14);
        lastPointerTime = now;
      }

      lastPointerX = e.clientX;
      return;
    }

    // Idle hover raycasting
    if (e.pointerType !== 'touch') {
      hoveredTarget = performRaycast(e.clientX, e.clientY);
      updateCursorClasses();
    }
  }

  function finishPointerInteraction(e, cancelled = false) {
    if (!isPointerDown) return;
    if (activePointerId !== null && e.pointerId !== activePointerId) return;

    const wasDrag = isDragging || pointerTravel >= DRAG_THRESHOLD_PX;
    isPointerDown = false;
    isDragging = false;

    try {
      if (activePointerId !== null && container.hasPointerCapture?.(activePointerId)) {
        container.releasePointerCapture(activePointerId);
      }
    } catch {
      // Ignore synthetic event cleanup errors
    }
    activePointerId = null;

    if (e.pointerType === 'touch') {
      isHovering = false;
      holdDragAngle = false;
      targetTiltX = isReducedMotion() ? 0.05 : 0;
      targetTiltZ = 0;
    }

    if (!cancelled && !wasDrag) {
      const hit = performRaycast(e.clientX, e.clientY);
      if (hit) {
        if (hit.type === 'envelope') {
          pulseZoneId = ENVELOPE_ZONE_ID;
          pulseStrength = 1.0;
          holdDragAngle = false;
          onEnvelopeClick?.(e.clientX, e.clientY);
        } else if (hit.type === 'bloom') {
          pulseZoneId = hit.index;
          pulseStrength = 1.0;
          onBloomClick?.(hit.index, e.clientX, e.clientY);
        }
      }
    }

    updateCursorClasses();
  }

  function onPointerUp(e) {
    finishPointerInteraction(e, false);
  }

  function onPointerCancel(e) {
    finishPointerInteraction(e, true);
  }

  function onPointerLeave(e) {
    if (e.pointerType !== 'touch') {
      isHovering = false;
      holdDragAngle = false;
    }
    hoveredTarget = null;
    if (!letterActive) {
      targetTiltX = isReducedMotion() ? 0.05 : 0;
      targetTiltZ = 0;
    }
    updateCursorClasses();
  }

  function onContextLost(e) {
    e.preventDefault();
  }

  container.addEventListener('pointerenter', onPointerEnter);
  container.addEventListener('pointerdown', onPointerDown);
  container.addEventListener('pointermove', onPointerMove);
  container.addEventListener('pointerup', onPointerUp);
  container.addEventListener('pointercancel', onPointerCancel);
  container.addEventListener('pointerleave', onPointerLeave);
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);

  // Shared uniform update helper
  const glyphMaterials = [
    staticExtrudeObj.material,
    staticFrontObj.material,
    staticBackObj.material,
    envExtrudeObj.material,
    envFrontObj.material,
    risingGlyphObj.material,
  ];

  function syncUniformsAndRender() {
    bouquetGroup.rotation.set(tiltX, spinY, tiltZ);
    bouquetGroup.updateMatrixWorld(true);

    const hoverZoneVal = hoveredTarget
      ? hoveredTarget.type === 'envelope'
        ? ENVELOPE_ZONE_ID
        : hoveredTarget.index
      : -1.0;

    for (let i = 0; i < glyphMaterials.length; i++) {
      const u = glyphMaterials[i].uniforms;
      u.uFlicker.value = flickerProgress;
      u.uTime.value = elapsedTime;
      u.uHoverHighlight.value.set(hoverZoneVal, hoverStrength, pulseZoneId, pulseStrength);
    }

    cardBackingMat.uniforms.uFlicker.value = flickerProgress;
    floorMat.uniforms.uTime.value = elapsedTime;
    floorMat.uniforms.uSpinY.value = spinY;
    floorMat.uniforms.uFlicker.value = flickerProgress;

    sparkleMat.uniforms.uTime.value = elapsedTime;
    sparkleMat.uniforms.uMotionScale.value = isReducedMotion() ? 0.0 : 1.0;
    sparkleMat.uniforms.uFlicker.value = flickerProgress;

    composer.render();
  }

  // -------------------------------------------------------------------------
  // 9. Animation Loop
  // -------------------------------------------------------------------------
  let disposed = false;
  let rafId = 0;
  let lastFrameMs = performance.now();

  function tick(nowMs) {
    if (disposed) return;
    rafId = window.requestAnimationFrame(tick);

    const wallNow = performance.now();
    const dt = Math.min(0.1, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
    lastFrameMs = nowMs;

    const reduced = isReducedMotion();
    if (!reduced) {
      elapsedTime += dt;
    }

    // Neon turn-on flicker envelope (~1.05s, skipped immediately on reduced motion)
    if (reduced) {
      flickerProgress = 1.0;
    } else if (flickerElapsed < 1.05) {
      flickerElapsed += dt;
      flickerProgress = evaluateNeonFlicker(flickerElapsed);
    } else {
      flickerProgress = 1.0;
    }

    // Rotation & tilt state machine
    if (easeAnim) {
      const t = Math.min(1, Math.max(0, (wallNow - easeAnim.startMs) / easeAnim.durationMs));
      // Cubic ease-out
      const ease = 1 - Math.pow(1 - t, 3);
      spinY = easeAnim.startY + (easeAnim.targetY - easeAnim.startY) * ease;
      tiltX = easeAnim.startTiltX * (1 - ease);
      tiltZ = easeAnim.startTiltZ * (1 - ease);
      if (t >= 1) {
        const done = easeAnim.resolve;
        easeAnim = null;
        done();
      }
    } else if (isDragging) {
      // Directly driven by pointermove; keep subtle tilt damped
      const tiltLerp = 1 - Math.exp(-8 * dt);
      tiltX += (targetTiltX - tiltX) * tiltLerp;
      tiltZ += (targetTiltZ - tiltZ) * tiltLerp;
    } else if (letterActive) {
      // Pause spin and smoothly hold front-facing while envelope/letter is active
      angularVelY = 0;
      autoSpinBlend = 0;
      const frontY = nearestFrontAngle(spinY);
      const k = 1 - Math.exp(-7.5 * dt);
      spinY += (frontY - spinY) * k;
      tiltX += (0 - tiltX) * k;
      tiltZ += (0 - tiltZ) * k;
    } else if (isHovering && !holdDragAngle && !reduced) {
      // Pointer hovering (not dragging): pause auto-spin and ease smoothly to front-facing
      angularVelY *= Math.exp(-10 * dt);
      autoSpinBlend *= Math.exp(-8 * dt);
      const frontY = nearestFrontAngle(spinY);
      const k = 1 - Math.exp(-5.0 * dt);
      spinY += (frontY - spinY) * k;
      const tiltLerp = 1 - Math.exp(-6 * dt);
      tiltX += (targetTiltX - tiltX) * tiltLerp;
      tiltZ += (targetTiltZ - tiltZ) * tiltLerp;
    } else {
      // Coasting from drag inertia + blending smoothly back into continuous 360° auto-spin
      if (Math.abs(angularVelY) > 0.0005) {
        spinY += angularVelY * dt;
        angularVelY *= Math.exp(-3.1 * dt);
      } else {
        angularVelY = 0;
      }

      if (!reduced && !holdDragAngle) {
        const blendK = 1 - Math.exp(-2.8 * dt);
        autoSpinBlend += (AUTO_SPIN_SPEED - autoSpinBlend) * blendK;
        spinY += autoSpinBlend * dt;
      } else {
        autoSpinBlend = 0;
      }

      const tiltLerp = 1 - Math.exp(-5 * dt);
      tiltX += (targetTiltX - tiltX) * tiltLerp;
      tiltZ += (targetTiltZ - tiltZ) * tiltLerp;
    }

    // Hover & bloom click glow transitions
    const targetHover = hoveredTarget && !isDragging ? 1.0 : 0.0;
    hoverStrength += (targetHover - hoverStrength) * (1 - Math.exp(-10 * dt));
    if (pulseStrength > 0.001) {
      pulseStrength *= Math.exp(-3.4 * dt);
    } else {
      pulseStrength = 0;
      pulseZoneId = -1;
    }

    // 3D Rising Letter smooth rise/tuck
    if (Math.abs(riseTarget - riseProgress) > 0.001) {
      const speed = riseTarget > riseProgress ? 1 / 0.34 : 1 / 0.26;
      if (riseTarget > riseProgress) {
        riseProgress = Math.min(riseTarget, riseProgress + dt * speed);
      } else {
        riseProgress = Math.max(riseTarget, riseProgress - dt * speed);
      }
      applyRisingCardTransform(riseProgress, elapsedTime);
    } else if (risingLetterState === 'open') {
      applyRisingCardTransform(1, elapsedTime);
    }

    syncUniformsAndRender();
  }

  // Render initial frame immediately and start RAF loop
  syncUniformsAndRender();
  rafId = window.requestAnimationFrame(tick);

  // Programmatic angle setter (for debugging & deterministic visual captures)
  function setAngleY(radians) {
    cancelEaseAnim();
    spinY = Number(radians) || 0;
    tiltX = 0;
    tiltZ = 0;
    targetTiltX = 0;
    targetTiltZ = 0;
    angularVelY = 0;
    flickerElapsed = 2.0;
    flickerProgress = 1.0;
    syncUniformsAndRender();
  }

  function getDebugState() {
    return {
      angleY: spinY,
      normalizedAngleY: normalizeAngle(spinY),
      tiltX,
      tiltZ,
      angularVelY,
      drawCalls: lastSceneDrawCalls,
      envelopeFrame: currentEnvelopeFrame,
      risingLetterState,
      letterActive,
      isHovering,
      isDragging,
      reducedMotion: isReducedMotion(),
      flickerProgress,
      hoveredTarget: hoveredTarget ? { ...hoveredTarget } : null,
    };
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelEaseAnim();

    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }

    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
    window.removeEventListener('resize', resize);

    container.removeEventListener('pointerenter', onPointerEnter);
    container.removeEventListener('pointerdown', onPointerDown);
    container.removeEventListener('pointermove', onPointerMove);
    container.removeEventListener('pointerup', onPointerUp);
    container.removeEventListener('pointercancel', onPointerCancel);
    container.removeEventListener('pointerleave', onPointerLeave);
    renderer.domElement.removeEventListener('webglcontextlost', onContextLost);

    container.classList.remove('is-dragging', 'is-interactive-hover');

    baseQuadGeo.dispose();
    cardGlyphQuadGeo.dispose();
    cardBackingGeo.dispose();
    cardBackingMat.dispose();
    floorGeo.dispose();
    floorMat.dispose();
    sparkleGeo.dispose();
    sparkleMat.dispose();
    hitMaterial.dispose();

    for (let i = 0; i < hitMeshes.length; i++) {
      hitMeshes[i].geometry.dispose();
    }

    staticExtrudeObj.geometry.dispose();
    staticExtrudeObj.material.dispose();
    staticFrontObj.geometry.dispose();
    staticFrontObj.material.dispose();
    staticBackObj.geometry.dispose();
    staticBackObj.material.dispose();
    envExtrudeObj.geometry.dispose();
    envExtrudeObj.material.dispose();
    envFrontObj.geometry.dispose();
    envFrontObj.material.dispose();
    risingGlyphObj.geometry.dispose();
    risingGlyphObj.material.dispose();

    glyphAtlas.dispose();
    bloomPass.dispose();
    outputPass.dispose?.();
    composer.dispose();
    renderer.dispose();

    if (renderer.domElement.parentNode === container) {
      container.removeChild(renderer.domElement);
    }
  }

  return {
    setEnvelopeFrame,
    setRisingLetterState,
    setLetterActive,
    easeToFront,
    getEnvelopeScreenCoords,
    getBloomScreenCoords,
    getDebugState,
    setAngleY,
    dispose,
  };
}
