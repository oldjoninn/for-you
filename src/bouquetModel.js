// ============================================================================
//  3D model of the garden bouquets: stargazer lilies, poinsettias, peonies,
//  cosmos, chrysanthemums, paperwhite narcissus, carnations, violets, daisies,
//  lily of the valley, roses, larkspur, poppies, or an empty wrap. Draws into
//  the cols x rows colorCtx and idCtx with a per-cell Z-buffer.
// ============================================================================

export const BLOOM_DURATION = 8;
export const LILY_COUNT = 5;
// total lilies including the two back facing ones
export const LILY_TOTAL = 7;

export const ID = {
  NONE: 0,
  LILY_BASE: 1, // lilies 1..7 front five map to config.bloomWhispers back two reuse whispers via getLilyWhisperIndex
  BUD: 8,
  STEM: 9,
  WRAP: 10,
  BUTTERFLY: 11,
  ENVELOPE: 12,
};

const ENVELOPE_START = 6.4;
const ENVELOPE_END = 7.75;

const PI = Math.PI;
const TWO_PI = Math.PI * 2;

// World-space bounding dimensions for dual-constraint viewport fitting
// width covers the widest silhouette at any yaw so the fit never pulses while turning
const WORLD_WIDTH = 1.58;
const WORLD_HEIGHT = 2.04;
const CAM_DIST = 5.4;

// Detect little-endian host once for single-store Uint32 RGBA pixel writes
const IS_LE = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;

// Pre-normalized directional light vectors
const L1X = -0.32, L1Y = 0.54, L1Z = 0.778;
const L2X = 0.55, L2Y = 0.16, L2Z = 0.819;
const H1X = -0.174, H1Y = 0.293, H1Z = 0.940;

// Material IDs used by the triangle rasterizer
const MAT_PETAL = 1;
const MAT_LEAF = 2;
const MAT_PAPER = 3;
const MAT_SATIN = 4;
const MAT_BUD = 5;
const MAT_ENV_BODY = 6;
const MAT_ENV_FLAP = 7;
const MAT_ENV_LETTER = 8;
const MAT_BUTTERFLY = 9;
const MAT_BRACT = 10;
const MAT_PEONY = 11;
// shared petal shading driven by a color set (see PETAL_TINTS)
const MAT_TINT = 12;

// flowers a bouquet can hold; 'none' is the empty wrap and ribbon
export const FLOWERS = [
  'lily', 'poinsettia', 'peony', 'cosmos', 'chrysanthemum', 'narcissus', 'carnation',
  'violet', 'daisy', 'lily-of-the-valley', 'rose', 'larkspur', 'poppy', 'none',
];

// Wrapping paper and ribbon colors per occasion. Paper color is
// base + shade * light + edge * rim + ridge * crease highlight, per channel.
export const PALETTES = {
  // birthday: violet paper, hot pink satin
  violet: {
    paper: { base: [34, 12, 80], shade: [106, 64, 156], edge: [110, 114, 70], ridge: [66, 56, 44], spec: [24, 20, 22] },
    tissue: { base: [26, 10, 62], shade: [52, 28, 88], edge: [28, 24, 36] },
    satin: { base: [186, 22, 104], range: [69, 102, 92], spec: [0, 48, 36] },
    knot: [248, 62, 152, 255, 194, 228],
  },
  // Christmas: deep green paper, red satin
  christmas: {
    paper: { base: [10, 46, 28], shade: [36, 136, 74], edge: [140, 70, 116], ridge: [40, 66, 42], spec: [18, 22, 18] },
    tissue: { base: [6, 30, 16], shade: [22, 70, 38], edge: [24, 30, 24] },
    satin: { base: [150, 8, 24], range: [100, 46, 46], spec: [0, 40, 30] },
    knot: [210, 22, 40, 255, 140, 140],
  },
  // Valentine's Day: blush paper, ivory satin
  valentine: {
    paper: { base: [96, 44, 58], shade: [150, 108, 116], edge: [20, 72, 62], ridge: [20, 34, 30], spec: [16, 14, 14] },
    tissue: { base: [70, 28, 40], shade: [96, 58, 66], edge: [30, 26, 28] },
    satin: { base: [188, 172, 150], range: [67, 74, 84], spec: [0, 10, 10] },
    knot: [246, 232, 210, 255, 252, 244],
  },
  // October cosmos: sage paper, burgundy satin
  sage: {
    paper: { base: [40, 62, 46], shade: [110, 132, 104], edge: [90, 60, 80], ridge: [30, 30, 26], spec: [16, 18, 16] },
    tissue: { base: [28, 44, 32], shade: [50, 72, 54], edge: [24, 28, 24] },
    satin: { base: [112, 14, 42], range: [86, 44, 44], spec: [0, 36, 30] },
    knot: [168, 30, 62, 236, 124, 150],
  },
  // November chrysanthemums: wine paper, gold satin
  burgundy: {
    paper: { base: [52, 10, 26], shade: [124, 30, 58], edge: [96, 96, 86], ridge: [54, 30, 30], spec: [20, 16, 16] },
    tissue: { base: [36, 8, 18], shade: [62, 18, 32], edge: [26, 20, 22] },
    satin: { base: [176, 124, 28], range: [79, 86, 62], spec: [0, 30, 30] },
    knot: [228, 166, 40, 255, 232, 132],
  },
  // December paperwhites: midnight navy paper, silver satin
  navy: {
    paper: { base: [12, 20, 54], shade: [42, 64, 134], edge: [140, 136, 80], ridge: [40, 50, 60], spec: [18, 20, 24] },
    tissue: { base: [8, 12, 36], shade: [24, 34, 80], edge: [22, 24, 30] },
    satin: { base: [150, 156, 172], range: [100, 96, 83], spec: [0, 10, 10] },
    knot: [200, 206, 222, 255, 255, 255],
  },
  // January carnations: soft lilac paper, deep rose satin
  lilac: {
    paper: { base: [72, 52, 104], shade: [128, 108, 138], edge: [50, 70, 10], ridge: [24, 24, 20], spec: [16, 14, 18] },
    tissue: { base: [50, 36, 74], shade: [80, 62, 100], edge: [26, 24, 30] },
    satin: { base: [168, 28, 78], range: [87, 64, 62], spec: [0, 34, 28] },
    knot: [214, 52, 110, 255, 170, 200],
  },
  // monthsaries with no flower: soft periwinkle paper, dusty rose satin
  monthsary: {
    paper: { base: [50, 54, 104], shade: [124, 130, 150], edge: [70, 64, 10], ridge: [30, 30, 22], spec: [16, 16, 18] },
    tissue: { base: [34, 36, 78], shade: [60, 64, 100], edge: [26, 26, 30] },
    satin: { base: [150, 58, 92], range: [90, 76, 74], spec: [0, 30, 24] },
    knot: [214, 96, 132, 255, 200, 216],
  },
  // February violets: dusty plum/indigo paper, lavender-gold satin
  amethyst: {
    paper: { base: [42, 22, 66], shade: [104, 72, 134], edge: [96, 92, 68], ridge: [48, 38, 44], spec: [20, 18, 22] },
    tissue: { base: [30, 16, 48], shade: [56, 36, 82], edge: [28, 24, 34] },
    satin: { base: [168, 128, 156], range: [86, 90, 28], spec: [20, 26, 0] },
    knot: [228, 188, 112, 255, 236, 188],
  },
  // April daisies: soft sky-sage paper, sunflower-gold satin
  meadow: {
    paper: { base: [34, 58, 60], shade: [98, 136, 128], edge: [86, 92, 72], ridge: [32, 40, 36], spec: [16, 20, 18] },
    tissue: { base: [24, 42, 44], shade: [48, 78, 74], edge: [24, 30, 28] },
    satin: { base: [194, 138, 20], range: [61, 84, 56], spec: [0, 32, 24] },
    knot: [244, 192, 46, 255, 242, 162],
  },
  // May lily of the valley: deep emerald-moss paper, pearl-ivory satin
  forest: {
    paper: { base: [14, 42, 30], shade: [48, 108, 72], edge: [92, 112, 84], ridge: [36, 56, 38], spec: [16, 20, 18] },
    tissue: { base: [10, 28, 20], shade: [26, 62, 42], edge: [22, 30, 24] },
    satin: { base: [182, 178, 164], range: [70, 72, 76], spec: [0, 8, 10] },
    knot: [236, 232, 218, 255, 255, 248],
  },
  // June roses: deep charcoal-plum paper, champagne-blush satin
  crimson: {
    paper: { base: [36, 18, 28], shade: [82, 52, 66], edge: [110, 80, 86], ridge: [44, 34, 38], spec: [18, 16, 18] },
    tissue: { base: [24, 12, 20], shade: [48, 28, 38], edge: [26, 22, 24] },
    satin: { base: [190, 146, 138], range: [65, 82, 80], spec: [0, 22, 20] },
    knot: [240, 198, 186, 255, 238, 228],
  },
  // July larkspur: twilight slate-blue paper, periwinkle-silver satin
  cobalt: {
    paper: { base: [20, 28, 56], shade: [64, 82, 134], edge: [96, 112, 124], ridge: [38, 46, 58], spec: [18, 20, 24] },
    tissue: { base: [14, 18, 38], shade: [34, 46, 80], edge: [22, 26, 34] },
    satin: { base: [142, 150, 192], range: [92, 92, 63], spec: [0, 18, 24] },
    knot: [194, 202, 242, 244, 248, 255],
  },
  // August poppies: warm espresso-charcoal paper, coral-amber satin
  terracotta: {
    paper: { base: [44, 26, 22], shade: [104, 68, 52], edge: [118, 84, 58], ridge: [50, 36, 28], spec: [18, 14, 12] },
    tissue: { base: [30, 18, 14], shade: [58, 38, 28], edge: [28, 22, 18] },
    satin: { base: [186, 82, 48], range: [69, 86, 62], spec: [0, 36, 24] },
    knot: [242, 126, 78, 255, 204, 154],
  },
};

// the palette a flower gets when its bouquet names none
export const DEFAULT_PALETTE = {
  lily: 'violet',
  poinsettia: 'christmas',
  peony: 'valentine',
  cosmos: 'sage',
  chrysanthemum: 'burgundy',
  narcissus: 'navy',
  carnation: 'lilac',
  violet: 'amethyst',
  daisy: 'meadow',
  'lily-of-the-valley': 'forest',
  rose: 'crimson',
  larkspur: 'cobalt',
  poppy: 'terracotta',
  none: 'monthsary',
};

// petal colors for MAT_TINT: base (at the heart), body, rim (tip and edges),
// deep (inner rings), back (underside), bud (green while closed)
const PETAL_TINTS = {
  cosmos: {
    base: [150, 18, 92], body: [236, 92, 172], rim: [255, 176, 218], deep: [150, 18, 92],
    back: [232, 156, 204], bud: [96, 156, 84], rimAmt: 0.55, deepAmt: 0, striA: 0.07, striF: 22,
  },
  chrysanthemum: {
    base: [176, 84, 18], body: [248, 172, 36], rim: [255, 222, 120], deep: [206, 104, 18],
    back: [232, 170, 92], bud: [110, 160, 70], rimAmt: 0.5, deepAmt: 0.55, striA: 0.04, striF: 14,
  },
  narcissus: {
    base: [176, 210, 150], body: [250, 248, 236], rim: [255, 255, 255], deep: [244, 240, 220],
    back: [232, 234, 222], bud: [140, 190, 110], rimAmt: 0.3, deepAmt: 0, striA: 0.03, striF: 16,
  },
  narcissusCup: {
    base: [226, 140, 18], body: [255, 196, 42], rim: [255, 122, 30], deep: [255, 196, 42],
    back: [240, 170, 60], bud: [200, 190, 80], rimAmt: 1, deepAmt: 0, striA: 0.05, striF: 30,
  },
  carnation: {
    base: [176, 22, 64], body: [244, 70, 112], rim: [255, 178, 196], deep: [196, 26, 68],
    back: [238, 150, 172], bud: [96, 160, 96], rimAmt: 0.6, deepAmt: 0.5, striA: 0.05, striF: 24,
  },
  violet: {
    base: [74, 28, 134], body: [166, 98, 244], rim: [232, 198, 255], deep: [102, 40, 168],
    back: [142, 98, 208], bud: [84, 148, 88], rimAmt: 0.55, deepAmt: 0.45, striA: 0.05, striF: 20,
  },
  daisy: {
    base: [220, 212, 188], body: [248, 248, 244], rim: [255, 255, 255], deep: [232, 228, 214],
    back: [204, 212, 220], bud: [120, 174, 102], rimAmt: 0.35, deepAmt: 0.25, striA: 0.03, striF: 12,
  },
  lilyOfTheValley: {
    base: [188, 214, 190], body: [244, 248, 240], rim: [255, 255, 252], deep: [214, 228, 214],
    back: [198, 214, 204], bud: [126, 184, 116], rimAmt: 0.45, deepAmt: 0.2, striA: 0.03, striF: 16,
  },
  rose: {
    base: [118, 12, 32], body: [238, 42, 76], rim: [255, 138, 158], deep: [138, 14, 36],
    back: [194, 52, 78], bud: [68, 134, 72], rimAmt: 0.5, deepAmt: 0.65, striA: 0.04, striF: 18,
  },
  larkspur: {
    base: [46, 76, 194], body: [108, 162, 255], rim: [208, 232, 255], deep: [58, 92, 212],
    back: [106, 138, 224], bud: [86, 148, 112], rimAmt: 0.55, deepAmt: 0.35, striA: 0.05, striF: 18,
  },
  poppy: {
    base: [44, 14, 18], body: [244, 58, 30], rim: [255, 148, 86], deep: [128, 20, 20],
    back: [216, 72, 46], bud: [92, 146, 76], rimAmt: 0.45, deepAmt: 0.5, striA: 0.06, striF: 26,
  },
};

// what each flower brings besides its heads: buds, butterflies, leaf shade, filler colors
// filler types are 0 baby's breath, 1 waxflower, 2 statice
const FLOWER_TRAITS = {
  lily: {
    buds: 'ribbed', butterflies: true, leafShade: 1.0,
    filler: [
      { rgb: [236, 232, 246], hi: [255, 255, 255], size: 1 },
      { rgb: [255, 128, 182], hi: [255, 214, 232], size: 1 },
      { rgb: [150, 92, 232], hi: [222, 196, 255], size: 1 },
    ],
  },
  // white sprigs, red berries and frosted silver around the poinsettias
  poinsettia: {
    buds: null, butterflies: false, leafShade: 0.78,
    filler: [
      { rgb: [238, 242, 250], hi: [255, 255, 255], size: 1 },
      { rgb: [190, 16, 34], hi: [255, 112, 112], size: 1.15 },
      { rgb: [196, 218, 212], hi: [240, 252, 248], size: 0.9 },
    ],
  },
  // white sprigs, ivory waxflower and soft pink statice around the peonies
  peony: {
    buds: 'round', butterflies: true, leafShade: 0.92,
    filler: [
      { rgb: [238, 236, 246], hi: [255, 255, 255], size: 1 },
      { rgb: [255, 236, 220], hi: [255, 252, 244], size: 1 },
      { rgb: [255, 150, 184], hi: [255, 214, 230], size: 1 },
    ],
  },
  // white sprigs, yellow florets and lavender around the cosmos
  cosmos: {
    buds: 'round', budPink: 0.9, butterflies: true, leafShade: 1.0,
    filler: [
      { rgb: [238, 236, 246], hi: [255, 255, 255], size: 1 },
      { rgb: [246, 204, 52], hi: [255, 240, 150], size: 0.9 },
      { rgb: [176, 136, 228], hi: [226, 206, 255], size: 1 },
    ],
  },
  // white sprigs, rust berries and dusty gold around the chrysanthemums
  chrysanthemum: {
    buds: 'round', budPink: 0, butterflies: false, leafShade: 0.84,
    filler: [
      { rgb: [238, 236, 240], hi: [255, 255, 255], size: 1 },
      { rgb: [196, 84, 28], hi: [255, 160, 90], size: 1.1 },
      { rgb: [218, 180, 96], hi: [255, 236, 170], size: 1 },
    ],
  },
  // frosted blue sprigs, red berries and pale green around the paperwhites
  narcissus: {
    buds: null, butterflies: false, leafShade: 0.9,
    filler: [
      { rgb: [186, 206, 240], hi: [236, 244, 255], size: 1 },
      { rgb: [200, 26, 40], hi: [255, 120, 120], size: 1.1 },
      { rgb: [168, 210, 170], hi: [226, 250, 226], size: 0.9 },
    ],
  },
  // white sprigs, pale pink waxflower and lilac statice around the carnations
  carnation: {
    buds: 'ribbed', budPink: 1, butterflies: true, leafShade: 0.92,
    filler: [
      { rgb: [238, 236, 246], hi: [255, 255, 255], size: 1 },
      { rgb: [255, 186, 208], hi: [255, 228, 238], size: 1 },
      { rgb: [186, 148, 236], hi: [230, 212, 255], size: 1 },
    ],
  },
  // white sprigs, lavender waxflower and warm gold statice around the violets
  violet: {
    buds: 'round', budPink: 0.65, butterflies: true, leafShade: 0.86,
    filler: [
      { rgb: [238, 236, 248], hi: [255, 255, 255], size: 1 },
      { rgb: [188, 132, 242], hi: [236, 214, 255], size: 0.95 },
      { rgb: [244, 206, 86], hi: [255, 242, 182], size: 0.9 },
    ],
  },
  // white sprigs, sunny gold waxflower and soft sky-blue statice around the daisies
  daisy: {
    buds: 'round', budPink: 0, butterflies: true, leafShade: 0.95,
    filler: [
      { rgb: [242, 244, 240], hi: [255, 255, 255], size: 1 },
      { rgb: [248, 206, 48], hi: [255, 244, 162], size: 0.95 },
      { rgb: [152, 202, 236], hi: [222, 244, 255], size: 0.9 },
    ],
  },
  // delicate pearl sprigs, pale mint waxflower and fern-sage statice around lily of the valley
  'lily-of-the-valley': {
    buds: null, butterflies: false, leafShade: 0.82,
    filler: [
      { rgb: [236, 244, 238], hi: [255, 255, 255], size: 0.95 },
      { rgb: [192, 232, 198], hi: [240, 255, 242], size: 0.88 },
      { rgb: [148, 192, 162], hi: [218, 242, 224], size: 0.9 },
    ],
  },
  // baby's breath, blush-ivory waxflower and deep berry statice around the roses
  rose: {
    buds: 'ribbed', budPink: 0.95, butterflies: true, leafShade: 0.78,
    filler: [
      { rgb: [244, 240, 244], hi: [255, 255, 255], size: 1 },
      { rgb: [252, 212, 208], hi: [255, 244, 242], size: 0.95 },
      { rgb: [176, 48, 76], hi: [240, 140, 162], size: 0.9 },
    ],
  },
  // white sprigs, periwinkle waxflower and misty silver-blue statice around the larkspur
  larkspur: {
    buds: 'ribbed', budPink: 0.25, butterflies: true, leafShade: 0.88,
    filler: [
      { rgb: [234, 240, 252], hi: [255, 255, 255], size: 1 },
      { rgb: [142, 174, 246], hi: [218, 232, 255], size: 0.95 },
      { rgb: [176, 198, 228], hi: [230, 242, 255], size: 0.9 },
    ],
  },
  // warm ivory sprigs, coral-orange waxflower and golden wheat statice around the poppies
  poppy: {
    buds: 'round', budPink: 0.75, butterflies: true, leafShade: 0.84,
    filler: [
      { rgb: [248, 240, 224], hi: [255, 255, 248], size: 0.95 },
      { rgb: [248, 126, 72], hi: [255, 210, 176], size: 1.0 },
      { rgb: [228, 184, 96], hi: [255, 236, 176], size: 0.9 },
    ],
  },
  none: { buds: null, butterflies: false, leafShade: 1.0, filler: null },
};

// zoom limits shared with main so the model never renders past them
export const ZOOM_MIN = 0.6;
export const ZOOM_MAX = 3;
export const BUTTERFLY_COUNT = 5;

// ----------------------------------------------------------------------------
//  Math and deterministic noise helpers
// ----------------------------------------------------------------------------

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function mix(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

function easeOutCubic(t) {
  const u = 1 - clamp(t, 0, 1);
  return 1 - u * u * u;
}

function easeInOutCubic(t) {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) * 0.5;
}

function easeOutBack(t) {
  const x = clamp(t, 0, 1);
  const c1 = 1.35;
  const c3 = c1 + 1;
  const u = x - 1;
  return 1 + c3 * u * u * u + c1 * u * u;
}

// Integer hash (no Math.sin) for the deterministic petal freckles
function hash2i(ix, iy) {
  let h = (ix * 374761393 + iy * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) * 2.3283064365386963e-10;
}

// Dark-berry freckles on the inner half of a petal, in petal (u, v)
function freckleSpot(u, v, seedInt) {
  const su1 = u * 13.5 + seedInt * 1.7;
  const sv1 = v * 8.5 + seedInt * 2.3;
  const cu1 = Math.floor(su1);
  const cv1 = Math.floor(sv1);
  let dot = 0;
  if (hash2i(cu1, cv1) > 0.47) {
    const fx = su1 - cu1 - (0.25 + 0.50 * hash2i(cu1 + 19, cv1 + 7));
    const fy = sv1 - cv1 - (0.25 + 0.50 * hash2i(cu1 + 3, cv1 + 29));
    const d2 = fx * fx + fy * fy;
    if (d2 < 0.062) {
      dot = 1 - d2 / 0.062;
    }
  }
  if (dot < 0.45 && u < 0.46) {
    const su2 = u * 20.0 + seedInt * 3.1;
    const sv2 = v * 12.5 - seedInt * 1.9;
    const cu2 = Math.floor(su2);
    const cv2 = Math.floor(sv2);
    if (hash2i(cu2 + 71, cv2 + 43) > 0.57) {
      const fx = su2 - cu2 - (0.25 + 0.50 * hash2i(cu2 + 11, cv2 + 17));
      const fy = sv2 - cv2 - (0.25 + 0.50 * hash2i(cu2 + 37, cv2 + 5));
      const d2 = fx * fx + fy * fy;
      if (d2 < 0.056) {
        const d = (1 - d2 / 0.056) * 0.86;
        if (d > dot) dot = d;
      }
    }
  }
  return dot;
}

// Build a right-handed orthonormal flower basis from (yaw, pitch, roll)
function buildBasis(yaw, pitch, roll, out) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const cr = Math.cos(roll), sr = Math.sin(roll);

  const fx = sy * cp;
  const fy = -sp;
  const fz = cy * cp;

  const rx0 = cy, rz0 = -sy;
  const ux0 = sy * sp, uy0 = cp, uz0 = cy * sp;

  out.rx = rx0 * cr + ux0 * sr;
  out.ry = uy0 * sr;
  out.rz = rz0 * cr + uz0 * sr;

  out.ux = -rx0 * sr + ux0 * cr;
  out.uy = uy0 * cr;
  out.uz = -rz0 * sr + uz0 * cr;

  out.fx = fx;
  out.fy = fy;
  out.fz = fz;
}

// ----------------------------------------------------------------------------
//  Bouquet layout: lilies, buds, leaves and filler
// ----------------------------------------------------------------------------

// 7 stargazer lilies spread around the cone
// the front five sit at varied depth and turn outward
// the back two face away so the bouquet stays full when turned around
const LILIES = [
  {
    // 0 hero top center tipped slightly up so it reads from every side
    x: 0.00, y: 0.60, z: 0.12,
    radius: 0.275,
    yaw: 0.03, pitch: -0.16, roll: 0.22,
    maxOpen: 1.04,
    depthLit: 1.04,
    bloomStart: 2.60, bloomDur: 1.85,
    stemDelay: 0.00,
    stemBaseX: -0.01, stemCtrlX: 0.02, stemCtrlY: 0.06, stemCtrlZ: 0.00,
    phase: 0.4, seed: 11, tint: 0.00, whisper: 0,
  },
  {
    // 1 mid left turned toward the left side
    x: -0.44, y: 0.36, z: 0.04,
    radius: 0.252,
    yaw: -0.58, pitch: -0.03, roll: 0.65,
    maxOpen: 1.01,
    depthLit: 0.92,
    bloomStart: 3.15, bloomDur: 1.80,
    stemDelay: 0.10,
    stemBaseX: -0.04, stemCtrlX: -0.22, stemCtrlY: -0.04, stemCtrlZ: 0.02,
    phase: 1.7, seed: 27, tint: -0.02, whisper: 1,
  },
  {
    // 2 mid right turned toward the right side
    x: 0.45, y: 0.34, z: 0.06,
    radius: 0.255,
    yaw: 0.58, pitch: -0.03, roll: -0.24,
    maxOpen: 1.02,
    depthLit: 0.94,
    bloomStart: 3.70, bloomDur: 1.80,
    stemDelay: 0.14,
    stemBaseX: 0.04, stemCtrlX: 0.22, stemCtrlY: -0.04, stemCtrlZ: 0.03,
    phase: 3.1, seed: 43, tint: 0.02, whisper: 2,
  },
  {
    // 3 lower left forward
    x: -0.27, y: 0.01, z: 0.32,
    radius: 0.248,
    yaw: -0.22, pitch: 0.05, roll: 0.88,
    maxOpen: 1.00,
    depthLit: 1.00,
    bloomStart: 4.25, bloomDur: 1.75,
    stemDelay: 0.22,
    stemBaseX: -0.03, stemCtrlX: -0.14, stemCtrlY: -0.22, stemCtrlZ: 0.14,
    phase: 4.4, seed: 59, tint: -0.02, whisper: 3,
  },
  {
    // 4 lower right forward
    x: 0.28, y: 0.00, z: 0.34,
    radius: 0.252,
    yaw: 0.22, pitch: 0.04, roll: -0.60,
    maxOpen: 1.02,
    depthLit: 1.03,
    bloomStart: 4.80, bloomDur: 1.85,
    stemDelay: 0.28,
    stemBaseX: 0.03, stemCtrlX: 0.15, stemCtrlY: -0.22, stemCtrlZ: 0.15,
    phase: 5.5, seed: 74, tint: 0.02, whisper: 4,
  },
  {
    // 5 back left facing away
    x: -0.22, y: 0.40, z: -0.28,
    radius: 0.250,
    yaw: PI + 0.52, pitch: -0.10, roll: 0.40,
    maxOpen: 1.01,
    depthLit: 0.98,
    bloomStart: 3.40, bloomDur: 1.80,
    stemDelay: 0.16,
    stemBaseX: -0.02, stemCtrlX: -0.08, stemCtrlY: 0.26, stemCtrlZ: 0.00,
    phase: 2.6, seed: 88, tint: 0.01, whisper: 1,
  },
  {
    // 6 back right facing away
    x: 0.24, y: 0.24, z: -0.30,
    radius: 0.248,
    yaw: PI - 0.48, pitch: -0.04, roll: -0.50,
    maxOpen: 1.00,
    depthLit: 0.98,
    bloomStart: 4.05, bloomDur: 1.80,
    stemDelay: 0.24,
    stemBaseX: 0.02, stemCtrlX: 0.08, stemCtrlY: 0.12, stemCtrlZ: 0.00,
    phase: 4.9, seed: 97, tint: -0.01, whisper: 2,
  },
];

// lilies are sorted by rotated depth each frame for early z rejection
const lilyOrder = LILIES.map((_, i) => i);
const lilyDepth = new Float32Array(LILIES.length);

// 4 closed pink tipped buds balanced around the crown one of them at the back
const BUDS = [
  {
    // upper left crown bud
    x: -0.29, y: 0.77, z: -0.02,
    dx: -0.30, dy: 0.94, dz: 0.12,
    length: 0.22, radius: 0.068,
    stemBaseX: -0.02, stemCtrlX: -0.16, stemCtrlY: 0.18, stemCtrlZ: -0.03,
    stemDelay: 0.12, emergeStart: 1.95, emergeDur: 1.25,
    phase: 2.3, pinkness: 0.82,
  },
  {
    // upper right crown bud
    x: 0.28, y: 0.78, z: -0.01,
    dx: 0.28, dy: 0.95, dz: 0.12,
    length: 0.22, radius: 0.070,
    stemBaseX: 0.02, stemCtrlX: 0.14, stemCtrlY: 0.20, stemCtrlZ: -0.03,
    stemDelay: 0.06, emergeStart: 1.85, emergeDur: 1.30,
    phase: 0.9, pinkness: 0.88,
  },
  {
    // outer right silhouette bud leaning back
    x: 0.56, y: 0.55, z: -0.12,
    dx: 0.54, dy: 0.82, dz: -0.18,
    length: 0.20, radius: 0.064,
    stemBaseX: 0.05, stemCtrlX: 0.26, stemCtrlY: 0.10, stemCtrlZ: -0.02,
    stemDelay: 0.24, emergeStart: 2.20, emergeDur: 1.25,
    phase: 3.9, pinkness: 0.86,
  },
  {
    // back crown bud
    x: 0.02, y: 0.74, z: -0.30,
    dx: 0.05, dy: 0.86, dz: -0.50,
    length: 0.21, radius: 0.066,
    stemBaseX: 0.00, stemCtrlX: 0.02, stemCtrlY: 0.40, stemCtrlZ: -0.02,
    stemDelay: 0.18, emergeStart: 2.05, emergeDur: 1.25,
    phase: 5.1, pinkness: 0.84,
  },
];

// sweeping emerald lance leaves around the whole bouquet plus a darker center nest
const LEAVES = [
  // left outer sweeping leaves
  { bx: -0.16, by: -0.16, bz: 0.00, dx: -0.90, dy: 0.32, dz: 0.04, len: 0.44, wid: 0.062, droop: 0.22, twist: 0.26, start: 0.70, phase: 0.5 },
  { bx: -0.24, by: 0.06, bz: -0.04, dx: -0.92, dy: 0.38, dz: -0.10, len: 0.41, wid: 0.058, droop: 0.18, twist: -0.22, start: 0.95, phase: 1.6 },
  { bx: -0.22, by: 0.38, bz: -0.09, dx: -0.74, dy: 0.66, dz: -0.06, len: 0.35, wid: 0.054, droop: 0.14, twist: 0.18, start: 1.22, phase: 2.8 },
  // right outer sweeping leaves
  { bx: 0.17, by: -0.15, bz: 0.00, dx: 0.90, dy: 0.34, dz: 0.04, len: 0.44, wid: 0.062, droop: 0.23, twist: -0.24, start: 0.75, phase: 1.1 },
  { bx: 0.25, by: 0.08, bz: -0.04, dx: 0.90, dy: 0.42, dz: -0.10, len: 0.40, wid: 0.056, droop: 0.17, twist: 0.22, start: 1.02, phase: 2.2 },
  { bx: 0.20, by: 0.42, bz: -0.09, dx: 0.64, dy: 0.75, dz: -0.06, len: 0.34, wid: 0.054, droop: 0.14, twist: -0.20, start: 1.30, phase: 3.5 },
  // darker center foliage nest
  { bx: -0.06, by: 0.08, bz: -0.08, dx: -0.42, dy: 0.88, dz: -0.04, len: 0.42, wid: 0.072, droop: 0.12, twist: 0.18, start: 1.00, phase: 4.1, dark: 1 },
  { bx: 0.00, by: 0.05, bz: -0.08, dx: 0.06, dy: 0.99, dz: -0.04, len: 0.46, wid: 0.078, droop: 0.10, twist: -0.12, start: 1.06, phase: 4.7, dark: 1 },
  { bx: 0.07, by: 0.08, bz: -0.08, dx: 0.44, dy: 0.87, dz: -0.04, len: 0.42, wid: 0.072, droop: 0.12, twist: -0.18, start: 1.12, phase: 5.2, dark: 1 },
  { bx: -0.02, by: 0.16, bz: -0.08, dx: -0.78, dy: 0.56, dz: -0.04, len: 0.34, wid: 0.066, droop: 0.14, twist: 0.24, start: 1.16, phase: 3.8, dark: 1 },
  { bx: 0.03, by: 0.16, bz: -0.08, dx: 0.78, dy: 0.56, dz: -0.04, len: 0.34, wid: 0.066, droop: 0.14, twist: -0.24, start: 1.20, phase: 5.8, dark: 1 },
  { bx: 0.00, by: 0.12, bz: -0.12, dx: 0.00, dy: 0.80, dz: -0.60, len: 0.40, wid: 0.072, droop: 0.12, twist: 0.10, start: 1.10, phase: 0.2, dark: 1 },
  // front collar draping lower leaves
  { bx: -0.14, by: -0.23, bz: 0.08, dx: -0.88, dy: 0.08, dz: 0.22, len: 0.35, wid: 0.054, droop: 0.22, twist: 0.28, start: 0.85, phase: 2.0 },
  { bx: 0.15, by: -0.22, bz: 0.08, dx: 0.88, dy: 0.10, dz: 0.22, len: 0.34, wid: 0.052, droop: 0.22, twist: -0.26, start: 0.90, phase: 3.2 },
  // back and side sweeping leaves so the turned views stay full
  { bx: -0.12, by: 0.14, bz: -0.16, dx: -0.62, dy: 0.40, dz: -0.68, len: 0.40, wid: 0.060, droop: 0.20, twist: 0.22, start: 0.80, phase: 0.9 },
  { bx: 0.13, by: 0.14, bz: -0.16, dx: 0.62, dy: 0.42, dz: -0.68, len: 0.40, wid: 0.060, droop: 0.20, twist: -0.22, start: 0.88, phase: 2.5 },
  { bx: 0.00, by: 0.20, bz: -0.18, dx: 0.04, dy: 0.52, dz: -0.86, len: 0.38, wid: 0.062, droop: 0.20, twist: 0.16, start: 0.96, phase: 4.4 },
  { bx: -0.10, by: 0.34, bz: -0.20, dx: -0.40, dy: 0.62, dz: -0.68, len: 0.34, wid: 0.054, droop: 0.15, twist: -0.18, start: 1.18, phase: 5.4 },
  { bx: 0.10, by: 0.32, bz: -0.20, dx: 0.44, dy: 0.60, dz: -0.66, len: 0.34, wid: 0.054, droop: 0.15, twist: 0.18, start: 1.24, phase: 1.3 },
];

// filler sprigs baby's breath pink waxflower and purple statice tucked all around the dome
// type 0 breath 1 waxflower 2 statice
const FILLER_SPECS = [
  // front gaps between the lilies
  { type: 0, x: -0.20, y: 0.30, z: 0.16, start: 2.0 },
  { type: 2, x: 0.21, y: 0.28, z: 0.17, start: 2.1 },
  { type: 1, x: 0.00, y: 0.22, z: 0.20, start: 2.2 },
  { type: 0, x: -0.13, y: 0.84, z: 0.02, start: 2.3 },
  { type: 1, x: 0.15, y: 0.86, z: 0.00, start: 2.25 },
  { type: 2, x: -0.40, y: 0.62, z: -0.02, start: 2.35 },
  { type: 0, x: 0.42, y: 0.64, z: -0.04, start: 2.4 },
  // sides
  { type: 1, x: -0.62, y: 0.20, z: -0.06, start: 2.15 },
  { type: 0, x: 0.63, y: 0.22, z: -0.04, start: 2.2 },
  { type: 2, x: -0.56, y: 0.42, z: -0.20, start: 2.3 },
  { type: 1, x: 0.58, y: 0.45, z: -0.18, start: 2.35 },
  // back
  { type: 0, x: -0.40, y: 0.30, z: -0.40, start: 2.1 },
  { type: 2, x: 0.42, y: 0.42, z: -0.38, start: 2.2 },
  { type: 1, x: 0.00, y: 0.56, z: -0.46, start: 2.3 },
  { type: 0, x: 0.06, y: 0.20, z: -0.50, start: 2.25 },
  { type: 2, x: -0.18, y: 0.72, z: -0.30, start: 2.4 },
  { type: 0, x: 0.26, y: 0.72, z: -0.28, start: 2.45 },
  // extra fill low around the rim and up through the crown
  { type: 2, x: -0.34, y: 0.08, z: 0.10, start: 2.15 },
  { type: 0, x: 0.36, y: 0.10, z: 0.08, start: 2.2 },
  { type: 1, x: -0.30, y: 0.12, z: -0.36, start: 2.3 },
  { type: 2, x: 0.30, y: 0.16, z: -0.40, start: 2.35 },
  { type: 0, x: -0.62, y: 0.40, z: 0.10, start: 2.4 },
  { type: 2, x: 0.62, y: 0.38, z: 0.10, start: 2.45 },
  { type: 1, x: -0.26, y: 0.95, z: -0.16, start: 2.5 },
  { type: 2, x: 0.30, y: 0.96, z: -0.14, start: 2.5 },
];

// per type floret look radius cluster spread floret count base and highlight colors
const FILLER_LOOK = [
  { count: 30, spread: 0.130, r: 0.0150, sub: 5, rgb: [236, 232, 246], hi: [255, 255, 255] },
  { count: 16, spread: 0.105, r: 0.0240, sub: 4, rgb: [255, 128, 182], hi: [255, 214, 232] },
  { count: 18, spread: 0.100, r: 0.0250, sub: 4, rgb: [150, 92, 232], hi: [222, 196, 255] },
];

function hash1(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

// precomputed floret offsets so every frame draws the same sprig shapes
const FILLERS = FILLER_SPECS.map((f, k) => {
  const look = FILLER_LOOK[f.type];
  const len = Math.hypot(f.x, f.y + 0.45, f.z - 0.04) || 1;
  const dx = f.x / len, dy = (f.y + 0.45) / len, dz = (f.z - 0.04) / len;
  const subs = [];
  for (let s = 0; s < look.sub; s++) {
    const a = hash1(k * 31 + s * 7) * TWO_PI;
    const b = hash1(k * 17 + s * 13) * 2 - 1;
    const rr = look.spread * (0.55 + 0.45 * hash1(k * 5 + s * 3));
    let ox = Math.cos(a) * Math.sqrt(1 - b * b) * rr;
    let oy = b * rr;
    let oz = Math.sin(a) * Math.sqrt(1 - b * b) * rr;
    const along = ox * dx + oy * dy + oz * dz;
    if (along < 0) {
      ox -= 1.4 * along * dx; oy -= 1.4 * along * dy; oz -= 1.4 * along * dz;
    }
    subs.push({ x: ox + dx * 0.02, y: oy + dy * 0.02, z: oz + dz * 0.02 });
  }
  const florets = [];
  for (let i = 0; i < look.count; i++) {
    const sub = subs[i % subs.length];
    const a = hash1(k * 97 + i * 11) * TWO_PI;
    const b = hash1(k * 53 + i * 19) * 2 - 1;
    const rr = look.spread * 0.42 * Math.cbrt(hash1(k * 71 + i * 23));
    florets.push({
      x: sub.x + Math.cos(a) * Math.sqrt(1 - b * b) * rr,
      y: sub.y + b * rr * 0.8,
      z: sub.z + Math.sin(a) * Math.sqrt(1 - b * b) * rr,
      s: 0.75 + 0.5 * hash1(k * 41 + i * 29),
    });
  }
  return { ...f, look, subs, florets, phase: k * 0.83 + 0.4, baseX: (hash1(k * 3) - 0.5) * 0.06 };
});

// heart winged butterflies on slow looping orbits hue 0 pink 1 purple
const BUTTERFLIES = [
  { orbitR: 0.76, y0: 0.62, speed: 0.34, dir: 1, phase: 0.3, hue: 0.0, size: 0.115, flap: 2.6 },
  { orbitR: 0.70, y0: 0.18, speed: 0.27, dir: -1, phase: 2.1, hue: 1.0, size: 0.105, flap: 2.9 },
  { orbitR: 0.80, y0: 0.88, speed: 0.22, dir: 1, phase: 3.9, hue: 0.55, size: 0.100, flap: 3.2 },
  { orbitR: 0.74, y0: 0.40, speed: 0.30, dir: -1, phase: 5.0, hue: 0.15, size: 0.110, flap: 2.7 },
  { orbitR: 0.78, y0: -0.05, speed: 0.25, dir: 1, phase: 1.2, hue: 0.85, size: 0.098, flap: 3.0 },
];

// half heart outline from the top cleft round the lobe to the bottom point
const HEART_N = 12;
const HEART_X = new Float32Array(HEART_N + 1);
const HEART_Y = new Float32Array(HEART_N + 1);
for (let j = 0; j <= HEART_N; j++) {
  const t = (j / HEART_N) * PI;
  const st = Math.sin(t);
  HEART_X[j] = (st * st * st);
  HEART_Y[j] = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16 + 0.37;
}

// Envelope placement and size; it sits in front of everything else in Z
const ENVELOPE = {
  cx: 0.00,
  cy: -0.305,
  cz: 0.395,
  halfW: 0.178,
  halfH: 0.110,
  tilt: -0.045,
};

// ----------------------------------------------------------------------------
//  Main Factory
// ----------------------------------------------------------------------------

export function createBouquetModel(/* opts = {} */) {
  let bufCols = 0;
  let bufRows = 0;
  let zBuf = null;
  let idBuf = null;
  let colorImg = null;
  let idImg = null;
  let colorData = null;
  let idData = null;
  let colorData32 = null;
  let idData32 = null;

  // Pre-allocated vertex scratch buffers so frames allocate nothing
  const MAX_VERTS = 160;
  const vWx = new Float32Array(MAX_VERTS);
  const vWy = new Float32Array(MAX_VERTS);
  const vWz = new Float32Array(MAX_VERTS);
  const vSx = new Float32Array(MAX_VERTS);
  const vSy = new Float32Array(MAX_VERTS);
  const vSz = new Float32Array(MAX_VERTS);
  const vU = new Float32Array(MAX_VERTS);
  const vV = new Float32Array(MAX_VERTS);
  const vLit = new Float32Array(MAX_VERTS);
  const vSpec = new Float32Array(MAX_VERTS);
  const vAux = new Float32Array(MAX_VERTS);
  // 1 where the viewer sees the back side of a sheet
  const vBack = new Float32Array(MAX_VERTS);

  // Material uniform scratch state
  let mSeed = 0;
  let mOpen = 1;
  let mOuterDim = 1;
  let mDepthLit = 1;
  let mTint = 0;
  let mBudGreen = 0;
  let mPaperTissue = 0;
  let mPaperWaist = 0;
  let mPaperTopBias = 0;
  let mBudPink = 0.8;
  let mEnvFade = 1;
  let mEnvOpen = 0;
  let mEnvInner = 0;
  let mSatinMode = 0;
  let mLeafShade = 1;
  let mEnvHalo = 0;
  let mEnvPx = 0;
  let mEnvPy = 0;
  let mEnvInvRx = 1;
  let mEnvInvRy = 1;
  let mButterHue = 0;
  let mRing = 0;
  let tint = PETAL_TINTS.cosmos;

  // flower and wrap colors for the frame being drawn, set from render opts
  let flower = 'lily';
  let traits = FLOWER_TRAITS.lily;
  let pal = PALETTES.violet;

  const basis = { rx: 1, ry: 0, rz: 0, ux: 0, uy: 1, uz: 0, fx: 0, fy: 0, fz: 1 };
  const proj = {
    cols: 1,
    rows: 1,
    cellAspect: 0.72,
    invAspect: 1 / 0.72,
    scale: 40,
    centerX: 50,
    centerY: 50,
    cosY: 1,
    sinY: 0,
    cosP: 1,
    sinP: 0,
    swayFade: 0,
    time: 0,
    breezeX: 0,
    breezeY: 0,
    facing: 1,
  };

  function setupProjection(cols, rows, opts) {
    const cellAspect = (opts && opts.cellAspect > 0.1 && opts.cellAspect < 3) ? opts.cellAspect : 0.72;
    const parallaxX = clamp((opts && opts.parallaxX) || 0, -1, 1);
    const parallaxY = clamp((opts && opts.parallaxY) || 0, -1, 1);
    const time = (opts && Number.isFinite(opts.time)) ? opts.time : 0;
    const breezeX = (opts && Number.isFinite(opts.breezeX)) ? clamp(opts.breezeX, -1.5, 1.5) : 0;
    const breezeY = (opts && Number.isFinite(opts.breezeY)) ? clamp(opts.breezeY, -1.5, 1.5) : 0;

    // Fit between the header (~11% from the top) and the controls (~88%)
    // on a wide desktop grid (~300x140) and a 375px phone grid (~140x210)
    const physW = cols * cellAspect;
    const scaleByH = (rows * 0.76) / WORLD_HEIGHT;
    const scaleByW = (physW * 0.90) / WORLD_WIDTH;
    // zoom multiplies the fitted scale and pan shifts the center as a fraction of the screen
    const zoom = (opts && Number.isFinite(opts.zoom)) ? clamp(opts.zoom, ZOOM_MIN, ZOOM_MAX) : 1;
    const panX = (opts && Number.isFinite(opts.panX)) ? clamp(opts.panX, -1, 1) : 0;
    const panY = (opts && Number.isFinite(opts.panY)) ? clamp(opts.panY, -1, 1) : 0;
    const scale = (scaleByH < scaleByW ? scaleByH : scaleByW) * zoom;

    // unbounded drag yaw plus the small pointer parallax on top
    const rotationY = (opts && Number.isFinite(opts.rotationY)) ? opts.rotationY : 0;
    const rotationX = (opts && Number.isFinite(opts.rotationX)) ? clamp(opts.rotationX, -0.4, 0.4) : 0;
    const yaw = rotationY + parallaxX * 0.16;
    const pitch = rotationX - parallaxY * 0.09;

    proj.cols = cols;
    proj.rows = rows;
    proj.cellAspect = cellAspect;
    proj.invAspect = 1 / cellAspect;
    proj.scale = scale;
    proj.centerX = cols * (0.5 + panX);
    proj.centerY = rows * (0.488 + panY);
    proj.cosY = Math.cos(yaw);
    proj.sinY = Math.sin(yaw);
    proj.cosP = Math.cos(pitch);
    proj.sinP = Math.sin(pitch);
    // 1 when the front faces the viewer 0 from the side and behind
    proj.facing = proj.cosY > 0 ? proj.cosY : 0;
    proj.time = time;
    proj.swayFade = time === 0 ? 0 : Math.min(1, Math.abs(time) * 0.85);
    proj.breezeX = breezeX;
    proj.breezeY = breezeY;
  }

  const tmpPt = { x: 0, y: 0, z: 0, persp: 1 };
  function projectPoint(wx, wy, wz, out = tmpPt) {
    const x1 = wx * proj.cosY + wz * proj.sinY;
    const z1 = -wx * proj.sinY + wz * proj.cosY;
    const y2 = wy * proj.cosP - z1 * proj.sinP;
    const z2 = wy * proj.sinP + z1 * proj.cosP;
    const denom = CAM_DIST - z2;
    const persp = CAM_DIST / (denom > 0.8 ? denom : 0.8);
    out.x = proj.centerX + x1 * persp * proj.scale * proj.invAspect;
    out.y = proj.centerY - y2 * persp * proj.scale;
    out.z = z2;
    out.persp = persp;
    return out;
  }

  const tmpSway = { dx: 0, dy: 0, dz: 0 };
  function evalSway(y, phase, amp = 1) {
    if (proj.swayFade === 0 && proj.breezeX === 0 && proj.breezeY === 0) {
      tmpSway.dx = 0;
      tmpSway.dy = 0;
      tmpSway.dz = 0;
      return tmpSway;
    }
    const h = clamp((y + 0.52) / 1.55, 0, 1.15);
    const baseFlex = h * h * amp;
    const idleFlex = baseFlex * proj.swayFade;
    const t = proj.time;
    let dx = 0;
    let dy = 0;
    let dz = 0;
    if (idleFlex > 0) {
      const globalX = Math.sin(t * 0.95) * 0.017 + Math.sin(t * 0.43 + 0.8) * 0.008;
      const localX = Math.sin(t * 1.45 + phase) * 0.010;
      const localY = Math.cos(t * 1.25 + phase * 1.3) * 0.006;
      const localZ = Math.sin(t * 1.12 + phase * 0.7 + 1.1) * 0.011;
      dx = (globalX + localX) * idleFlex;
      dy = localY * idleFlex;
      dz = localZ * idleFlex;
    }
    if (proj.breezeX !== 0 || proj.breezeY !== 0) {
      const breezeWave = 1.0 + 0.16 * Math.sin(phase + y * 2.5);
      dx += proj.breezeX * 0.072 * baseFlex * breezeWave;
      dy += proj.breezeY * 0.036 * baseFlex * breezeWave;
      dz -= Math.abs(proj.breezeX) * 0.022 * baseFlex;
    }
    tmpSway.dx = dx;
    tmpSway.dy = dy;
    tmpSway.dz = dz;
    return tmpSway;
  }

  function ensureBuffers(colorCtx, idCtx, cols, rows) {
    const count = cols * rows;
    if (cols !== bufCols || rows !== bufRows || !zBuf) {
      bufCols = cols;
      bufRows = rows;
      zBuf = new Float32Array(count);
      idBuf = new Uint8Array(count);
      if (colorCtx && typeof colorCtx.createImageData === 'function') {
        colorImg = colorCtx.createImageData(cols, rows);
      } else {
        colorImg = { width: cols, height: rows, data: new Uint8ClampedArray(count * 4) };
      }
      colorData = colorImg.data;
      colorData32 = IS_LE ? new Uint32Array(colorData.buffer, colorData.byteOffset, count) : null;
      idImg = null;
      idData = null;
      idData32 = null;
    }
    if (idCtx && !idImg) {
      idImg = typeof idCtx.createImageData === 'function'
        ? idCtx.createImageData(cols, rows)
        : { width: cols, height: rows, data: new Uint8ClampedArray(count * 4) };
      idData = idImg.data;
      idData32 = IS_LE ? new Uint32Array(idData.buffer, idData.byteOffset, count) : null;
    }
    zBuf.fill(-1e6);
    idBuf.fill(0);
    if (colorData32) {
      colorData32.fill(0);
    } else {
      colorData.fill(0);
    }
    if (idCtx) {
      if (idData32) {
        idData32.fill(0);
      } else if (idData) {
        idData.fill(0);
      }
    }
  }

  // --------------------------------------------------------------------------
  //  Parametric mesh rasterizer
  // --------------------------------------------------------------------------

  function rasterGrid(nu, nv, id, matType) {
    const stride = nv + 1;
    const cosY = proj.cosY, sinY = proj.sinY;
    const cosP = proj.cosP, sinP = proj.sinP;
    const scale = proj.scale, invAsp = proj.invAspect;
    const cx0 = proj.centerX, cy0 = proj.centerY;
    const isPetal = matType === MAT_PETAL || matType === MAT_BRACT || matType === MAT_PEONY || matType === MAT_TINT;
    const isBud = matType === MAT_BUD;
    // leaves and paper are parametrized with their outer face on the negative normal
    const flipFront = matType === MAT_LEAF || matType === MAT_PAPER;

    for (let i = 0; i <= nu; i++) {
      const i0 = i > 0 ? i - 1 : 0;
      const i1 = i < nu ? i + 1 : nu;
      for (let j = 0; j <= nv; j++) {
        const idx = i * stride + j;
        const j0 = j > 0 ? j - 1 : 0;
        const j1 = j < nv ? j + 1 : nv;

        const ia = i0 * stride + j;
        const ib = i1 * stride + j;
        const ja = i * stride + j0;
        const jb = i * stride + j1;

        const dux = vWx[ib] - vWx[ia];
        const duy = vWy[ib] - vWy[ia];
        const duz = vWz[ib] - vWz[ia];

        const dvx = vWx[jb] - vWx[ja];
        const dvy = vWy[jb] - vWy[ja];
        const dvz = vWz[jb] - vWz[ja];

        const nx = duy * dvz - duz * dvy;
        const ny = duz * dvx - dux * dvz;
        const nz = dux * dvy - duy * dvx;

        const nx1 = nx * cosY + nz * sinY;
        const nz1 = -nx * sinY + nz * cosY;
        const ny2 = ny * cosP - nz1 * sinP;
        const nz2 = ny * sinP + nz1 * cosP;

        const nLen = Math.sqrt(nx1 * nx1 + ny2 * ny2 + nz2 * nz2) || 1;
        let vnx = nx1 / nLen;
        let vny = ny2 / nLen;
        let vnz = nz2 / nLen;

        // back side flag feeds the darker petal leaf and paper back shading
        vBack[idx] = (flipFront ? vnz > 0 : vnz < 0) ? 1 : 0;
        let backDim = 1.0;
        if (vnz < 0) {
          vnx = -vnx;
          vny = -vny;
          vnz = -vnz;
          backDim = isPetal ? 0.92 : 0.85;
        }

        const ndl1 = vnx * L1X + vny * L1Y + vnz * L1Z;
        const ndl2 = vnx * L2X + vny * L2Y + vnz * L2Z;
        const ndh = vnx * H1X + vny * H1Y + vnz * H1Z;
        const d1 = ndl1 > 0 ? ndl1 : 0;
        const d2 = ndl2 > 0 ? ndl2 : 0;
        const dh = ndh > 0 ? ndh : 0;

        if (isPetal) {
          vLit[idx] = (0.62 + 0.40 * d1 + 0.14 * d2) * backDim;
        } else if (isBud) {
          vLit[idx] = (0.62 + 0.44 * d1 + 0.18 * d2) * backDim;
        } else {
          vLit[idx] = (0.28 + 0.62 * d1 + 0.22 * d2) * backDim;
        }
        const sp = dh * dh;
        vSpec[idx] = (sp * sp * sp * sp) * backDim;

        const wx = vWx[idx], wy = vWy[idx], wz = vWz[idx];
        const x1 = wx * cosY + wz * sinY;
        const z1 = -wx * sinY + wz * cosY;
        const y2 = wy * cosP - z1 * sinP;
        const z2 = wy * sinP + z1 * cosP;
        const denom = CAM_DIST - z2;
        const persp = CAM_DIST / (denom > 0.8 ? denom : 0.8);

        vSx[idx] = cx0 + x1 * persp * scale * invAsp;
        vSy[idx] = cy0 - y2 * persp * scale;
        vSz[idx] = z2;
      }
    }

    for (let i = 0; i < nu; i++) {
      const rowA = i * stride;
      const rowB = rowA + stride;
      for (let j = 0; j < nv; j++) {
        const i00 = rowA + j;
        const i10 = rowB + j;
        const i01 = i00 + 1;
        const i11 = i10 + 1;
        rasterTri(i00, i10, i11, id, matType);
        rasterTri(i00, i11, i01, id, matType);
      }
    }
  }

  function rasterTri(a, b, c, id, matType) {
    const x0 = vSx[a], y0 = vSy[a], z0 = vSz[a];
    const x1 = vSx[b], y1 = vSy[b], z1 = vSz[b];
    const x2 = vSx[c], y2 = vSy[c], z2 = vSz[c];

    const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    if (area > -1e-5 && area < 1e-5) return;
    const invArea = 1 / area;

    const minX = x0 < x1 ? (x0 < x2 ? x0 : x2) : (x1 < x2 ? x1 : x2);
    const maxX = x0 > x1 ? (x0 > x2 ? x0 : x2) : (x1 > x2 ? x1 : x2);
    const minY = y0 < y1 ? (y0 < y2 ? y0 : y2) : (y1 < y2 ? y1 : y2);
    const maxY = y0 > y1 ? (y0 > y2 ? y0 : y2) : (y1 > y2 ? y1 : y2);

    const ix0 = minX > 0 ? Math.floor(minX) : 0;
    const ix1 = maxX < bufCols - 1 ? Math.ceil(maxX) : bufCols - 1;
    const iy0 = minY > 0 ? Math.floor(minY) : 0;
    const iy1 = maxY < bufRows - 1 ? Math.ceil(maxY) : bufRows - 1;
    if (ix0 > ix1 || iy0 > iy1) return;

    const u0 = vU[a], u1 = vU[b], u2 = vU[c];
    const vv0 = vV[a], vv1 = vV[b], vv2 = vV[c];
    const l0 = vLit[a], l1 = vLit[b], l2 = vLit[c];
    const s0 = vSpec[a], s1 = vSpec[b], s2 = vSpec[c];
    const a0 = vAux[a], a1 = vAux[b], a2 = vAux[c];
    const b0 = vBack[a], b1 = vBack[b], b2 = vBack[c];

    const dw0dx = -(y2 - y1) * invArea;
    const dw0dy = (x2 - x1) * invArea;
    const dw2dx = -(y1 - y0) * invArea;
    const dw2dy = (x1 - x0) * invArea;

    // Step depth incrementally so cells rejected by the Z test cost little
    const z01 = z0 - z1;
    const z21 = z2 - z1;
    const dzdx = dw0dx * z01 + dw2dx * z21;
    const dzdy = dw0dy * z01 + dw2dy * z21;

    const sxStart = ix0 + 0.5;
    const syStart = iy0 + 0.5;
    let w0Row = ((x2 - x1) * (syStart - y1) - (y2 - y1) * (sxStart - x1)) * invArea;
    let w2Row = ((x1 - x0) * (syStart - y0) - (y1 - y0) * (sxStart - x0)) * invArea;
    let zRow = z1 + w0Row * z01 + w2Row * z21;

    const c32 = colorData32;

    for (let py = iy0; py <= iy1; py++) {
      let w0 = w0Row;
      let w2 = w2Row;
      let z = zRow;
      const rowOff = py * bufCols;
      for (let px = ix0; px <= ix1; px++) {
        if (w0 >= -0.002 && w2 >= -0.002 && w0 + w2 <= 1.002) {
          const idx = rowOff + px;
          if (z >= zBuf[idx]) {
            const w1 = 1 - w0 - w2;
            const u = w0 * u0 + w1 * u1 + w2 * u2;
            const v = w0 * vv0 + w1 * vv1 + w2 * vv2;
            const lit = w0 * l0 + w1 * l1 + w2 * l2;
            const spec = w0 * s0 + w1 * s1 + w2 * s2;

            let r = 0, g = 0, bb = 0;

            const back = w0 * b0 + w1 * b1 + w2 * b2;
            if (matType === MAT_PETAL && back > 0.5) {
              // petal back is a dusty rose with a green base and pale rim
              const av = v < 0 ? -v : v;
              const ruffleOff = (w0 * a0 + w1 * a1 + w2 * a2) * 0.028;
              const edgeT = clamp((av - (0.80 + ruffleOff)) * 10.0, 0, 1);
              const tipT = clamp((u - 0.88) * 11.5, 0, 1);
              const rim = (edgeT > tipT ? edgeT : tipT) * 0.7;
              const greenBase = clamp((0.30 - u) * 4.0, 0, 1);
              const midrib = (1 / (1 + av * av * 20)) * clamp((u - 0.12) * 3.0, 0, 1);
              r = 206 - midrib * 30 + mTint * 14;
              g = 70 + av * 40 - midrib * 10;
              bb = 132 + av * 28 - midrib * 18;
              const gz = greenBase > mBudGreen ? greenBase : mBudGreen;
              if (gz > 0.01) {
                r += (70 - r) * gz;
                g += (170 - g) * gz;
                bb += (92 - bb) * gz;
              }
              if (rim > 0.01) {
                r += (236 - r) * rim;
                g += (196 - g) * rim;
                bb += (220 - bb) * rim;
              }
              const litB = clamp(lit * 0.80 * mDepthLit * (0.80 + 0.20 * clamp(u * 4, 0, 1)), 0.22, 1.0);
              r = r * litB + spec * 18;
              g = g * litB + spec * 12;
              bb = bb * litB + spec * 16;
            } else if (matType === MAT_PETAL) {
              // ============================================================
              //  Lily petal shading
              // ============================================================
              const av = v < 0 ? -v : v;
              // White ruffled border around each petal
              const ruffleOff = (w0 * a0 + w1 * a1 + w2 * a2) * 0.028;
              const edgeT = clamp((av - (0.80 + ruffleOff)) * 10.0, 0, 1);
              const edgeMask = edgeT * edgeT * (3 - 2 * edgeT);
              const tipT = clamp((u - 0.88) * 11.5, 0, 1);
              const tipMask = tipT * tipT * (3 - 2 * tipT);
              const whiteRim = edgeMask > tipMask ? edgeMask : tipMask;

              // Golden-lime throat (u < 0.17); the mid-vein fades out by u = 0.22
              const tU = clamp((0.17 - u) * 6.6, 0, 1);
              const tV = clamp((0.68 - av) * 1.75, 0, 1);
              const throatStar = tU * tU * (3 - 2 * tU) * tV * tV * (3 - 2 * tV);
              const midVein = (1 / (1 + av * av * 54)) * clamp((0.22 - u) * 5.2, 0, 1);
              const throatMask = clamp(throatStar + midVein * 0.72, 0, 1);

              // Magenta-rose midrib (u > 0.20) that shades the fold
              const midribDepth = (1 / (1 + av * av * 16)) * clamp((u - 0.20) * 3.2, 0, 1) * (1 - tipMask);

              // Hot pink to magenta-rose (#ff2f8c -> #ff78bd) over most of the petal
              r = 255 - midribDepth * 44 + mTint * 16;
              g = 46 + av * av * 74 - midribDepth * 22 + mTint * 22;
              bb = 140 + av * 52 - midribDepth * 38;

              if (throatMask > 0.01) {
                const goldCore = clamp((0.12 - u) * 8.5, 0, 1);
                r += ((226 + 29 * goldCore) - r) * throatMask;
                g += ((255 - 10 * goldCore) - g) * throatMask;
                bb += ((74 + 18 * goldCore) - bb) * throatMask;
              }

              if (whiteRim > 0.01) {
                r += (255 - r) * whiteRim;
                g += (244 - g) * whiteRim;
                bb += (251 - bb) * whiteRim;
              }

              // Deep-magenta freckles (rgb(120, 10, 56)), kept off black
              if (u > 0.16 && u < 0.46 && av < 0.44 && mOpen > 0.24) {
                const spot = freckleSpot(u, v, mSeed);
                if (spot > 0.14) {
                  const sFade = clamp((u - 0.16) * 12, 0, 1) * clamp((0.46 - u) * 9.0, 0, 1) *
                    clamp((0.44 - av) * 6.0, 0, 1) * clamp((mOpen - 0.24) * 3.8, 0, 1);
                  const sAmt = clamp(spot * sFade * 0.85, 0, 0.85);
                  r += (120 - r) * sAmt;
                  g += (10 - g) * sAmt;
                  bb += (56 - bb) * sAmt;
                }
              }

              // Green-to-pink blend while the flower is still a closed bud
              if (mBudGreen > 0.01) {
                const greenZone = clamp((0.62 - u) * 1.9, 0, 1) * mBudGreen;
                r += (54 - r) * greenZone;
                g += (208 - g) * greenZone;
                bb += (92 - bb) * greenZone;
              }

              const whorlAo = mOuterDim + (1 - mOuterDim) * clamp((u - 0.14) * 2.3, 0, 1);
              const baseShadow = 0.72 + 0.28 * clamp(u * 5.2, 0, 1);
              const microVein = Math.sin(av * 19.0 + u * 2.4) * 0.055 * (1 - whiteRim) * (1 - throatMask);
              const litFinal = clamp(
                (lit * whorlAo * baseShadow * mDepthLit + microVein) * (1 - whiteRim * 0.10) + whiteRim * 0.24 + throatMask * 0.20,
                0.28, 1.22
              );
              r = r * litFinal + spec * 36;
              g = g * litFinal + spec * 24;
              bb = bb * litFinal + spec * 34;
            } else if (matType === MAT_BRACT) {
              // ============================================================
              //  Poinsettia bract: crimson base, scarlet blade, sunken veins
              // ============================================================
              const av = v < 0 ? -v : v;
              const midrib = (1 / (1 + av * av * 70)) * clamp(u * 4, 0, 1) * (1 - clamp((u - 0.9) * 10, 0, 1));
              // pinnate side veins angled toward the tip
              const sv = u * 6.5 - av * 2.6 + mSeed * 0.37;
              const fr = sv - Math.floor(sv);
              const side = (fr < 0.14 ? 1 - fr / 0.14 : 0) * clamp((0.86 - av) * 3, 0, 1) * clamp(u * 5, 0, 1);
              const vein = midrib > side * 0.7 ? midrib : side * 0.7;
              const k = clamp(u * 2.2, 0, 1);
              r = 140 + 92 * k + mTint * 20;
              g = 8 + 22 * k + av * 10;
              bb = 26 + 16 * k;
              r *= 1 - 0.26 * vein;
              g *= 1 - 0.30 * vein;
              if (back > 0.5) {
                r = r * 0.80 + 10;
                g += 8;
                bb += 10;
              }
              if (mBudGreen > 0.01) {
                const gz = mBudGreen * (0.55 + 0.45 * clamp((0.7 - u) * 2, 0, 1));
                r += (60 - r) * gz;
                g += (150 - g) * gz;
                bb += (70 - bb) * gz;
              }
              const litB = clamp(lit * mDepthLit * mOuterDim * (0.72 + 0.28 * clamp(u * 3, 0, 1)), 0.30, 1.22);
              r = r * litB + spec * 40;
              g = g * litB + spec * 18;
              bb = bb * litB + spec * 20;
            } else if (matType === MAT_PEONY) {
              // ============================================================
              //  Peony petal: coral at the heart, blush body, pale ruffled rim
              // ============================================================
              const av = v < 0 ? -v : v;
              const k = clamp(u * 1.6, 0, 1);
              r = 232 + 23 * k;
              g = 64 + 66 * k;
              bb = 108 + 52 * k;
              const rim = clamp((u - 0.74) * 3.5, 0, 1) * 0.7 + clamp((av - 0.78) * 3, 0, 1) * 0.35;
              if (rim > 0.01) {
                const rm = rim > 1 ? 1 : rim;
                r += (255 - r) * rm;
                g += (204 - g) * rm;
                bb += (214 - bb) * rm;
              }
              // the inner rings are a deeper coral pink
              const deep = mRing * 0.6;
              r += (220 - r) * deep;
              g += (52 - g) * deep;
              bb += (100 - bb) * deep;
              if (back > 0.5) {
                r += (246 - r) * 0.3;
                g += (190 - g) * 0.3;
                bb += (200 - bb) * 0.3;
              }
              if (mBudGreen > 0.01) {
                const gz = mBudGreen * clamp((0.72 - u) * 1.6, 0, 1);
                r += (96 - r) * gz;
                g += (168 - g) * gz;
                bb += (92 - bb) * gz;
              }
              const striate = Math.sin(av * 26 + u * 3 + mSeed) * 0.035;
              const litB = clamp(
                (lit * 1.12 - 0.08) * mDepthLit * mOuterDim * (0.52 + 0.48 * clamp(u * 2.2, 0, 1)) * (back > 0.5 ? 0.84 : 1) + striate,
                0.26, 1.20
              );
              r = r * litB + spec * 26;
              g = g * litB + spec * 22;
              bb = bb * litB + spec * 24;
            } else if (matType === MAT_TINT) {
              // ============================================================
              //  Shared petal shading from the current color set
              // ============================================================
              const tp = tint;
              const av = v < 0 ? -v : v;
              const k = clamp(u * 1.7, 0, 1);
              r = tp.base[0] + (tp.body[0] - tp.base[0]) * k;
              g = tp.base[1] + (tp.body[1] - tp.base[1]) * k;
              bb = tp.base[2] + (tp.body[2] - tp.base[2]) * k;
              const rimT = (clamp((u - 0.78) * 4, 0, 1) + clamp((av - 0.8) * 3, 0, 1) * 0.3) * tp.rimAmt;
              if (rimT > 0.01) {
                const rm = rimT > 1 ? 1 : rimT;
                r += (tp.rim[0] - r) * rm;
                g += (tp.rim[1] - g) * rm;
                bb += (tp.rim[2] - bb) * rm;
              }
              const deep = mRing * tp.deepAmt;
              if (deep > 0.01) {
                r += (tp.deep[0] - r) * deep;
                g += (tp.deep[1] - g) * deep;
                bb += (tp.deep[2] - bb) * deep;
              }
              if (back > 0.5) {
                r += (tp.back[0] - r) * 0.35;
                g += (tp.back[1] - g) * 0.35;
                bb += (tp.back[2] - bb) * 0.35;
              }
              if (mBudGreen > 0.01) {
                const gz = mBudGreen * clamp((0.78 - u) * 1.6, 0, 1);
                r += (tp.bud[0] - r) * gz;
                g += (tp.bud[1] - g) * gz;
                bb += (tp.bud[2] - bb) * gz;
              }
              const striate = Math.sin(av * tp.striF + u * 3 + mSeed) * tp.striA;
              const litB = clamp(
                (lit * 1.1 - 0.06) * mDepthLit * mOuterDim * (0.58 + 0.42 * clamp(u * 2.4, 0, 1)) * (back > 0.5 ? 0.86 : 1) + striate,
                0.26, 1.22
              );
              r = r * litB + spec * 28;
              g = g * litB + spec * 24;
              bb = bb * litB + spec * 24;
            } else if (matType === MAT_PAPER) {
              // ============================================================
              //  Wrapping paper in the occasion's palette
              // ============================================================
              const av = v < 0 ? -v : v;
              const pleatVal = w0 * a0 + w1 * a1 + w2 * a2;
              const eV = clamp((av - 0.87) * 8.5, 0, 1);
              const eU = clamp((u - 0.89) * 10.0, 0, 1);
              const edgeBorder = eV > eU ? eV : eU;

              // Crease shading: dark valleys, mid panels, light ridges
              const ridgePos = pleatVal > 0.25 ? (pleatVal - 0.25) * 1.33 : 0;
              const ridgeHi = ridgePos * ridgePos * 0.62;
              const valleyNeg = pleatVal < -0.15 ? (-0.15 - pleatVal) * 1.18 : 0;
              const valleyAo = valleyNeg * 0.48;

              let waistDim = 1.0;
              if (mPaperWaist > 0 && u < 0.24) {
                waistDim = 0.56 + 0.44 * (u * 4.17);
              }
              const topFoldHi = mPaperTopBias > 0 && u > 0.82 ? (u - 0.82) * 1.8 : 0;
              // inside of the cone reads as a deeper shadowed tone
              const insideDim = 1 - back * 0.34;
              const shade = clamp((lit * 0.80 * waistDim + ridgeHi - valleyAo + topFoldHi) * insideDim, 0.08, 1.20);

              if (mPaperTissue > 0) {
                const tp = pal.tissue;
                r = tp.base[0] + tp.shade[0] * shade + edgeBorder * tp.edge[0];
                g = tp.base[1] + tp.shade[1] * shade + edgeBorder * tp.edge[1];
                bb = tp.base[2] + tp.shade[2] * shade + edgeBorder * tp.edge[2];
              } else {
                const pp = pal.paper;
                const innerPocketDim = (mPaperTopBias > 0 && u > 0.55) ? (1 - clamp((u - 0.55) * 0.80, 0, 0.32)) : 1.0;
                const shOuter = shade * innerPocketDim;
                r = pp.base[0] + pp.shade[0] * shOuter + edgeBorder * pp.edge[0] + ridgeHi * pp.ridge[0] + spec * pp.spec[0];
                g = pp.base[1] + pp.shade[1] * shOuter + edgeBorder * pp.edge[1] + ridgeHi * pp.ridge[1] + spec * pp.spec[1];
                bb = pp.base[2] + pp.shade[2] * shOuter + edgeBorder * pp.edge[2] + ridgeHi * pp.ridge[2] + spec * pp.spec[2];
              }

              // Darken the paper just behind the envelope so the cream envelope stands out
              if (mEnvHalo > 0) {
                const edx = (px + 0.5 - mEnvPx) * mEnvInvRx;
                const edy = (py + 0.5 - mEnvPy) * mEnvInvRy;
                const ed2 = edx * edx + edy * edy;
                if (ed2 < 1.0) {
                  const haloDim = 0.38 + 0.62 * ed2 * ed2;
                  r *= haloDim;
                  g *= haloDim;
                  bb *= haloDim;
                }
              }
            } else if (matType === MAT_SATIN) {
              // ============================================================
              //  Satin ribbon and bow in the occasion's palette
              // ============================================================
              const sv = mSatinMode === 1 ? (u * 2 - 1) : v;
              const av = sv < 0 ? -sv : sv;
              const sheen = (1 - av * av) * 0.32 + spec * 0.45;
              const edgeTrim = av > 0.80 ? (av - 0.80) * 0.95 : 0;
              const pinch = mSatinMode === -1 ? (0.50 + 0.50 * (w0 * a0 + w1 * a1 + w2 * a2)) : 1.0;
              const sh = clamp((lit * 0.78 + sheen + edgeTrim) * pinch, 0.24, 1.15);
              const sp = pal.satin;
              r = sp.base[0] + sp.range[0] * sh + spec * sp.spec[0];
              g = sp.base[1] + sp.range[1] * sh + spec * sp.spec[1];
              bb = sp.base[2] + sp.range[2] * sh + spec * sp.spec[2];
            } else if (matType === MAT_LEAF) {
              // ============================================================
              //  Lance leaf with a lighter mid-vein
              // ============================================================
              const av = v < 0 ? -v : v;
              const vein = (1 / (1 + av * av * 38)) * (1 - 0.35 * u);
              const edgeHi = av > 0.80 ? (av - 0.80) * 1.2 : 0;
              const tipFresh = u > 0.55 ? (u - 0.55) * 0.42 : 0;
              const shade = clamp(lit * (0.78 + 0.24 * u) + edgeHi, 0.22, 1.16);
              const baseAo = (u < 0.24 ? (0.74 + 0.26 * (u * 4.17)) : 1.0) * mLeafShade;
              // leaf undersides are darker and a touch cooler with a softer vein
              const backAo = 1 - back * 0.36;
              const veinK = 1 - back * 0.45;
              r = (20 + 48 * shade + vein * 82 * veinK + tipFresh * 38 + spec * 36) * baseAo * backAo;
              g = (94 + 134 * shade + vein * 68 * veinK + tipFresh * 30 + spec * 46) * baseAo * backAo;
              bb = (46 + 76 * shade + vein * 34 * veinK + tipFresh * 16 + spec * 24) * baseAo * (1 - back * 0.22);
            } else if (matType === MAT_BUD) {
              // ============================================================
              //  Ribbed bud (emerald -> chartreuse -> rose pink)
              // ============================================================
              const ribSeam = w0 * a0 + w1 * a1 + w2 * a2;
              const tipWhite = clamp((u - 0.86) * 7.0, 0, 1);
              if (u < 0.42) {
                const k = clamp(u / 0.42, 0, 1);
                r = 38 + 134 * k;
                g = 198 + 46 * k;
                bb = 84 + 14 * k;
              } else {
                const k = clamp(((u - 0.42) / 0.50) * mBudPink, 0, 1);
                r = 172 + 83 * k;
                g = 244 - 182 * k;
                bb = 98 + 86 * k;
              }
              if (tipWhite > 0.01) {
                r += (255 - r) * tipWhite;
                g += (226 - g) * tipWhite;
                bb += (242 - bb) * tipWhite;
              }
              const sh = clamp(lit * (0.98 - ribSeam * 0.22) + tipWhite * 0.14, 0.42, 1.18);
              r = r * sh + spec * 36;
              g = g * sh + spec * 30;
              bb = bb * sh + spec * 34;
            } else if (matType === MAT_ENV_BODY) {
              // ============================================================
              //  Cream envelope pocket (#fff0e2) with taupe border and folds (#8c5e54)
              // ============================================================
              const au = u < 0 ? -u : u;
              const av = v < 0 ? -v : v;
              // Taupe outline around the rectangle so the envelope edge stays visible
              const border = (au > 0.90 || av > 0.86) ? 1 : 0;
              // Bottom diagonal fold lines from (-1, -1) and (+1, -1) meeting near center
              const diagDist = Math.abs((v + 1) - (1 - au) * 1.05);
              const crease = (v < 0.18 && diagDist < 0.13) ? (1 - diagDist * 7.69) : 0;
              const panelShade = (v + 1) < (1 - au) * 1.05 ? 0.90 : 0.98;
              const pocketShadow = (mEnvOpen > 0.01 && v > 0.42 && au < 0.86)
                ? mEnvOpen * clamp((v - 0.42) * 1.9, 0, 1) * 0.40
                : 0;

              r = 255 * panelShade;
              g = 240 * panelShade;
              bb = 226 * panelShade;
              if (border) {
                r = 140; g = 94; bb = 84;
              } else if (crease > 0.02) {
                const cAmt = crease * 0.92;
                r += (130 - r) * cAmt;
                g += (82 - g) * cAmt;
                bb += (74 - bb) * cAmt;
              }
              const sh = clamp((0.88 + 0.14 * lit - pocketShadow) * mEnvFade, 0.18, 1.10);
              r *= sh; g *= sh; bb *= sh;
            } else if (matType === MAT_ENV_FLAP) {
              // ============================================================
              //  Hinged triangular top flap with taupe V-lines (#8c5e54)
              // ============================================================
              const au = u < 0 ? -u : u;
              const vBorder = au > 0.80 ? clamp((au - 0.80) * 5.2, 0, 1) : 0;
              const topEdge = v < 0.12 ? 1 : 0;
              r = mEnvInner > 0 ? 232 : 255;
              g = mEnvInner > 0 ? 202 : 244;
              bb = mEnvInner > 0 ? 188 : 230;
              if (topEdge) {
                r = 144; g = 96; bb = 86;
              } else if (vBorder > 0.04) {
                const bAmt = vBorder * 0.94;
                r += (126 - r) * bAmt;
                g += (78 - g) * bAmt;
                bb += (70 - bb) * bAmt;
              }
              const sh = clamp((0.92 + 0.12 * lit) * mEnvFade, 0.20, 1.12);
              r *= sh; g *= sh; bb *= sh;
            } else if (matType === MAT_BUTTERFLY) {
              // heart wing deep violet or rose toward the body glowing pink rim at the edge
              const rim = clamp((u - 0.80) * 6.0, 0, 1);
              const spot = Math.exp(-((u - 0.55) * (u - 0.55) + (v - 0.38) * (v - 0.38)) * 60);
              const inR = mix(214, 118, mButterHue), inG = mix(40, 44, mButterHue), inB = mix(132, 210, mButterHue);
              const outR = mix(255, 196, mButterHue), outG = mix(128, 120, mButterHue), outB = mix(196, 255, mButterHue);
              const k = clamp(u * 1.1, 0, 1);
              r = mix(inR, outR, k);
              g = mix(inG, outG, k);
              bb = mix(inB, outB, k);
              r += (255 - r) * (rim * 0.55 + spot * 0.45);
              g += (226 - g) * (rim * 0.40 + spot * 0.45);
              bb += (246 - bb) * (rim * 0.55 + spot * 0.45);
              const sh = clamp(0.55 + lit * 0.55 + spec * 0.3, 0.45, 1.25);
              r *= sh; g *= sh; bb *= sh;
            } else if (matType === MAT_ENV_LETTER) {
              // ============================================================
              //  Ivory letter card with rose ruled lines
              // ============================================================
              const au = u < 0 ? -u : u;
              const border = (au > 0.90 || v > 0.90) ? 1 : 0;
              const textLine = (!border && au < 0.72 && v > 0.16 && v < 0.84 && ((v * 6.5) % 1) > 0.64) ? 1 : 0;
              if (border) {
                r = 176; g = 132; bb = 128;
              } else if (textLine) {
                r = 186; g = 92; bb = 128;
              } else {
                r = 255; g = 250; bb = 242;
              }
              const sh = clamp((0.94 + 0.08 * lit) * mEnvFade, 0.25, 1.12);
              r *= sh; g *= sh; bb *= sh;
            }

            zBuf[idx] = z;
            idBuf[idx] = id;
            const cr = r < 0 ? 0 : r > 255 ? 255 : r | 0;
            const cg = g < 0 ? 0 : g > 255 ? 255 : g | 0;
            const cb = bb < 0 ? 0 : bb > 255 ? 255 : bb | 0;
            if (c32) {
              c32[idx] = 0xff000000 | (cb << 16) | (cg << 8) | cr;
            } else {
              const o = idx << 2;
              colorData[o] = cr;
              colorData[o + 1] = cg;
              colorData[o + 2] = cb;
              colorData[o + 3] = 255;
            }
          }
        }
        w0 += dw0dx;
        w2 += dw2dx;
        z += dzdx;
      }
      w0Row += dw0dy;
      w2Row += dw2dy;
      zRow += dzdy;
    }
  }

  // --------------------------------------------------------------------------
  //  Z-buffered ellipsoid and curved tube primitives
  // --------------------------------------------------------------------------

  function stampEllipsoid(wx, wy, wz, rxW, ryW, rot2d, id, rBase, gBase, bBase, rHi, gHi, bHi) {
    const p = projectPoint(wx, wy, wz);
    const s = p.persp * proj.scale;
    const rxPhys = Math.max(0.65, rxW * s);
    const ryPhys = Math.max(0.65, ryW * s);
    const maxPhys = rxPhys > ryPhys ? rxPhys : ryPhys;
    // exact cell bounds of the ellipse so tiny florets touch only a few cells
    const padX = maxPhys * proj.invAspect;
    const ix0 = Math.max(0, Math.floor(p.x - 0.5 - padX));
    const ix1 = Math.min(bufCols - 1, Math.ceil(p.x - 0.5 + padX));
    const iy0 = Math.max(0, Math.floor(p.y - 0.5 - maxPhys));
    const iy1 = Math.min(bufRows - 1, Math.ceil(p.y - 0.5 + maxPhys));

    const ca = Math.cos(rot2d), sa = Math.sin(rot2d);
    const invRx = 1 / rxPhys;
    const invRy = 1 / ryPhys;
    const zRad = (rxW + ryW) * 0.5;
    const cAsp = proj.cellAspect;
    const c32 = colorData32;

    for (let py = iy0; py <= iy1; py++) {
      const dyP = py + 0.5 - p.y;
      const rowOff = py * bufCols;
      for (let px = ix0; px <= ix1; px++) {
        const dxP = (px + 0.5 - p.x) * cAsp;
        const lx = (dxP * ca + dyP * sa) * invRx;
        const ly = (-dxP * sa + dyP * ca) * invRy;
        const d2 = lx * lx + ly * ly;
        if (d2 > 1) continue;
        const nz = Math.sqrt(1 - d2);
        const z = p.z + nz * zRad;
        const idx = rowOff + px;
        if (z < zBuf[idx]) continue;

        const dLit = -lx * 0.35 - ly * 0.50 + nz * 0.79;
        const ndl = clamp(0.52 + 0.54 * (dLit > 0 ? dLit : 0), 0, 1.15);
        const hLit = -lx * 0.25 - ly * 0.45 + nz * 0.85;
        const h2 = hLit > 0 ? hLit * hLit : 0;
        const hi = h2 * h2 * h2;

        zBuf[idx] = z;
        idBuf[idx] = id;
        const r = rBase * ndl + (rHi - rBase) * hi;
        const g = gBase * ndl + (gHi - gBase) * hi;
        const b = bBase * ndl + (bHi - bBase) * hi;
        const cr = r < 0 ? 0 : r > 255 ? 255 : r | 0;
        const cg = g < 0 ? 0 : g > 255 ? 255 : g | 0;
        const cb = b < 0 ? 0 : b > 255 ? 255 : b | 0;
        if (c32) {
          c32[idx] = 0xff000000 | (cb << 16) | (cg << 8) | cr;
        } else {
          const o = idx << 2;
          colorData[o] = cr;
          colorData[o + 1] = cg;
          colorData[o + 2] = cb;
          colorData[o + 3] = 255;
        }
      }
    }
  }

  const ptA = { x: 0, y: 0, z: 0 };
  const ptB = { x: 0, y: 0, z: 0 };
  const spA = { x: 0, y: 0, z: 0, persp: 1 };
  const spB = { x: 0, y: 0, z: 0, persp: 1 };

  function drawTube3D(evalCurve, maxU, steps, rStart, rEnd, id, rDark, gDark, bDark, rLit, gLit, bLit) {
    if (maxU <= 0.002) return;
    const actualSteps = Math.max(2, Math.ceil(steps * maxU));
    const cAsp = proj.cellAspect;
    const invAsp = proj.invAspect;
    const invScale = 1 / proj.scale;
    const c32 = colorData32;

    evalCurve(0, ptA);
    projectPoint(ptA.x, ptA.y, ptA.z, spA);

    for (let s = 1; s <= actualSteps; s++) {
      const u1 = (s / actualSteps) * maxU;
      const u0 = ((s - 1) / actualSteps) * maxU;
      evalCurve(u1, ptB);
      projectPoint(ptB.x, ptB.y, ptB.z, spB);

      const x0 = spA.x, y0 = spA.y, z0 = spA.z;
      const x1 = spB.x, y1 = spB.y, z1 = spB.z;
      const rad0 = Math.max(0.52, mix(rStart, rEnd, u0) * spA.persp * proj.scale);
      const rad1 = Math.max(0.52, mix(rStart, rEnd, u1) * spB.persp * proj.scale);
      const maxR = rad0 > rad1 ? rad0 : rad1;

      const padX = Math.ceil(maxR * invAsp) + 1;
      const padY = Math.ceil(maxR) + 1;
      const ix0 = Math.max(0, Math.floor((x0 < x1 ? x0 : x1) - padX));
      const ix1 = Math.min(bufCols - 1, Math.ceil((x0 > x1 ? x0 : x1) + padX));
      const iy0 = Math.max(0, Math.floor((y0 < y1 ? y0 : y1) - padY));
      const iy1 = Math.min(bufRows - 1, Math.ceil((y0 > y1 ? y0 : y1) + padY));

      const segDx = (x1 - x0) * cAsp;
      const segDy = y1 - y0;
      const segLen2 = segDx * segDx + segDy * segDy;
      const invSegLen2 = segLen2 > 1e-6 ? 1 / segLen2 : 0;
      const segLen = Math.sqrt(segLen2) || 1;
      const perpX = -segDy / segLen;
      const perpY = segDx / segLen;

      for (let py = iy0; py <= iy1; py++) {
        const qy = py + 0.5 - y0;
        const rowOff = py * bufCols;
        for (let px = ix0; px <= ix1; px++) {
          const qx = (px + 0.5 - x0) * cAsp;
          const tSeg = invSegLen2 > 0 ? clamp((qx * segDx + qy * segDy) * invSegLen2, 0, 1) : 0;
          const ex = qx - segDx * tSeg;
          const ey = qy - segDy * tSeg;
          const rCur = rad0 + (rad1 - rad0) * tSeg;
          const d2 = (ex * ex + ey * ey) / (rCur * rCur);
          if (d2 > 1) continue;

          const nz = Math.sqrt(1 - d2);
          const z = z0 + (z1 - z0) * tSeg + nz * rCur * invScale * 0.7;
          const idx = rowOff + px;
          if (z < zBuf[idx]) continue;

          const side = (ex * perpX + ey * perpY) / rCur;
          const shade = clamp(0.34 + 0.50 * nz - 0.26 * side, 0.18, 1.08);
          const tipLift = 0.90 + 0.14 * (u0 + (u1 - u0) * tSeg);

          zBuf[idx] = z;
          idBuf[idx] = id;
          const r = mix(rDark, rLit, shade) * tipLift;
          const g = mix(gDark, gLit, shade) * tipLift;
          const b = mix(bDark, bLit, shade) * tipLift;
          const cr = r < 0 ? 0 : r > 255 ? 255 : r | 0;
          const cg = g < 0 ? 0 : g > 255 ? 255 : g | 0;
          const cb = b < 0 ? 0 : b > 255 ? 255 : b | 0;
          if (c32) {
            c32[idx] = 0xff000000 | (cb << 16) | (cg << 8) | cr;
          } else {
            const o = idx << 2;
            colorData[o] = cr;
            colorData[o + 1] = cg;
            colorData[o + 2] = cb;
            colorData[o + 3] = 255;
          }
        }
      }

      spA.x = spB.x; spA.y = spB.y; spA.z = spB.z; spA.persp = spB.persp;
    }
  }

  // --------------------------------------------------------------------------
  //  1. Stems and lance leaves (ID.STEM)
  // --------------------------------------------------------------------------

  function evalQuadraticStem(bx, by, bz, cx, cy, cz, ex, ey, ez, phase, u, out) {
    const iu = 1 - u;
    const x = iu * iu * bx + 2 * iu * u * cx + u * u * ex;
    const y = iu * iu * by + 2 * iu * u * cy + u * u * ey;
    const z = iu * iu * bz + 2 * iu * u * cz + u * u * ez;
    const sw = evalSway(y, phase, 1);
    out.x = x + sw.dx;
    out.y = y + sw.dy;
    out.z = z + sw.dz;
  }

  function renderStemsAndLeaves(t) {
    // a lily stems
    for (let i = 0; i < LILIES.length; i++) {
      const f = LILIES[i];
      const prog = easeOutCubic(clamp((t - f.stemDelay) / 1.95, 0, 1));
      if (prog <= 0.01) continue;

      buildBasis(f.yaw, f.pitch, f.roll, basis);
      const ex = f.x - basis.fx * 0.05;
      const ey = f.y - basis.fy * 0.05 - 0.02;
      const ez = f.z - basis.fz * 0.05;

      drawTube3D(
        (u, out) => evalQuadraticStem(f.stemBaseX, -0.78, 0.02, f.stemCtrlX, f.stemCtrlY, f.stemCtrlZ, ex, ey, ez, f.phase, u, out),
        prog, 10, 0.018, 0.013, ID.STEM,
        18, 92, 46, 84, 236, 134
      );
    }

    // b bud stems
    const budCount = traits.buds ? BUDS.length : 0;
    for (let i = 0; i < budCount; i++) {
      const b = BUDS[i];
      const prog = easeOutCubic(clamp((t - b.stemDelay) / 1.90, 0, 1));
      if (prog <= 0.01) continue;

      drawTube3D(
        (u, out) => evalQuadraticStem(b.stemBaseX, -0.76, 0.02, b.stemCtrlX, b.stemCtrlY, b.stemCtrlZ, b.x, b.y, b.z, b.phase, u, out),
        prog, 9, 0.016, 0.013, ID.STEM,
        22, 102, 52, 92, 242, 142
      );
    }

    // c sweeping lance leaves
    const NU = 6, NV = 4, stride = NV + 1;
    for (let li = 0; li < LEAVES.length; li++) {
      const lf = LEAVES[li];
      const prog = easeOutCubic(clamp((t - lf.start) / 1.05, 0, 1));
      if (prog <= 0.02) continue;

      const dLen = Math.hypot(lf.dx, lf.dy, lf.dz) || 1;
      const ax = lf.dx / dLen, ay = lf.dy / dLen, az = lf.dz / dLen;
      let sx = ay, sy = -ax;
      const sLen = Math.hypot(sx, sy) || 1;
      sx /= sLen; sy /= sLen;
      const nx = sy * az;
      const ny = -sx * az;
      const nz = sx * ay - sy * ax;

      const ct = Math.cos(lf.twist), st = Math.sin(lf.twist);
      const rx = sx * ct + nx * st;
      const ry = sy * ct + ny * st;
      const rz = nz * st;
      const ux = -sx * st + nx * ct;
      const uy = -sy * st + ny * ct;
      const uz = nz * ct;

      const curLen = lf.len * prog;
      const curWid = lf.wid * (0.35 + 0.65 * prog);
      const uncurl = 1 - prog;

      for (let i = 0; i <= NU; i++) {
        const u = i / NU;
        const wProf = Math.pow(Math.sin(u * PI), 0.72) * (1 - 0.16 * u) + 0.03 * (1 - u);
        const halfW = curWid * wProf;
        const archDroop = (lf.droop + uncurl * 0.18) * u * u * curLen;
        const archOut = Math.sin(u * PI) * 0.045 * curLen;

        const cx = lf.bx + ax * (curLen * u) + ux * archOut;
        const cy = lf.by + ay * (curLen * u) - archDroop + uy * archOut;
        const cz = lf.bz + az * (curLen * u) + uz * archOut;

        const sw = evalSway(cy, lf.phase, 1.05);
        const bcx = cx + sw.dx, bcy = cy + sw.dy, bcz = cz + sw.dz;

        for (let j = 0; j <= NV; j++) {
          const v = (j / NV) * 2 - 1;
          const idx = i * stride + j;
          const vFold = Math.abs(v) * 0.018 * curLen * Math.sin(u * PI);
          vWx[idx] = bcx + rx * (v * halfW) + ux * vFold;
          vWy[idx] = bcy + ry * (v * halfW) + uy * vFold;
          vWz[idx] = bcz + rz * (v * halfW) + uz * vFold;
          vU[idx] = u;
          vV[idx] = v;
        }
      }

      mLeafShade = (lf.dark ? 0.58 : 1.0) * traits.leafShade;
      rasterGrid(NU, NV, ID.STEM, MAT_LEAF);
    }
  }

  // --------------------------------------------------------------------------
  //  2. Wrapping paper cone and satin ribbon
  // --------------------------------------------------------------------------

  // wrapping paper cone that goes all the way around the stems
  // waist sits under the ribbon and the rim is low at the front and high at the back
  const CONE_WAIST_Y = -0.475;
  const CONE_WAIST_Z = 0.08;
  const CONE_WAIST_RX = 0.12;
  const CONE_WAIST_RZ = 0.10;
  const CONE_RIM_RX = 0.50;
  const CONE_RIM_RZ = 0.36;
  const CONE_RIM_Z = -0.03;
  const CONE_PANELS = 8;
  const RIBBON_RX = 0.165;
  const RIBBON_RZ = 0.135;
  const BOW_Z = CONE_WAIST_Z + RIBBON_RZ;

  function coneRimY(theta) {
    return -0.11 + 0.34 * (1 - Math.cos(theta)) * 0.5;
  }

  function setEnvelopeHalo(t) {
    if (t >= ENVELOPE_START && proj.facing > 0.05) {
      const eb = getEnvelopeBasis(t);
      const ep = projectPoint(eb.cx, eb.cy, eb.cz);
      const sEnv = ep.persp * proj.scale;
      mEnvHalo = eb.appear * proj.facing * proj.facing;
      mEnvPx = ep.x;
      mEnvPy = ep.y;
      mEnvInvRx = 1 / Math.max(2, 0.225 * sEnv * proj.invAspect);
      mEnvInvRy = 1 / Math.max(2, 0.142 * sEnv);
    } else {
      mEnvHalo = 0;
    }
  }

  function renderWrapCone(t) {
    const prog = easeOutCubic(clamp((t - 0.90) / 1.75, 0, 1));
    if (prog <= 0.02) return;

    const NU = 6, NV = 5, stride = NV + 1;
    const span = (TWO_PI / CONE_PANELS) * 1.24;

    mPaperWaist = 0;
    mPaperTissue = 0;
    mPaperTopBias = 1;

    for (let p = 0; p < CONE_PANELS; p++) {
      const thetaC = (p + 0.5) * (TWO_PI / CONE_PANELS);
      // back panels unfold first, then the front ones
      const frontness = (1 + Math.cos(thetaC)) * 0.5;
      const pProg = easeOutCubic(clamp(prog * 1.18 - frontness * 0.16, 0, 1));
      if (pProg <= 0.02) continue;

      // alternate panels sit slightly outside so the overlaps read as folds
      const layer = 1 + 0.035 * (p & 1);
      const tilt = (p & 1) ? 1 : -1;
      const phase = p * 1.37 + 0.6;

      for (let i = 0; i <= NU; i++) {
        const u = i / NU;
        const ug = u * pProg;
        const flare = Math.pow(ug, 0.88);
        const rxBase = mix(CONE_WAIST_RX, CONE_RIM_RX, flare) * layer;
        const rzBase = mix(CONE_WAIST_RZ, CONE_RIM_RZ, flare) * layer;
        const cz = mix(CONE_WAIST_Z, CONE_RIM_Z, ug);
        for (let j = 0; j <= NV; j++) {
          const vt = j / NV;
          const v = vt * 2 - 1;
          const idx = i * stride + j;
          const theta = thetaC + v * span * 0.5;
          const sT = Math.sin(theta), cT = Math.cos(theta);

          const yTop = coneRimY(theta) + 0.04 * Math.sin(vt * PI) + 0.05 * tilt * v;
          const wy = mix(CONE_WAIST_Y, yTop, ug);
          const pWave = Math.sin(v * PI * 1.5 + phase);
          const radial = pWave * 0.026 * flare - Math.abs(v) * 0.012 * flare;

          const sw = evalSway(wy, phase, 0.42);
          vWx[idx] = sT * (rxBase + radial) + sw.dx;
          vWy[idx] = wy + sw.dy;
          vWz[idx] = cz + cT * (rzBase + radial) + sw.dz;
          vU[idx] = u;
          vV[idx] = v;
          vAux[idx] = pWave;
        }
      }
      rasterGrid(NU, NV, ID.WRAP, MAT_PAPER);
    }
  }

  function renderWrapSkirt(t) {
    const skirtProg = easeOutCubic(clamp((t - 1.10) / 1.55, 0, 1));
    if (skirtProg <= 0.02) return;

    const NU = 5, NV = 16, stride = NV + 1;
    for (let i = 0; i <= NU; i++) {
      const u = i / NU;
      const ug = u * skirtProg;
      const yBase = mix(CONE_WAIST_Y, -0.96, ug);
      const halfW = mix(0.116, 0.350, Math.pow(ug, 0.88));
      const halfD = 0.095 + 0.068 * ug;
      for (let j = 0; j <= NV; j++) {
        const vt = j / NV;
        // reversed so the outer face matches the cone winding
        const theta = (1 - vt) * TWO_PI;
        const sT = Math.sin(theta), cT = Math.cos(theta);
        const idx = i * stride + j;
        const pWave = Math.cos(theta * 7);
        const hemDrop = (0.026 + 0.018 * cT + 0.014 * sT) * ug;
        const radial = 1 + pWave * 0.09 * ug;

        const wx = sT * halfW * radial;
        const wy = yBase - hemDrop;
        const wz = CONE_WAIST_Z + cT * halfD * radial;

        const sw = evalSway(wy, 0.2, 0.24);
        vWx[idx] = wx + sw.dx;
        vWy[idx] = wy + sw.dy;
        vWz[idx] = wz + sw.dz;
        vU[idx] = u;
        vV[idx] = 0;
        vAux[idx] = pWave;
      }
    }
    mPaperTissue = 0;
    mPaperWaist = 1;
    mPaperTopBias = 0;
    mEnvHalo = 0;
    rasterGrid(NU, NV, ID.WRAP, MAT_PAPER);
  }

  function renderRibbon(t) {
    const frontProg = easeOutCubic(clamp((t - 1.15) / 1.75, 0, 1));
    if (frontProg <= 0.02) return;

    // satin ring, teardrop bow and hanging tails
    const ribProg = easeOutCubic(clamp((t - 1.85) / 1.35, 0, 1));
    if (ribProg <= 0.02) return;

    const bowProg = easeOutBack(clamp((ribProg - 0.18) / 0.72, 0, 1));
    if (bowProg > 0.02) {
      const kSw = evalSway(-0.48, 0.6, 0.30);
      const kn = pal.knot;
      stampEllipsoid(
        kSw.dx, -0.48 + kSw.dy, BOW_Z + 0.040 + kSw.dz,
        0.042 * bowProg, 0.035 * bowProg, 0,
        ID.WRAP,
        kn[0], kn[1], kn[2],
        kn[3], kn[4], kn[5]
      );

      mSatinMode = -1;
      const bNU = 12, bNV = 2, bStride = bNV + 1;
      for (let side = -1; side <= 1; side += 2) {
        for (let i = 0; i <= bNU; i++) {
          const u = i / bNU;
          const th = u * TWO_PI;
          const cT = Math.cos(th), sT = Math.sin(th);
          const lobe = 0.5 - 0.5 * cT;
          const sHalf = Math.sin(th * 0.5);

          const cx = side * (0.014 + 0.215 * lobe * bowProg);
          const cy = -0.48 + (0.078 * sT * sHalf - 0.018 * lobe) * bowProg;
          // lobes hug the ring and curl back toward the sides
          const cz = BOW_Z + 0.014 + 0.032 * lobe + 0.010 * sT - 0.022 * lobe * lobe * bowProg;

          const tx = side * (0.215 * 0.5 * sT);
          const ty = 0.078 * (cT * sHalf + 0.5 * sT * Math.cos(th * 0.5)) - 0.018 * 0.5 * sT;
          const tLen = Math.hypot(tx, ty) || 1;
          const nx = -ty / tLen;
          const ny = tx / tLen;

          const strapHalf = (0.014 + 0.014 * lobe) * bowProg;

          for (let j = 0; j <= bNV; j++) {
            const v = (j / bNV) * 2 - 1;
            const idx = i * bStride + j;
            const wx = cx + nx * (v * strapHalf);
            const wy = cy + ny * (v * strapHalf);
            const wz = cz - v * v * 0.008;
            const sw = evalSway(wy, side > 0 ? 1.0 : 0.4, 0.30);
            vWx[idx] = wx + sw.dx;
            vWy[idx] = wy + sw.dy;
            vWz[idx] = wz + sw.dz;
            vU[idx] = u;
            vV[idx] = v;
            vAux[idx] = lobe;
          }
        }
        rasterGrid(bNU, bNV, ID.WRAP, MAT_SATIN);
      }

      const tailProg = easeOutCubic(clamp((ribProg - 0.25) / 0.75, 0, 1));
      if (tailProg > 0.02) {
        mSatinMode = 0;
        const tNU = 7, tNV = 2, tStride = tNV + 1;
        for (let side = -1; side <= 1; side += 2) {
          const len = (side < 0 ? 0.35 : 0.40) * tailProg;
          for (let i = 0; i <= tNU; i++) {
            const u = i / tNU;
            const cx = side * (0.024 + 0.145 * Math.pow(u, 0.85) + Math.sin(u * 4.4) * 0.026);
            const cy = -0.49 - len * u;
            // tails hang just outside the flaring skirt
            const cz = BOW_Z + 0.022 + 0.062 * u + Math.sin(u * 3.8) * 0.014;
            const halfW = mix(0.018, 0.028, u) * (u > 0.88 ? 1 - (u - 0.88) * 5.5 : 1);
            const sw = evalSway(cy, side > 0 ? 2.4 : 1.3, 0.46);

            for (let j = 0; j <= tNV; j++) {
              const v = (j / tNV) * 2 - 1;
              const idx = i * tStride + j;
              vWx[idx] = cx + v * halfW + sw.dx;
              vWy[idx] = cy + sw.dy;
              vWz[idx] = cz - Math.abs(v) * 0.005 + sw.dz;
              vU[idx] = u;
              vV[idx] = v;
              vAux[idx] = 1;
            }
          }
          rasterGrid(tNU, tNV, ID.WRAP, MAT_SATIN);
        }
      }
    }

    // cinched satin ring all the way around the waist
    const bandNU = 3, bandNV = 18, bandStride = bandNV + 1;
    const bandSpread = Math.min(1, ribProg * 1.45);
    for (let i = 0; i <= bandNU; i++) {
      const u = i / bandNU;
      const wy = mix(-0.508, -0.452, u);
      const bulge = 1 + 0.06 * Math.sin(u * PI);
      for (let j = 0; j <= bandNV; j++) {
        const v = (j / bandNV) * 2 - 1;
        const idx = i * bandStride + j;
        const ang = v * PI * bandSpread;
        const wx = Math.sin(ang) * RIBBON_RX * bulge;
        const wz = CONE_WAIST_Z + Math.cos(ang) * RIBBON_RZ * bulge;
        const sw = evalSway(wy, 0.3, 0.28);
        vWx[idx] = wx + sw.dx;
        vWy[idx] = wy + sw.dy;
        vWz[idx] = wz + sw.dz;
        vU[idx] = u;
        vV[idx] = v;
        vAux[idx] = 1;
      }
    }
    mSatinMode = 1;
    rasterGrid(bandNU, bandNV, ID.WRAP, MAT_SATIN);
  }

  // --------------------------------------------------------------------------
  //  2b. filler flowers baby's breath waxflower and statice
  // --------------------------------------------------------------------------

  const fTip = { x: 0, y: 0, z: 0 };

  function renderFillers(t) {
    if (!traits.filler) return;
    for (let k = 0; k < FILLERS.length; k++) {
      const f = FILLERS[k];
      const stemProg = easeOutCubic(clamp((t - 0.55 - k * 0.03) / 1.9, 0, 1));
      if (stemProg <= 0.02) continue;
      const sw = evalSway(f.y, f.phase, 1.0);
      const tx = f.x + sw.dx, ty = f.y + sw.dy, tz = f.z + sw.dz;

      // thin stem rising inside the cone then bending out to the cluster
      const bx = f.baseX, by = -0.74, bz = 0.03;
      const cx = f.x * 0.25, cy = 0.08 + f.y * 0.35, cz = f.z * 0.2;
      drawTube3D(
        (u, out) => {
          const iu = 1 - u;
          const x = iu * iu * bx + 2 * iu * u * cx + u * u * f.x;
          const y = iu * iu * by + 2 * iu * u * cy + u * u * f.y;
          const z = iu * iu * bz + 2 * iu * u * cz + u * u * f.z;
          const s2 = evalSway(y, f.phase, 1);
          out.x = x + s2.dx;
          out.y = y + s2.dy;
          out.z = z + s2.dz;
        },
        stemProg, 8, 0.0075, 0.0055, ID.STEM,
        20, 86, 44, 70, 196, 112
      );

      const pop = easeOutBack(clamp((t - f.start - k * 0.02) / 1.1, 0, 1));
      if (pop <= 0.03) continue;
      const look = f.look;

      // short branchlets from the tip to each sub cluster
      for (let s = 0; s < f.subs.length; s++) {
        const sb = f.subs[s];
        fTip.x = tx; fTip.y = ty; fTip.z = tz;
        drawTube3D(
          (u, out) => {
            out.x = fTip.x + sb.x * u * pop;
            out.y = fTip.y + sb.y * u * pop;
            out.z = fTip.z + sb.z * u * pop;
          },
          1.0, 3, 0.0045, 0.0035, ID.STEM,
          26, 96, 50, 80, 206, 120
        );
      }

      const tint = traits.filler[f.type];
      const c = tint.rgb, h = tint.hi;
      for (let i = 0; i < f.florets.length; i++) {
        const fl = f.florets[i];
        const rad = look.r * tint.size * fl.s * pop;
        if (rad < 0.002) continue;
        stampEllipsoid(
          tx + fl.x * pop, ty + fl.y * pop, tz + fl.z * pop,
          rad, rad * (f.type === 2 ? 0.85 : 1), 0,
          ID.STEM,
          c[0], c[1], c[2],
          h[0], h[1], h[2]
        );
      }
    }
  }

  // --------------------------------------------------------------------------
  //  2c. heart winged butterflies
  // --------------------------------------------------------------------------

  const bfPos = { x: 0, y: 0, z: 0 };
  const bfPos2 = { x: 0, y: 0, z: 0 };
  const bfScreen = new Float32Array(BUTTERFLY_COUNT * 3);

  function butterflyPathAt(b, idx, T, presence, startleAge, startleCount, out) {
    let bump = 0;
    let extra = 0;
    if (startleCount > 0) {
      extra = (startleCount - 1) * 1.7;
      if (startleAge >= 0) {
        extra += 1.7 * (1 - Math.exp(-1.5 * startleAge));
        bump = startleAge < 4 ? Math.sin(PI * startleAge / 4) : 0;
      } else {
        extra += 1.7;
      }
    }
    const ang = b.phase + b.dir * (b.speed * T + extra);
    const away = 1 - presence;
    const R = b.orbitR + 0.06 * Math.sin(T * 0.45 + b.phase) + 0.42 * bump + away * 1.5;
    out.x = Math.sin(ang) * R;
    out.z = 0.02 + Math.cos(ang) * R * 0.92;
    out.y = b.y0 + 0.09 * Math.sin(T * 0.6 + b.phase) + 0.035 * Math.sin(T * 1.7 + b.phase * 2) +
      0.22 * bump + away * 0.6;
    return bump;
  }

  function renderButterflies(opts) {
    const presenceAll = traits.butterflies ? clamp(Number(opts.butterflies) || 0, 0, 1) : 0;
    bfScreen.fill(-1);
    if (presenceAll <= 0.001) return;
    const T = proj.time;
    const ages = opts.butterflyStartleAge;
    const counts = opts.butterflyStartleCount;

    for (let i = 0; i < BUTTERFLIES.length; i++) {
      const b = BUTTERFLIES[i];
      const pres = easeInOutCubic(clamp(presenceAll * 1.7 - i * 0.14, 0, 1));
      if (pres <= 0.01) continue;
      const age = ages ? ages[i] : -1;
      const cnt = counts ? counts[i] : 0;
      const bump = butterflyPathAt(b, i, T, pres, age, cnt, bfPos);
      butterflyPathAt(b, i, T + 0.05, pres, age >= 0 ? age + 0.05 : age, cnt, bfPos2);

      // face outward from the bouquet turned a little toward the direction of travel
      let nx = bfPos.x, nz = bfPos.z - 0.02;
      const nl = Math.hypot(nx, nz) || 1;
      nx /= nl; nz /= nl;
      let tx = bfPos2.x - bfPos.x, tz = bfPos2.z - bfPos.z;
      const tl = Math.hypot(tx, tz) || 1;
      tx /= tl; tz /= tl;
      // lean toward the viewer too so the heart shape reads from every angle
      const camX = -proj.sinY, camZ = proj.cosY;
      nx = nx * 0.45 + tx * 0.25 + camX * 0.75;
      nz = nz * 0.45 + tz * 0.25 + camZ * 0.75;
      const nl2 = Math.hypot(nx, nz) || 1;
      nx /= nl2; nz /= nl2;
      // body axis leans slightly forward over the facing direction
      const lean = 0.28;
      let upx = nx * lean, upy = 1, upz = nz * lean;
      const ul = Math.hypot(upx, upy, upz);
      upx /= ul; upy /= ul; upz /= ul;
      // right equals up cross normal
      const rx = upy * nz, ry = upz * nx - upx * nz, rz = -upy * nx;
      const rl = Math.hypot(rx, ry, rz) || 1;

      const S = b.size * (0.4 + 0.6 * pres);
      const flapHz = b.flap * (1 + 1.4 * bump);
      // wings rest mostly open as a heart and fold in a quick beat
      const beat = 0.5 + 0.5 * Math.sin(T * TWO_PI * flapHz + b.phase * 3);
      const flap = 0.06 + 0.85 * Math.pow(beat, 2.4);
      const cF = Math.cos(flap), sF = Math.sin(flap);
      mButterHue = b.hue;

      for (let side = -1; side <= 1; side += 2) {
        const lx = (rx / rl) * side * cF - nx * sF;
        const ly = (ry / rl) * side * cF;
        const lz = (rz / rl) * side * cF - nz * sF;
        // fan grid from an inner wing point to the half heart outline
        const fx0 = 0.42, fy0 = 0.25;
        for (let i2 = 0; i2 <= 1; i2++) {
          for (let j = 0; j <= HEART_N; j++) {
            const idx = i2 * (HEART_N + 1) + j;
            const hx = i2 === 0 ? fx0 : HEART_X[j];
            const hy = i2 === 0 ? fy0 : HEART_Y[j];
            vWx[idx] = bfPos.x + upx * hy * S + lx * hx * S;
            vWy[idx] = bfPos.y + upy * hy * S + ly * hx * S;
            vWz[idx] = bfPos.z + upz * hy * S + lz * hx * S;
            vU[idx] = i2;
            vV[idx] = j / HEART_N;
            vAux[idx] = 0;
          }
        }
        rasterGrid(1, HEART_N, ID.BUTTERFLY, MAT_BUTTERFLY);
      }

      // slim dark body from tail to head
      drawTube3D(
        (u, out) => {
          const hy = mix(-0.62, 0.82, u);
          out.x = bfPos.x + upx * hy * S + nx * 0.004;
          out.y = bfPos.y + upy * hy * S;
          out.z = bfPos.z + upz * hy * S + nz * 0.004;
        },
        1.0, 3, 0.0062, 0.0048, ID.BUTTERFLY,
        40, 16, 52, 120, 70, 150
      );

      const sp = projectPoint(bfPos.x, bfPos.y, bfPos.z);
      bfScreen[i * 3] = sp.x;
      bfScreen[i * 3 + 1] = sp.y;
      bfScreen[i * 3 + 2] = S * sp.persp * proj.scale;
    }
  }

  // nearest butterfly to a tapped cell from the last rendered frame
  function pickButterfly(cellX, cellY) {
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < BUTTERFLY_COUNT; i++) {
      const sx = bfScreen[i * 3];
      if (sx < 0) continue;
      const dx = (cellX - sx) * proj.cellAspect;
      const dy = cellY - bfScreen[i * 3 + 1];
      const d = Math.hypot(dx, dy);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  // --------------------------------------------------------------------------
  //  3. Stargazer lilies (ID.LILY_BASE + 0..6)
  // --------------------------------------------------------------------------

  function computeLilyCenter(idx) {
    const f = LILIES[idx];
    const sw = evalSway(f.y, f.phase, 1.0);
    return {
      x: f.x + sw.dx,
      y: f.y + sw.dy,
      z: f.z + sw.dz,
    };
  }

  function renderLily(lilyIdx, t) {
    const f = LILIES[lilyIdx];
    const id = ID.LILY_BASE + lilyIdx;

    const budStart = 1.65 + lilyIdx * 0.14;
    const emerge = easeOutCubic(clamp((t - budStart) / 0.95, 0, 1));
    if (emerge <= 0.02) return;

    const rawBloom = clamp((t - f.bloomStart) / f.bloomDur, 0, 1);
    const bloomEase = easeOutCubic(rawBloom);

    const sw = evalSway(f.y, f.phase, 1.0);
    const swayYaw = proj.swayFade * Math.sin(proj.time * 1.15 + f.phase) * 0.042;
    const swayPitch = proj.swayFade * Math.cos(proj.time * 0.95 + f.phase * 1.4) * 0.030;
    buildBasis(f.yaw + swayYaw, f.pitch + swayPitch, f.roll, basis);

    const cx = f.x + sw.dx;
    const cy = f.y + sw.dy;
    const cz = f.z + sw.dz;

    const L = f.radius * (0.48 + 0.52 * emerge) * (0.76 + 0.24 * bloomEase);

    // 6 arching filaments with orange-gold anthers, plus the central pistil
    const stamenStart = f.bloomStart + 0.92;
    const stamenProg = easeOutCubic(clamp((t - stamenStart) / 1.15, 0, 1));
    if (stamenProg > 0.03) {
      const antherPop = easeOutBack(clamp((stamenProg - 0.25) / 0.68, 0, 1));

      for (let s = 0; s < 6; s++) {
        const ang = s * (PI / 3) + PI / 6;
        const cA = Math.cos(ang), sA = Math.sin(ang);
        const sdx = basis.rx * cA + basis.ux * sA;
        const sdy = basis.ry * cA + basis.uy * sA;
        const sdz = basis.rz * cA + basis.uz * sA;

        const lenR = L * (0.33 + (s % 2) * 0.04);
        const lenF = L * (0.50 + (s % 2) * 0.05);

        if (antherPop > 0.05) {
          const rr = lenR * Math.pow(stamenProg, 1.30);
          const ff = lenF * (stamenProg - 0.14 * stamenProg * stamenProg) + 0.04 * L;
          const aRad = L * 0.082 * antherPop;
          stampEllipsoid(
            cx + sdx * rr + basis.fx * ff,
            cy + sdy * rr + basis.fy * ff,
            cz + sdz * rr + basis.fz * ff,
            aRad * 1.42, aRad * 0.70, ang + 0.4,
            id,
            255, 156, 22,
            255, 228, 85
          );
        }

        drawTube3D(
          (u, out) => {
            const uu = u * stamenProg;
            const rr = lenR * Math.pow(uu, 1.30);
            const ff = lenF * (uu - 0.14 * uu * uu) + 0.04 * L;
            out.x = cx + sdx * rr + basis.fx * ff;
            out.y = cy + sdy * rr + basis.fy * ff;
            out.z = cz + sdz * rr + basis.fz * ff;
          },
          1.0, 5, 0.009 * (L / 0.30), 0.0055 * (L / 0.30), id,
          178, 228, 92, 255, 234, 168
        );
      }

      // central pistil and stigma
      if (antherPop > 0.05) {
        const ff = L * 0.58 * stamenProg + 0.04 * L;
        const curve = L * 0.05 * stamenProg * stamenProg;
        stampEllipsoid(
          cx + basis.fx * ff + basis.ux * curve,
          cy + basis.fy * ff + basis.uy * curve,
          cz + basis.fz * ff + basis.uz * curve,
          L * 0.052 * antherPop, L * 0.052 * antherPop, 0,
          id,
          248, 108, 128,
          255, 234, 128
        );
      }
      drawTube3D(
        (u, out) => {
          const uu = u * stamenProg;
          const ff = L * 0.58 * uu + 0.04 * L;
          const curve = L * 0.05 * uu * uu;
          out.x = cx + basis.fx * ff + basis.ux * curve;
          out.y = cy + basis.fy * ff + basis.uy * curve;
          out.z = cz + basis.fz * ff + basis.uz * curve;
        },
        1.0, 5, 0.010 * (L / 0.30), 0.007 * (L / 0.30), id,
        142, 230, 88, 226, 255, 138
      );
    }

    // 6 recurved tepals: inner 3 petals first (closer Z), then outer 3 sepals
    const NU = 8, NV = 5, stride = NV + 1;
    mTint = f.tint;
    mDepthLit = f.depthLit;

    for (let pass = 0; pass < 6; pass++) {
      const k = pass < 3 ? pass + 3 : pass - 3;
      const isOuter = k < 3;
      const whorlIdx = isOuter ? k : k - 3;
      const phi = whorlIdx * (TWO_PI / 3) + (isOuter ? 0 : PI / 3);
      const cPhi = Math.cos(phi);
      const sPhi = Math.sin(phi);

      const pdx = basis.rx * cPhi + basis.ux * sPhi;
      const pdy = basis.ry * cPhi + basis.uy * sPhi;
      const pdz = basis.rz * cPhi + basis.uz * sPhi;

      const tdx = -basis.rx * sPhi + basis.ux * cPhi;
      const tdy = -basis.ry * sPhi + basis.uy * cPhi;
      const tdz = -basis.rz * sPhi + basis.uz * cPhi;

      const openFactor = isOuter
        ? easeOutCubic(clamp(rawBloom * 1.14, 0, 1))
        : easeOutCubic(clamp((rawBloom - 0.11) / 0.89, 0, 1));

      const splay = mix(0.92, 1.08, f.maxOpen) * (isOuter ? 1.03 : 0.99);
      const widthScale = isOuter ? 0.92 : 1.06;
      const zLayer = isOuter ? -0.013 * L : 0.012 * L;
      const petalSeed = f.seed + k * 7;

      for (let i = 0; i <= NU; i++) {
        const u = i / NU;

        const rBud = L * 0.20 * Math.pow(Math.sin(u * PI), 0.82);
        const hBud = L * (0.02 + 0.88 * u);

        // 6-pointed star shape with the tips curving backward
        const rOpen = L * splay * (0.03 + 1.02 * u - 0.04 * u * u * u);
        const hOpen = L * (0.21 * Math.sin(u * 2.10) - 0.20 * u * u * u + 0.03 * u);

        const midLift = openFactor * (1 - openFactor) * Math.sin(u * PI);
        const r = mix(rBud, rOpen, openFactor) + 0.055 * L * midLift;
        const h = mix(hBud, hOpen, openFactor) + 0.038 * L * openFactor * (1 - openFactor) * u + zLayer;

        // wide lance profile with pointed tips and deep V-notches
        const baseW = Math.pow(Math.sin(u * PI), 0.78) * (1 - 0.28 * u);
        const halfW = L * (0.222 * widthScale * baseW + 0.009 * (1 - u * 0.58)) * (0.46 + 0.54 * openFactor);

        const cupR = -0.28 * openFactor;
        const cupF = 0.96;
        const ruffleWave = Math.sin(u * 15.0 + petalSeed);

        for (let j = 0; j <= NV; j++) {
          const v = (j / NV) * 2 - 1;
          const av = v < 0 ? -v : v;
          const idx = i * stride + j;

          const midribFold = (-0.046 * (1 - 0.55 * u) * (1 - av) + 0.026 * v * v * Math.sin(u * PI)) * L * (0.35 + 0.65 * openFactor);
          const ruffle = openFactor * 0.018 * L * (v * v) * ruffleWave * Math.sin(u * PI);
          const nDisp = midribFold + ruffle;

          const rr = r + nDisp * cupR;
          const hh = h + nDisp * cupF;
          const tt = v * halfW;

          vWx[idx] = cx + pdx * rr + basis.fx * hh + tdx * tt;
          vWy[idx] = cy + pdy * rr + basis.fy * hh + tdy * tt;
          vWz[idx] = cz + pdz * rr + basis.fz * hh + tdz * tt;
          vU[idx] = u;
          vV[idx] = v;
          vAux[idx] = ruffleWave;
        }
      }

      mSeed = petalSeed;
      mOpen = openFactor;
      mOuterDim = isOuter ? 0.78 : 1.0;
      mBudGreen = 1 - smoothstep(0.05, 0.42, openFactor);
      rasterGrid(NU, NV, id, MAT_PETAL);
    }
  }

  // --------------------------------------------------------------------------
  //  3b. Poinsettias (same slots and IDs as the lilies)
  // --------------------------------------------------------------------------

  // three star layers of pointed bracts, the inner ones smaller and offset
  const BRACT_RINGS = [
    { n: 5, len: 0.42, wid: 0.19, phi0: 0.30, lift: 0.10, delay: 0.26, dim: 1.00 },
    { n: 6, len: 0.72, wid: 0.21, phi0: PI / 6, lift: 0.05, delay: 0.12, dim: 0.94 },
    { n: 6, len: 1.00, wid: 0.22, phi0: 0.00, lift: 0.00, delay: 0.00, dim: 0.84 },
  ];

  function renderPoinsettia(idx, t) {
    const f = LILIES[idx];
    const id = ID.LILY_BASE + idx;

    const budStart = 1.65 + idx * 0.14;
    const emerge = easeOutCubic(clamp((t - budStart) / 0.95, 0, 1));
    if (emerge <= 0.02) return;

    const rawBloom = clamp((t - f.bloomStart) / f.bloomDur, 0, 1);
    const bloomEase = easeOutCubic(rawBloom);

    const sw = evalSway(f.y, f.phase, 1.0);
    const swayYaw = proj.swayFade * Math.sin(proj.time * 1.15 + f.phase) * 0.042;
    const swayPitch = proj.swayFade * Math.cos(proj.time * 0.95 + f.phase * 1.4) * 0.030;
    buildBasis(f.yaw + swayYaw, f.pitch + swayPitch, f.roll, basis);

    const cx = f.x + sw.dx;
    const cy = f.y + sw.dy;
    const cz = f.z + sw.dz;
    const L = f.radius * 1.04 * (0.48 + 0.52 * emerge) * (0.76 + 0.24 * bloomEase);

    // cyathia: a tight cluster of yellow-green beads with red lips at the center
    const coreProg = easeOutBack(clamp((rawBloom - 0.30) / 0.60, 0, 1));
    if (coreProg > 0.04) {
      for (let k = 0; k < 7; k++) {
        const ang = k * (TWO_PI / 6) + f.seed;
        const rr = k === 6 ? 0 : L * 0.085;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const ff = L * (k === 6 ? 0.13 : 0.10);
        const px = cx + (basis.rx * ca + basis.ux * sa) * rr + basis.fx * ff;
        const py = cy + (basis.ry * ca + basis.uy * sa) * rr + basis.fy * ff;
        const pz = cz + (basis.rz * ca + basis.uz * sa) * rr + basis.fz * ff;
        const rad = L * 0.042 * coreProg;
        stampEllipsoid(
          px + basis.fx * rad * 0.7, py + basis.fy * rad * 0.7, pz + basis.fz * rad * 0.7,
          rad * 0.45, rad * 0.45, 0, id,
          210, 30, 28, 255, 120, 70
        );
        stampEllipsoid(px, py, pz, rad, rad, 0, id, 120, 160, 34, 236, 226, 92);
      }
    }

    const NU = 7, NV = 4, stride = NV + 1;
    mTint = f.tint;
    mDepthLit = f.depthLit;

    for (let ring = 0; ring < BRACT_RINGS.length; ring++) {
      const R = BRACT_RINGS[ring];
      const open = easeOutCubic(clamp((rawBloom - R.delay) / (1 - R.delay), 0, 1));
      const len = L * R.len;
      mOuterDim = R.dim;

      for (let k = 0; k < R.n; k++) {
        const phi = R.phi0 + k * (TWO_PI / R.n) + f.seed * 0.1;
        const cPhi = Math.cos(phi), sPhi = Math.sin(phi);
        const pdx = basis.rx * cPhi + basis.ux * sPhi;
        const pdy = basis.ry * cPhi + basis.uy * sPhi;
        const pdz = basis.rz * cPhi + basis.uz * sPhi;
        const tdx = -basis.rx * sPhi + basis.ux * cPhi;
        const tdy = -basis.ry * sPhi + basis.uy * cPhi;
        const tdz = -basis.rz * sPhi + basis.uz * cPhi;
        const seed = f.seed + ring * 11 + k * 5;
        const tipTwist = Math.sin(seed * 1.7) * 0.06;

        for (let i = 0; i <= NU; i++) {
          const u = i / NU;
          // closed: bracts fold forward into a green spear; open: a flat star whose tips dip
          const rBud = len * 0.16 * Math.pow(Math.sin(u * PI), 0.8);
          const hBud = len * (0.02 + 0.82 * u);
          const rOpen = len * (0.05 + 0.97 * u);
          const hOpen = L * R.lift * (1 - 0.4 * u) + len * (0.14 * Math.sin(u * 2.0) - 0.20 * u * u * u);
          const r = mix(rBud, rOpen, open);
          const h = mix(hBud, hOpen, open);

          // ovate bract with a long pointed tip
          const prof = Math.pow(Math.sin(Math.min(u, 0.999) * PI), 0.85) * (1 - 0.32 * u) + 0.02 * (1 - u);
          const halfW = L * R.wid * (R.len * 0.55 + 0.45) * prof * (0.40 + 0.60 * open);

          for (let j = 0; j <= NV; j++) {
            const v = (j / NV) * 2 - 1;
            const av = v < 0 ? -v : v;
            const idx2 = i * stride + j;
            // shallow V along the midrib and a slight twist toward the tip
            const fold = -0.05 * len * (1 - av) * (1 - 0.5 * u) * (0.4 + 0.6 * open);
            const twist = v * halfW * tipTwist * u * 4;
            const tt = v * halfW;
            vWx[idx2] = cx + pdx * r + basis.fx * (h + fold + twist) + tdx * tt;
            vWy[idx2] = cy + pdy * r + basis.fy * (h + fold + twist) + tdy * tt;
            vWz[idx2] = cz + pdz * r + basis.fz * (h + fold + twist) + tdz * tt;
            vU[idx2] = u;
            vV[idx2] = v;
            vAux[idx2] = 0;
          }
        }

        mSeed = seed;
        mOpen = open;
        mBudGreen = 1 - smoothstep(0.10, 0.55, open);
        rasterGrid(NU, NV, id, MAT_BRACT);
      }
    }
  }

  // --------------------------------------------------------------------------
  //  3c. Peonies (same slots and IDs as the lilies)
  // --------------------------------------------------------------------------

  // four rings of round petals from the wide outer guard petals to a tight ruffled center
  const PEONY_RINGS = [
    { n: 5, len: 0.40, wid: 0.62, up: 0.78, cup: 0.42, curl: 0.34, delay: 0.32, deep: 0.85 },
    { n: 6, len: 0.60, wid: 0.60, up: 0.56, cup: 0.48, curl: 0.20, delay: 0.20, deep: 0.55 },
    { n: 6, len: 0.80, wid: 0.62, up: 0.34, cup: 0.42, curl: 0.10, delay: 0.09, deep: 0.25 },
    { n: 5, len: 0.98, wid: 0.66, up: 0.14, cup: 0.32, curl: 0.04, delay: 0.00, deep: 0.00 },
  ];

  const pk = { r: 0, h: 0 };
  function peonyProfile(u, R, open, L, out) {
    // closed: every petal wraps a ball; open: a bowl, the inner rings more upright
    const ballR = L * 0.30 * (1 - 0.06 * (3 - PEONY_RINGS.indexOf(R)));
    const a = u * PI * 0.86;
    const rBud = ballR * Math.sin(a);
    const hBud = ballR * (1 - Math.cos(a));
    const len = L * R.len;
    const rOpen = len * (0.06 + 0.94 * u) * (1 - R.up * 0.55) - R.curl * len * u * u * u;
    const hOpen = len * (R.up * 0.9 * u + R.cup * u * u);
    out.r = mix(rBud, rOpen, open);
    out.h = mix(hBud, hOpen, open);
  }

  function renderPeony(idx, t) {
    const f = LILIES[idx];
    const id = ID.LILY_BASE + idx;

    const budStart = 1.65 + idx * 0.14;
    const emerge = easeOutCubic(clamp((t - budStart) / 0.95, 0, 1));
    if (emerge <= 0.02) return;

    const rawBloom = clamp((t - f.bloomStart) / f.bloomDur, 0, 1);
    const bloomEase = easeOutCubic(rawBloom);

    const sw = evalSway(f.y, f.phase, 1.0);
    const swayYaw = proj.swayFade * Math.sin(proj.time * 1.15 + f.phase) * 0.042;
    const swayPitch = proj.swayFade * Math.cos(proj.time * 0.95 + f.phase * 1.4) * 0.030;
    buildBasis(f.yaw + swayYaw, f.pitch + swayPitch, f.roll, basis);

    const cx = f.x + sw.dx;
    const cy = f.y + sw.dy;
    const cz = f.z + sw.dz;
    const L = f.radius * 0.98 * (0.48 + 0.52 * emerge) * (0.80 + 0.20 * bloomEase);

    const NU = 5, NV = 5, stride = NV + 1;
    mTint = f.tint;
    mDepthLit = f.depthLit;

    for (let ring = 0; ring < PEONY_RINGS.length; ring++) {
      const R = PEONY_RINGS[ring];
      const open = easeOutCubic(clamp((rawBloom - R.delay) / (1 - R.delay), 0, 1));
      const len = L * R.len;
      mRing = R.deep;
      mOuterDim = 0.80 + 0.20 * (1 - R.deep);

      for (let k = 0; k < R.n; k++) {
        const phi = (k + (ring & 1) * 0.5) * (TWO_PI / R.n) + f.seed * 0.13 + ring * 0.4;
        const cPhi = Math.cos(phi), sPhi = Math.sin(phi);
        const pdx = basis.rx * cPhi + basis.ux * sPhi;
        const pdy = basis.ry * cPhi + basis.uy * sPhi;
        const pdz = basis.rz * cPhi + basis.uz * sPhi;
        const tdx = -basis.rx * sPhi + basis.ux * cPhi;
        const tdy = -basis.ry * sPhi + basis.uy * cPhi;
        const tdz = -basis.rz * sPhi + basis.uz * cPhi;
        const seed = f.seed + ring * 13 + k * 7;

        for (let i = 0; i <= NU; i++) {
          const u = i / NU;
          peonyProfile(u, R, open, L, pk);
          const r = pk.r, h = pk.h;
          peonyProfile(Math.min(1, u + 0.04), R, open, L, pk);
          let dr = pk.r - r, dh = pk.h - h;
          if (u >= 1) {
            peonyProfile(u - 0.04, R, open, L, pk);
            dr = r - pk.r; dh = h - pk.h;
          }
          // inward normal of the petal in its own (radial, forward) plane
          const dl = Math.hypot(dr, dh) || 1;
          const nr = -dh / dl, nh = dr / dl;

          // round petal: narrow claw at the base, wide rounded top
          const e = (u - 0.55) / 0.57;
          const prof = Math.sqrt(Math.max(0, 1 - e * e));
          const halfW = len * R.wid * prof * (0.55 + 0.45 * open);

          for (let j = 0; j <= NV; j++) {
            const v = (j / NV) * 2 - 1;
            const idx2 = i * stride + j;
            // edges cup inward and the rim ruffles
            const cupD = len * 0.16 * v * v * Math.sin(u * PI * 0.9) * (0.5 + 0.5 * open);
            const ruffle = len * 0.045 * Math.sin(v * 6.5 + seed) * u * u * open;
            const d = cupD + ruffle;
            const rr = r + nr * d;
            const hh = h + nh * d;
            const tt = v * halfW;
            vWx[idx2] = cx + pdx * rr + basis.fx * hh + tdx * tt;
            vWy[idx2] = cy + pdy * rr + basis.fy * hh + tdy * tt;
            vWz[idx2] = cz + pdz * rr + basis.fz * hh + tdz * tt;
            vU[idx2] = u;
            vV[idx2] = v;
            vAux[idx2] = 0;
          }
        }

        mSeed = seed;
        mOpen = open;
        mBudGreen = 1 - smoothstep(0.02, 0.30, open);
        rasterGrid(NU, NV, id, MAT_PEONY);
      }
    }
  }

  // --------------------------------------------------------------------------
  //  3d. Monthsary flowers: cosmos, chrysanthemums, paperwhites, carnations
  //      (same slots and IDs as the lilies)
  // --------------------------------------------------------------------------

  // where a head sits this frame and how far it has grown; false while hidden
  const hd = { cx: 0, cy: 0, cz: 0, L: 0, raw: 0, id: 0, seed: 0 };
  function setupHead(idx, t, sizeMul, grow = 0.24) {
    const f = LILIES[idx];
    const budStart = 1.65 + idx * 0.14;
    const emerge = easeOutCubic(clamp((t - budStart) / 0.95, 0, 1));
    if (emerge <= 0.02) return false;
    const raw = clamp((t - f.bloomStart) / f.bloomDur, 0, 1);
    const sw = evalSway(f.y, f.phase, 1.0);
    const swayYaw = proj.swayFade * Math.sin(proj.time * 1.15 + f.phase) * 0.042;
    const swayPitch = proj.swayFade * Math.cos(proj.time * 0.95 + f.phase * 1.4) * 0.030;
    buildBasis(f.yaw + swayYaw, f.pitch + swayPitch, f.roll, basis);
    hd.cx = f.x + sw.dx;
    hd.cy = f.y + sw.dy;
    hd.cz = f.z + sw.dz;
    hd.L = f.radius * sizeMul * (0.48 + 0.52 * emerge) * (1 - grow + grow * easeOutCubic(raw));
    hd.raw = raw;
    hd.id = ID.LILY_BASE + idx;
    hd.seed = f.seed;
    mTint = f.tint;
    mDepthLit = f.depthLit;
    return true;
  }

  // ---- cosmos: eight broad petals with three-toothed tips around a gold disc
  function renderCosmos(idx, t) {
    if (!setupHead(idx, t, 1.0)) return;
    const { cx, cy, cz, L, raw, id } = hd;
    const open = easeOutCubic(raw);

    const disc = easeOutBack(clamp((raw - 0.30) / 0.60, 0, 1));
    if (disc > 0.04) {
      const counts = [1, 6, 12];
      const radii = [0, 0.065, 0.125];
      for (let ring = 0; ring < 3; ring++) {
        for (let k = 0; k < counts[ring]; k++) {
          const ang = k * (TWO_PI / counts[ring]) + ring * 0.4;
          const rr = L * radii[ring];
          const ff = L * (0.075 - 0.028 * ring);
          const ca = Math.cos(ang), sa = Math.sin(ang);
          const rad = L * 0.038 * disc;
          stampEllipsoid(
            cx + (basis.rx * ca + basis.ux * sa) * rr + basis.fx * ff,
            cy + (basis.ry * ca + basis.uy * sa) * rr + basis.fy * ff,
            cz + (basis.rz * ca + basis.uz * sa) * rr + basis.fz * ff,
            rad, rad, 0, id,
            ring === 0 ? 170 : 214, ring === 0 ? 96 : 140, 14,
            255, 228, 84
          );
        }
      }
    }

    const NU = 6, NV = 4, stride = NV + 1;
    const len = L;
    tint = PETAL_TINTS.cosmos;
    mRing = 0;
    mOuterDim = 1;
    for (let k = 0; k < 8; k++) {
      const phi = k * (TWO_PI / 8) + hd.seed * 0.1;
      const cPhi = Math.cos(phi), sPhi = Math.sin(phi);
      const pdx = basis.rx * cPhi + basis.ux * sPhi;
      const pdy = basis.ry * cPhi + basis.uy * sPhi;
      const pdz = basis.rz * cPhi + basis.uz * sPhi;
      const tdx = -basis.rx * sPhi + basis.ux * cPhi;
      const tdy = -basis.ry * sPhi + basis.uy * cPhi;
      const tdz = -basis.rz * sPhi + basis.uz * cPhi;
      const zl = (k & 1) ? 0.012 * L : 0;
      for (let i = 0; i <= NU; i++) {
        const u = i / NU;
        const rBud = len * 0.15 * Math.pow(Math.sin(u * PI), 0.8);
        const hBud = len * (0.03 + 0.78 * u);
        const rOpen = len * (0.07 + 0.93 * u);
        const hOpen = len * (0.12 * Math.sin(u * 2.2) - 0.07 * u * u);
        const r0 = mix(rBud, rOpen, open);
        const h = mix(hBud, hOpen, open) + zl;
        // narrow at the base, wide and square at the tip
        const prof = 0.16 + 0.84 * Math.sin(Math.min(u * 1.4, 1) * PI * 0.5);
        const halfW = len * 0.27 * prof * (0.4 + 0.6 * open);
        for (let j = 0; j <= NV; j++) {
          const v = (j / NV) * 2 - 1;
          const av = v < 0 ? -v : v;
          const idx2 = i * stride + j;
          // three little teeth across the tip
          const notch = 0.08 * Math.pow(u, 6) * (0.5 - 0.5 * Math.cos(v * 3 * PI));
          const r = r0 * (1 - notch);
          const fold = -0.035 * len * (1 - av) * (0.4 + 0.6 * open);
          const tt = v * halfW;
          vWx[idx2] = cx + pdx * r + basis.fx * (h + fold) + tdx * tt;
          vWy[idx2] = cy + pdy * r + basis.fy * (h + fold) + tdy * tt;
          vWz[idx2] = cz + pdz * r + basis.fz * (h + fold) + tdz * tt;
          vU[idx2] = u;
          vV[idx2] = v;
          vAux[idx2] = 0;
        }
      }
      mSeed = hd.seed + k * 5;
      mOpen = open;
      mBudGreen = 1 - smoothstep(0.08, 0.45, open);
      rasterGrid(NU, NV, id, MAT_TINT);
    }
  }

  // ---- ring heads: chrysanthemums and carnations, built ring by ring like the peony
  //  n petals, len, wid, up (how upright), cup, curl (tips turning in), delay, deep
  const MUM_RINGS = [
    { n: 9, len: 0.46, wid: 0.15, up: 0.92, cup: 0.10, curl: 0.46, delay: 0.30, deep: 1.0 },
    { n: 12, len: 0.58, wid: 0.13, up: 0.80, cup: 0.12, curl: 0.36, delay: 0.24, deep: 0.8 },
    { n: 14, len: 0.70, wid: 0.12, up: 0.64, cup: 0.12, curl: 0.24, delay: 0.18, deep: 0.6 },
    { n: 16, len: 0.80, wid: 0.11, up: 0.46, cup: 0.08, curl: 0.12, delay: 0.12, deep: 0.4 },
    { n: 18, len: 0.90, wid: 0.10, up: 0.26, cup: 0.02, curl: 0.0, delay: 0.06, deep: 0.2 },
    { n: 20, len: 1.00, wid: 0.09, up: 0.08, cup: -0.08, curl: 0.0, delay: 0.0, deep: 0.0 },
  ];
  const CARNATION_RINGS = [
    { n: 5, len: 0.42, wid: 0.55, up: 0.86, cup: 0.30, curl: 0.22, delay: 0.30, deep: 1.0 },
    { n: 6, len: 0.58, wid: 0.52, up: 0.70, cup: 0.30, curl: 0.14, delay: 0.22, deep: 0.75 },
    { n: 7, len: 0.72, wid: 0.50, up: 0.54, cup: 0.26, curl: 0.08, delay: 0.14, deep: 0.5 },
    { n: 7, len: 0.86, wid: 0.50, up: 0.38, cup: 0.20, curl: 0.04, delay: 0.07, deep: 0.25 },
    { n: 6, len: 0.96, wid: 0.54, up: 0.20, cup: 0.10, curl: 0.0, delay: 0.0, deep: 0.0 },
  ];
  const MUM_SPEC = { size: 1.0, rings: MUM_RINGS, NU: 4, NV: 2, kind: 'narrow', tint: 'chrysanthemum' };
  const CARNATION_SPEC = { size: 0.92, rings: CARNATION_RINGS, NU: 5, NV: 6, kind: 'frill', tint: 'carnation', calyx: true };

  const rp = { r: 0, h: 0 };
  function ringProfile(u, R, ringIdx, ringCount, open, L, out) {
    const ballR = L * 0.27 * (1 - 0.05 * (ringCount - 1 - ringIdx));
    const a = u * PI * 0.86;
    const len = L * R.len;
    const rOpen = len * (0.05 + 0.95 * u) * (1 - R.up * 0.6) - R.curl * len * u * u * u;
    const hOpen = len * (R.up * 0.92 * u + R.cup * u * u);
    out.r = mix(ballR * Math.sin(a), rOpen, open);
    out.h = mix(ballR * (1 - Math.cos(a)), hOpen, open);
  }

  function renderRingHead(idx, t, spec) {
    if (!setupHead(idx, t, spec.size, 0.20)) return;
    const { cx, cy, cz, L, raw, id } = hd;
    const rings = spec.rings;
    const NU = spec.NU, NV = spec.NV, stride = NV + 1;
    const frill = spec.kind === 'frill';
    tint = PETAL_TINTS[spec.tint];

    // green calyx cup behind the carnation head
    if (spec.calyx) {
      const bfx = basis.fx, bfy = basis.fy, bfz = basis.fz;
      drawTube3D(
        (u, out) => {
          const back = L * (0.05 - 0.40 * u);
          out.x = cx + bfx * back;
          out.y = cy + bfy * back;
          out.z = cz + bfz * back;
        },
        1.0, 4, L * 0.16, L * 0.07, id,
        34, 110, 58, 120, 210, 130
      );
    }

    for (let ring = 0; ring < rings.length; ring++) {
      const R = rings[ring];
      const open = easeOutCubic(clamp((raw - R.delay) / (1 - R.delay), 0, 1));
      const len = L * R.len;
      mRing = R.deep;
      mOuterDim = 0.80 + 0.20 * (1 - R.deep);

      for (let k = 0; k < R.n; k++) {
        const phi = (k + (ring & 1) * 0.5) * (TWO_PI / R.n) + hd.seed * 0.13 + ring * 0.37;
        const cPhi = Math.cos(phi), sPhi = Math.sin(phi);
        const pdx = basis.rx * cPhi + basis.ux * sPhi;
        const pdy = basis.ry * cPhi + basis.uy * sPhi;
        const pdz = basis.rz * cPhi + basis.uz * sPhi;
        const tdx = -basis.rx * sPhi + basis.ux * cPhi;
        const tdy = -basis.ry * sPhi + basis.uy * cPhi;
        const tdz = -basis.rz * sPhi + basis.uz * cPhi;
        const seed = hd.seed + ring * 13 + k * 7;

        for (let i = 0; i <= NU; i++) {
          const u = i / NU;
          ringProfile(u, R, ring, rings.length, open, L, rp);
          const r = rp.r, h = rp.h;
          const u2 = u < 1 ? Math.min(1, u + 0.04) : u - 0.04;
          ringProfile(u2, R, ring, rings.length, open, L, rp);
          const sgn = u < 1 ? 1 : -1;
          const dr = (rp.r - r) * sgn, dh = (rp.h - h) * sgn;
          const dl = Math.hypot(dr, dh) || 1;
          const nr = -dh / dl, nh = dr / dl;

          let prof;
          if (frill) {
            // fan shaped: narrow claw widening to a broad frilled top
            prof = 0.16 + 0.84 * Math.sin(Math.min(u * 1.3, 1) * PI * 0.5);
          } else {
            // narrow strap with a rounded spoon tip
            prof = Math.pow(Math.sin(Math.min(u, 0.97) * PI), 0.45) * (1 - 0.1 * u) + 0.12 * (1 - u);
          }
          const halfW = len * R.wid * prof * (0.55 + 0.45 * open);

          for (let j = 0; j <= NV; j++) {
            const v = (j / NV) * 2 - 1;
            const idx2 = i * stride + j;
            let d = len * (frill ? 0.10 : 0.16) * v * v * Math.sin(u * PI * 0.9) * (0.5 + 0.5 * open);
            let rr = r, hh = h;
            if (frill) {
              // fine teeth and ruffles all along the top edge
              const teeth = 0.5 + 0.5 * Math.sin(v * 9.5 + seed);
              const tip = u * u * u * u;
              d += len * 0.07 * Math.sin(v * 11 + seed * 1.3) * u * u * open;
              rr -= len * 0.10 * tip * teeth * open * (1 - R.up * 0.5);
              hh -= len * 0.10 * tip * teeth * open * R.up;
            }
            rr += nr * d;
            hh += nh * d;
            const tt = v * halfW;
            vWx[idx2] = cx + pdx * rr + basis.fx * hh + tdx * tt;
            vWy[idx2] = cy + pdy * rr + basis.fy * hh + tdy * tt;
            vWz[idx2] = cz + pdz * rr + basis.fz * hh + tdz * tt;
            vU[idx2] = u;
            vV[idx2] = v;
            vAux[idx2] = 0;
          }
        }

        mSeed = seed;
        mOpen = open;
        mBudGreen = 1 - smoothstep(0.02, 0.30, open);
        rasterGrid(NU, NV, id, MAT_TINT);
      }
    }
  }

  function renderChrysanthemum(idx, t) {
    renderRingHead(idx, t, MUM_SPEC);
  }

  function renderCarnation(idx, t) {
    renderRingHead(idx, t, CARNATION_SPEC);
  }

  // ---- paperwhites: a cluster of small white six-pointed florets with gold cups
  const NARC_FLORETS = 6;
  const nb = { fx: 0, fy: 0, fz: 0, rx: 0, ry: 0, rz: 0, ux: 0, uy: 0, uz: 0 };
  const narcBase = { x: 0, y: 0, z: 0 };
  const narcTip = { x: 0, y: 0, z: 0 };

  function renderNarcissus(idx, t) {
    if (!setupHead(idx, t, 1.0, 0.16)) return;
    const { cx, cy, cz, L, raw, id } = hd;
    const S = L * 0.40;
    const NU = 4, NV = 3, stride = NV + 1;

    for (let fl = 0; fl < NARC_FLORETS; fl++) {
      // five florets around the edge facing outward, one in the middle facing forward
      const center = fl === NARC_FLORETS - 1;
      const ang = fl * (TWO_PI / (NARC_FLORETS - 1)) + hd.seed * 0.2;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const radX = basis.rx * ca + basis.ux * sa;
      const radY = basis.ry * ca + basis.uy * sa;
      const radZ = basis.rz * ca + basis.uz * sa;
      const spread = center ? 0 : L * 0.36;
      const lift = center ? L * 0.16 : L * 0.06;
      const ox = cx + radX * spread + basis.fx * lift;
      const oy = cy + radY * spread + basis.fy * lift;
      const oz = cz + radZ * spread + basis.fz * lift;

      // floret basis: forward tipped outward, right along the ring tangent
      let fx = basis.fx, fy = basis.fy, fz = basis.fz;
      if (!center) {
        fx += radX * 0.9; fy += radY * 0.9; fz += radZ * 0.9;
      }
      const fl2 = Math.hypot(fx, fy, fz) || 1;
      nb.fx = fx / fl2; nb.fy = fy / fl2; nb.fz = fz / fl2;
      let rx = center ? basis.rx : -basis.rx * sa + basis.ux * ca;
      let ry = center ? basis.ry : -basis.ry * sa + basis.uy * ca;
      let rz = center ? basis.rz : -basis.rz * sa + basis.uz * ca;
      const dotRF = rx * nb.fx + ry * nb.fy + rz * nb.fz;
      rx -= nb.fx * dotRF; ry -= nb.fy * dotRF; rz -= nb.fz * dotRF;
      const rl = Math.hypot(rx, ry, rz) || 1;
      nb.rx = rx / rl; nb.ry = ry / rl; nb.rz = rz / rl;
      nb.ux = nb.fy * nb.rz - nb.fz * nb.ry;
      nb.uy = nb.fz * nb.rx - nb.fx * nb.rz;
      nb.uz = nb.fx * nb.ry - nb.fy * nb.rx;

      // short green pedicel from the head center out to the floret
      narcBase.x = cx - basis.fx * L * 0.12; narcBase.y = cy - basis.fy * L * 0.12; narcBase.z = cz - basis.fz * L * 0.12;
      narcTip.x = ox; narcTip.y = oy; narcTip.z = oz;
      drawTube3D(
        (u, out) => {
          out.x = narcBase.x + (narcTip.x - narcBase.x) * u;
          out.y = narcBase.y + (narcTip.y - narcBase.y) * u;
          out.z = narcBase.z + (narcTip.z - narcBase.z) * u;
        },
        1.0, 3, L * 0.022, L * 0.016, ID.STEM,
        26, 100, 52, 96, 210, 120
      );

      const open = easeOutCubic(clamp((raw - fl * 0.05) / 0.75, 0, 1));
      const s = S * (center ? 0.92 : 1);

      // gold cup in the middle of the floret
      const cupOpen = easeOutCubic(clamp((open - 0.25) / 0.6, 0, 1));
      if (cupOpen > 0.03) {
        const cNU = 2, cNV = 8, cStride = cNV + 1;
        const cupR = s * 0.17 * cupOpen;
        for (let i = 0; i <= cNU; i++) {
          const u = i / cNU;
          const rad = cupR * (0.80 + 0.35 * u * u);
          const fwd = s * (0.03 + 0.14 * u * cupOpen);
          for (let j = 0; j <= cNV; j++) {
            const th = (j / cNV) * TWO_PI;
            const ct = Math.cos(th), st = Math.sin(th);
            const idx2 = i * cStride + j;
            vWx[idx2] = ox + (nb.rx * ct + nb.ux * st) * rad + nb.fx * fwd;
            vWy[idx2] = oy + (nb.ry * ct + nb.uy * st) * rad + nb.fy * fwd;
            vWz[idx2] = oz + (nb.rz * ct + nb.uz * st) * rad + nb.fz * fwd;
            vU[idx2] = 0.25 + 0.75 * u;
            vV[idx2] = 0;
            vAux[idx2] = 0;
          }
        }
        tint = PETAL_TINTS.narcissusCup;
        mRing = 0;
        mOuterDim = 1;
        mSeed = hd.seed + fl;
        mBudGreen = 0;
        rasterGrid(cNU, cNV, id, MAT_TINT);
      }

      tint = PETAL_TINTS.narcissus;
      for (let k = 0; k < 6; k++) {
        const inner = k >= 3;
        const phi = (k % 3) * (TWO_PI / 3) + (inner ? PI / 3 : 0) + fl * 0.5;
        const cPhi = Math.cos(phi), sPhi = Math.sin(phi);
        const pdx = nb.rx * cPhi + nb.ux * sPhi;
        const pdy = nb.ry * cPhi + nb.uy * sPhi;
        const pdz = nb.rz * cPhi + nb.uz * sPhi;
        const tdx = -nb.rx * sPhi + nb.ux * cPhi;
        const tdy = -nb.ry * sPhi + nb.uy * cPhi;
        const tdz = -nb.rz * sPhi + nb.uz * cPhi;
        const zl = inner ? 0.02 * s : 0;
        for (let i = 0; i <= NU; i++) {
          const u = i / NU;
          const rBud = s * 0.12 * Math.sin(u * PI);
          const hBud = s * (0.05 + 0.72 * u);
          const rOpen = s * (0.06 + 0.94 * u);
          const hOpen = s * (0.09 * Math.sin(u * 2.0) - 0.08 * u * u);
          const r = mix(rBud, rOpen, open);
          const h = mix(hBud, hOpen, open) + zl;
          const prof = Math.pow(Math.sin(Math.min(u, 0.999) * PI), 0.75) * (1 - 0.25 * u) + 0.04 * (1 - u);
          const halfW = s * 0.30 * prof * (0.45 + 0.55 * open);
          for (let j = 0; j <= NV; j++) {
            const v = (j / NV) * 2 - 1;
            const idx2 = i * stride + j;
            const fold = -0.03 * s * (1 - Math.abs(v));
            const tt = v * halfW;
            vWx[idx2] = ox + pdx * r + nb.fx * (h + fold) + tdx * tt;
            vWy[idx2] = oy + pdy * r + nb.fy * (h + fold) + tdy * tt;
            vWz[idx2] = oz + pdz * r + nb.fz * (h + fold) + tdz * tt;
            vU[idx2] = u;
            vV[idx2] = v;
            vAux[idx2] = 0;
          }
        }
        mRing = 0;
        mOuterDim = inner ? 1 : 0.92;
        mSeed = hd.seed + fl * 7 + k;
        mOpen = open;
        mBudGreen = 1 - smoothstep(0.05, 0.40, open);
        rasterGrid(NU, NV, id, MAT_TINT);
      }
    }
  }

  // --------------------------------------------------------------------------
  //  3e. Birth-month flowers: violet, daisy, lily of the valley, rose,
  //      larkspur, poppy (same slots and IDs as the lilies)
  // --------------------------------------------------------------------------

  const subBasis = { fx: 0, fy: 0, fz: 0, rx: 0, ry: 0, rz: 0, ux: 0, uy: 0, uz: 0 };
  const tubeP0 = { x: 0, y: 0, z: 0 };
  const tubeP1 = { x: 0, y: 0, z: 0 };
  const racP0 = { x: 0, y: 0, z: 0 };
  const racP1 = { x: 0, y: 0, z: 0 };
  const racP2 = { x: 0, y: 0, z: 0 };
  const racPt = { x: 0, y: 0, z: 0 };
  const spirePt = { x: 0, y: 0, z: 0 };
  const rosePk = { r: 0, h: 0 };

  function evalSegTube(u, out) {
    out.x = tubeP0.x + (tubeP1.x - tubeP0.x) * u;
    out.y = tubeP0.y + (tubeP1.y - tubeP0.y) * u;
    out.z = tubeP0.z + (tubeP1.z - tubeP0.z) * u;
  }

  function evalRacemeTube(u, out) {
    const iu = 1 - u;
    out.x = iu * iu * racP0.x + 2 * iu * u * racP1.x + u * u * racP2.x;
    out.y = iu * iu * racP0.y + 2 * iu * u * racP1.y + u * u * racP2.y;
    out.z = iu * iu * racP0.z + 2 * iu * u * racP1.z + u * u * racP2.z;
  }

  function buildTiltedBasis(src, tx, ty, out) {
    let fx = src.fx + src.rx * tx + src.ux * ty;
    let fy = src.fy + src.ry * tx + src.uy * ty;
    let fz = src.fz + src.rz * tx + src.uz * ty;
    const fLen = Math.hypot(fx, fy, fz) || 1;
    fx /= fLen; fy /= fLen; fz /= fLen;
    out.fx = fx; out.fy = fy; out.fz = fz;

    let rx = src.rx;
    let ry = src.ry;
    let rz = src.rz;
    const dotRF = rx * fx + ry * fy + rz * fz;
    rx -= fx * dotRF; ry -= fy * dotRF; rz -= fz * dotRF;
    const rLen = Math.hypot(rx, ry, rz) || 1;
    rx /= rLen; ry /= rLen; rz /= rLen;
    out.rx = rx; out.ry = ry; out.rz = rz;

    out.ux = fy * rz - fz * ry;
    out.uy = fz * rx - fx * rz;
    out.uz = fx * ry - fy * rx;
  }

  function buildAxisBasis(fx, fy, fz, refX, refY, refZ, out) {
    const fLen = Math.hypot(fx, fy, fz) || 1;
    fx /= fLen; fy /= fLen; fz /= fLen;
    out.fx = fx; out.fy = fy; out.fz = fz;

    let rx = refY * fz - refZ * fy;
    let ry = refZ * fx - refX * fz;
    let rz = refX * fy - refY * fx;
    let rLen = Math.hypot(rx, ry, rz);
    if (rLen < 1e-4) {
      rx = fz; ry = 0; rz = -fx;
      rLen = Math.hypot(rx, ry, rz) || 1;
    }
    rx /= rLen; ry /= rLen; rz /= rLen;
    out.rx = rx; out.ry = ry; out.rz = rz;

    out.ux = fy * rz - fz * ry;
    out.uy = fz * rx - fx * rz;
    out.uz = fx * ry - fy * rx;
  }

  // ---- violet: asymmetric 5-petal face + 2 smaller angled companions
  const VIOLET_BLOOMS = [
    { ox: 0.00, oy: -0.04, oz: 0.10, tiltX: 0.00, tiltY: -0.08, scale: 0.62, delay: 0.00 },
    { ox: -0.36, oy: 0.22, oz: -0.02, tiltX: -0.40, tiltY: 0.26, scale: 0.48, delay: 0.10 },
    { ox: 0.35, oy: -0.10, oz: -0.02, tiltX: 0.38, tiltY: 0.18, scale: 0.46, delay: 0.18 },
  ];
  const VIOLET_PETALS = [
    { phi: PI * 0.64, len: 0.90, wid: 0.44, lift: 0.14, cup: 0.10, deep: 0.55, zOff: 0.030, notch: 0.00 },
    { phi: PI * 0.36, len: 0.90, wid: 0.44, lift: 0.14, cup: 0.10, deep: 0.50, zOff: 0.018, notch: 0.00 },
    { phi: PI * 0.98, len: 0.84, wid: 0.38, lift: 0.06, cup: 0.12, deep: 0.25, zOff: 0.006, notch: 0.00 },
    { phi: PI * 0.02, len: 0.84, wid: 0.38, lift: 0.06, cup: 0.12, deep: 0.25, zOff: 0.006, notch: 0.00 },
    { phi: -PI * 0.50, len: 1.04, wid: 0.56, lift: -0.02, cup: 0.16, deep: 0.00, zOff: -0.010, notch: 0.07 },
  ];

  function renderViolet(idx, t) {
    if (!setupHead(idx, t, 1.12, 0.20)) return;
    const { cx, cy, cz, L, raw, id } = hd;
    const NU = 5, NV = 4, stride = NV + 1;
    tint = PETAL_TINTS.violet;

    for (let b = 0; b < VIOLET_BLOOMS.length; b++) {
      const bl = VIOLET_BLOOMS[b];
      const open = easeOutCubic(clamp((raw - bl.delay) / (1 - bl.delay), 0, 1));
      const S = L * bl.scale * (0.62 + 0.38 * open);
      const bx = cx + basis.rx * (bl.ox * L) + basis.ux * (bl.oy * L) + basis.fx * (bl.oz * L);
      const by = cy + basis.ry * (bl.ox * L) + basis.uy * (bl.oy * L) + basis.fy * (bl.oz * L);
      const bz = cz + basis.rz * (bl.ox * L) + basis.uz * (bl.oy * L) + basis.fz * (bl.oz * L);

      if (b > 0) {
        tubeP0.x = cx - basis.fx * L * 0.16;
        tubeP0.y = cy - basis.fy * L * 0.16;
        tubeP0.z = cz - basis.fz * L * 0.16;
        tubeP1.x = bx; tubeP1.y = by; tubeP1.z = bz;
        drawTube3D(evalSegTube, 1.0, 3, L * 0.024, L * 0.016, ID.STEM, 26, 98, 52, 94, 206, 118);
      }

      buildTiltedBasis(basis, bl.tiltX, bl.tiltY, subBasis);

      // Golden-yellow throat at the center of the violet face
      const eye = easeOutBack(clamp((open - 0.18) / 0.65, 0, 1));
      if (eye > 0.04) {
        const er = S * 0.105 * eye;
        const ef = S * 0.058;
        stampEllipsoid(
          bx + subBasis.fx * ef,
          by + subBasis.fy * ef,
          bz + subBasis.fz * ef,
          er, er * 0.88, 0, id,
          236, 178, 22, 255, 242, 132
        );
        const fr = er * 0.58;
        const ff = S * 0.048;
        const lx = S * 0.085;
        const ly = -S * 0.075;
        stampEllipsoid(
          bx + subBasis.rx * -lx + subBasis.ux * ly + subBasis.fx * ff,
          by + subBasis.ry * -lx + subBasis.uy * ly + subBasis.fy * ff,
          bz + subBasis.rz * -lx + subBasis.uz * ly + subBasis.fz * ff,
          fr, fr, 0, id, 224, 152, 20, 255, 232, 110
        );
        stampEllipsoid(
          bx + subBasis.rx * lx + subBasis.ux * ly + subBasis.fx * ff,
          by + subBasis.ry * lx + subBasis.uy * ly + subBasis.fy * ff,
          bz + subBasis.rz * lx + subBasis.uz * ly + subBasis.fz * ff,
          fr, fr, 0, id, 224, 152, 20, 255, 232, 110
        );
      }

      for (let k = 0; k < VIOLET_PETALS.length; k++) {
        const P = VIOLET_PETALS[k];
        const phi = P.phi + (b - 1) * 0.08;
        const cPhi = Math.cos(phi), sPhi = Math.sin(phi);
        const pdx = subBasis.rx * cPhi + subBasis.ux * sPhi;
        const pdy = subBasis.ry * cPhi + subBasis.uy * sPhi;
        const pdz = subBasis.rz * cPhi + subBasis.uz * sPhi;
        const tdx = -subBasis.rx * sPhi + subBasis.ux * cPhi;
        const tdy = -subBasis.ry * sPhi + subBasis.uy * cPhi;
        const tdz = -subBasis.rz * sPhi + subBasis.uz * cPhi;
        const len = S * P.len;
        const zOff = S * P.zOff;
        mRing = P.deep;
        mOuterDim = 0.86 + 0.14 * (1 - P.deep);

        for (let i = 0; i <= NU; i++) {
          const u = i / NU;
          const rBud = len * 0.16 * Math.sin(u * PI * 0.9);
          const hBud = len * (0.02 + 0.78 * u);
          const rOpen = len * (0.06 + 0.94 * u);
          const hOpen = zOff + len * (P.lift * u + P.cup * Math.sin(u * PI) - 0.08 * u * u);
          const r0 = mix(rBud, rOpen, open);
          const h0 = mix(hBud, hOpen, open);
          const e = (u - 0.58) / 0.52;
          const prof = Math.sqrt(Math.max(0.02, 1 - e * e * 0.92));
          const halfW = len * P.wid * prof * (0.42 + 0.58 * open);

          for (let j = 0; j <= NV; j++) {
            const v = (j / NV) * 2 - 1;
            const idx2 = i * stride + j;
            const av = v < 0 ? -v : v;
            const r = r0 * (1 - P.notch * Math.pow(u, 4) * (1 - av));
            const velvet = len * 0.09 * v * v * Math.sin(u * PI * 0.9) * (0.4 + 0.6 * open);
            const tt = v * halfW;
            vWx[idx2] = bx + pdx * r + subBasis.fx * (h0 + velvet) + tdx * tt;
            vWy[idx2] = by + pdy * r + subBasis.fy * (h0 + velvet) + tdy * tt;
            vWz[idx2] = bz + pdz * r + subBasis.fz * (h0 + velvet) + tdz * tt;
            vU[idx2] = u;
            vV[idx2] = v;
            vAux[idx2] = 0;
          }
        }
        mSeed = hd.seed + b * 19 + k * 7;
        mOpen = open;
        mBudGreen = 1 - smoothstep(0.06, 0.42, open);
        rasterGrid(NU, NV, id, MAT_TINT);
      }
    }
  }

  // ---- daisy: domed golden-amber disc with 18 narrow white ray petals in two staggered rings
  const DAISY_DISC_RINGS = [
    { count: 1, rad: 0.000, fwd: 0.130, dotR: 0.056, br: 196, bg: 118, bb: 12, hr: 255, hg: 224, hb: 92 },
    { count: 6, rad: 0.068, fwd: 0.112, dotR: 0.046, br: 224, bg: 152, bb: 16, hr: 255, hg: 232, hb: 108 },
    { count: 12, rad: 0.130, fwd: 0.080, dotR: 0.042, br: 238, bg: 174, bb: 24, hr: 255, hg: 242, hb: 128 },
    { count: 16, rad: 0.184, fwd: 0.040, dotR: 0.036, br: 186, bg: 114, bb: 14, hr: 252, hg: 212, hb: 82 },
  ];

  function renderDaisy(idx, t) {
    if (!setupHead(idx, t, 1.02)) return;
    const { cx, cy, cz, L, raw, id } = hd;

    const disc = easeOutBack(clamp((raw - 0.12) / 0.65, 0, 1));
    if (disc > 0.04) {
      // Solid inner dome prevents gaps between florets at steep angles
      const baseR = L * 0.175 * disc;
      const baseF = L * 0.048;
      stampEllipsoid(
        cx + basis.fx * baseF,
        cy + basis.fy * baseF,
        cz + basis.fz * baseF,
        baseR, baseR, 0, id,
        186, 118, 14, 248, 212, 86
      );
      for (let ring = 0; ring < DAISY_DISC_RINGS.length; ring++) {
        const D = DAISY_DISC_RINGS[ring];
        const rr = L * D.rad * (0.4 + 0.6 * disc);
        const ff = L * D.fwd;
        const dr = L * D.dotR * disc;
        for (let k = 0; k < D.count; k++) {
          const ang = k * (TWO_PI / D.count) + ring * 0.35;
          const ca = Math.cos(ang), sa = Math.sin(ang);
          stampEllipsoid(
            cx + (basis.rx * ca + basis.ux * sa) * rr + basis.fx * ff,
            cy + (basis.ry * ca + basis.uy * sa) * rr + basis.fy * ff,
            cz + (basis.rz * ca + basis.uz * sa) * rr + basis.fz * ff,
            dr, dr, 0, id,
            D.br, D.bg, D.bb, D.hr, D.hg, D.hb
          );
        }
      }
    }

    const NU = 5, NV = 2, stride = NV + 1;
    tint = PETAL_TINTS.daisy;
    for (let ring = 0; ring < 2; ring++) {
      const n = 9;
      const delay = ring === 0 ? 0.0 : 0.08;
      const open = easeOutCubic(clamp((raw - delay) / (1 - delay), 0, 1));
      const len = L * (ring === 0 ? 1.0 : 0.92);
      const zOff = ring === 0 ? 0 : L * 0.018;
      mRing = ring === 0 ? 0.35 : 0;
      mOuterDim = ring === 0 ? 0.94 : 1.0;

      for (let k = 0; k < n; k++) {
        const phi = (k + ring * 0.5) * (TWO_PI / n) + hd.seed * 0.11;
        const cPhi = Math.cos(phi), sPhi = Math.sin(phi);
        const pdx = basis.rx * cPhi + basis.ux * sPhi;
        const pdy = basis.ry * cPhi + basis.uy * sPhi;
        const pdz = basis.rz * cPhi + basis.uz * sPhi;
        const tdx = -basis.rx * sPhi + basis.ux * cPhi;
        const tdy = -basis.ry * sPhi + basis.uy * cPhi;
        const tdz = -basis.rz * sPhi + basis.uz * cPhi;

        for (let i = 0; i <= NU; i++) {
          const u = i / NU;
          const rBud = len * (0.14 + 0.10 * Math.sin(u * PI));
          const hBud = len * (0.04 + 0.68 * u);
          const rOpen = len * (0.16 + 0.84 * u);
          const hOpen = zOff + len * (0.06 * Math.sin(u * 2.4) - 0.05 * u * u);
          const r = mix(rBud, rOpen, open);
          const h = mix(hBud, hOpen, open);
          const prof = Math.pow(Math.sin(Math.min(u, 0.98) * PI), 0.55) * (1 - 0.06 * u) + 0.18 * (1 - u);
          const halfW = len * 0.115 * prof * (0.52 + 0.48 * open);

          for (let j = 0; j <= NV; j++) {
            const v = (j / NV) * 2 - 1;
            const av = v < 0 ? -v : v;
            const idx2 = i * stride + j;
            const fold = -0.022 * len * (1 - av) * (0.4 + 0.6 * open);
            const tt = v * halfW;
            vWx[idx2] = cx + pdx * r + basis.fx * (h + fold) + tdx * tt;
            vWy[idx2] = cy + pdy * r + basis.fy * (h + fold) + tdy * tt;
            vWz[idx2] = cz + pdz * r + basis.fz * (h + fold) + tdz * tt;
            vU[idx2] = u;
            vV[idx2] = v;
            vAux[idx2] = 0;
          }
        }
        mSeed = hd.seed + ring * 17 + k * 5;
        mOpen = open;
        mBudGreen = 1 - smoothstep(0.06, 0.40, open);
        rasterGrid(NU, NV, id, MAT_TINT);
      }
    }
  }

  // ---- lily of the valley: arching green raceme with 6 dangling scalloped pearl bells
  const LILY_VALLEY_BELLS = [
    { u: 0.20, size: 0.62, side: -0.05, drop: 0.22, delay: 0.00 },
    { u: 0.35, size: 0.56, side: 0.07, drop: 0.20, delay: 0.08 },
    { u: 0.49, size: 0.50, side: -0.06, drop: 0.18, delay: 0.16 },
    { u: 0.63, size: 0.44, side: 0.06, drop: 0.16, delay: 0.24 },
    { u: 0.77, size: 0.38, side: -0.05, drop: 0.14, delay: 0.32 },
    { u: 0.90, size: 0.31, side: 0.03, drop: 0.11, delay: 0.40 },
  ];

  function renderLilyOfTheValley(idx, t) {
    if (!setupHead(idx, t, 1.0, 0.18)) return;
    const { cx, cy, cz, L, raw, id } = hd;
    const archSide = (idx & 1) ? 1 : -1;
    let hx = basis.fx * 0.72 + basis.rx * 0.48 * archSide;
    let hz = basis.fz * 0.72 + basis.rz * 0.48 * archSide;
    const hLen = Math.hypot(hx, hz) || 1;
    hx /= hLen; hz /= hLen;
    // Perpendicular horizontal direction for subtle side stagger of bells
    const px = -hz, pz = hx;
    const fxOff = basis.fx * L * 0.22;
    const fyOff = basis.fy * L * 0.10;
    const fzOff = basis.fz * L * 0.22;

    racP0.x = cx + fxOff - hx * L * 0.22;
    racP0.y = cy + fyOff - L * 0.48;
    racP0.z = cz + fzOff - hz * L * 0.22;
    racP1.x = cx + fxOff + hx * L * 0.04;
    racP1.y = cy + fyOff + L * 0.72;
    racP1.z = cz + fzOff + hz * L * 0.04;
    racP2.x = cx + fxOff + hx * L * 0.78;
    racP2.y = cy + fyOff + L * 0.24;
    racP2.z = cz + fzOff + hz * L * 0.78;

    const racemeProg = easeOutCubic(clamp(raw * 1.35, 0, 1));
    drawTube3D(evalRacemeTube, racemeProg, 10, L * 0.042, L * 0.016, ID.STEM, 22, 92, 46, 98, 206, 118);

    const cNU = 4, cNV = 12, cStride = cNV + 1;
    tint = PETAL_TINTS.lilyOfTheValley;

    for (let b = 0; b < LILY_VALLEY_BELLS.length; b++) {
      const B = LILY_VALLEY_BELLS[b];
      if (racemeProg < B.u * 0.85) continue;
      const open = easeOutCubic(clamp((raw - B.delay) / (1 - B.delay), 0, 1));
      if (open <= 0.03) continue;

      evalRacemeTube(B.u, racPt);
      const outX = hx * L * 0.14 + px * L * B.side;
      const outZ = hz * L * 0.14 + pz * L * B.side;
      const bx = racPt.x + outX;
      const by = racPt.y - L * B.drop;
      const bz = racPt.z + outZ;

      tubeP0.x = racPt.x; tubeP0.y = racPt.y; tubeP0.z = racPt.z;
      tubeP1.x = bx; tubeP1.y = by + L * 0.02; tubeP1.z = bz;
      drawTube3D(evalSegTube, 1.0, 2, L * 0.016, L * 0.011, ID.STEM, 26, 102, 52, 104, 212, 126);

      // Inverted bell hanging downward with gentle outward nod
      buildAxisBasis(hx * 0.24, -1.0, hz * 0.24, px, 0, pz, subBasis);
      const bs = L * B.size * (0.50 + 0.50 * open);
      const depth = bs * 1.12;
      mRing = b >= 4 ? 0.35 : 0.0;
      mOuterDim = 0.90 + 0.10 * (1 - b * 0.08);

      for (let i = 0; i <= cNU; i++) {
        const u = i / cNU;
        const flare = 0.22 + 0.62 * Math.sin(Math.min(u * 1.15, 1) * PI * 0.65) + 0.28 * u * u * u * open;
        const radBase = bs * flare * 0.62;
        const fwd = depth * u;
        for (let j = 0; j <= cNV; j++) {
          const th = (j / cNV) * TWO_PI;
          const sc = 0.5 + 0.5 * Math.cos(th * 6);
          const rad = radBase * (1 + 0.16 * sc * u * u * open);
          const lip = depth * 0.12 * sc * u * u * u * open;
          const ct = Math.cos(th), st = Math.sin(th);
          const idx2 = i * cStride + j;
          vWx[idx2] = bx + (subBasis.rx * ct + subBasis.ux * st) * rad + subBasis.fx * (fwd + lip);
          vWy[idx2] = by + (subBasis.ry * ct + subBasis.uy * st) * rad + subBasis.fy * (fwd + lip);
          vWz[idx2] = bz + (subBasis.rz * ct + subBasis.uz * st) * rad + subBasis.fz * (fwd + lip);
          vU[idx2] = u;
          vV[idx2] = Math.sin(th * 3);
          vAux[idx2] = 0;
        }
      }
      mSeed = hd.seed + b * 11;
      mOpen = open;
      mBudGreen = 1 - smoothstep(0.08, 0.45, open);
      rasterGrid(cNU, cNV, id, MAT_TINT);

      // Soft warm stamen pearl peeking at the mouth of open lower bells
      if (b < 4 && open > 0.35) {
        const sr = bs * 0.14 * open;
        const sf = depth * 0.88;
        stampEllipsoid(
          bx + subBasis.fx * sf,
          by + subBasis.fy * sf,
          bz + subBasis.fz * sf,
          sr, sr, 0, id,
          212, 198, 92, 255, 248, 178
        );
      }
    }
  }

  // ---- rose: 5 concentric spiral rings with dark upright inner scroll and recurved outer lips
  const ROSE_RINGS = [
    { n: 3, len: 0.36, wid: 0.68, up: 0.96, cup: 0.24, curl: 0.14, recurve: 0.08, delay: 0.34, deep: 1.00 },
    { n: 4, len: 0.50, wid: 0.68, up: 0.80, cup: 0.28, curl: 0.08, recurve: 0.22, delay: 0.25, deep: 0.82 },
    { n: 5, len: 0.66, wid: 0.68, up: 0.60, cup: 0.24, curl: 0.04, recurve: 0.36, delay: 0.16, deep: 0.56 },
    { n: 5, len: 0.82, wid: 0.70, up: 0.38, cup: 0.14, curl: 0.00, recurve: 0.48, delay: 0.08, deep: 0.28 },
    { n: 6, len: 0.98, wid: 0.72, up: 0.16, cup: 0.04, curl: 0.00, recurve: 0.56, delay: 0.00, deep: 0.00 },
  ];

  function roseProfile(u, R, ringIdx, open, L, out) {
    const ballR = L * 0.26 * (1 - 0.06 * (ROSE_RINGS.length - 1 - ringIdx));
    const a = u * PI * 0.88;
    const len = L * R.len;
    const rOpen = len * (0.04 + 0.96 * u) * (1 - R.up * 0.64) - R.curl * len * u * u * u;
    const hOpen = len * (R.up * 0.92 * u + R.cup * u * u);
    out.r = mix(ballR * Math.sin(a), rOpen, open);
    out.h = mix(ballR * (1 - Math.cos(a)), hOpen, open);
  }

  function renderRose(idx, t) {
    if (!setupHead(idx, t, 0.84, 0.22)) return;
    const { cx, cy, cz, L, raw, id } = hd;
    const bfx = basis.fx, bfy = basis.fy, bfz = basis.fz;

    // Green calyx cup behind the rose head
    tubeP0.x = cx + bfx * L * 0.04;
    tubeP0.y = cy + bfy * L * 0.04;
    tubeP0.z = cz + bfz * L * 0.04;
    tubeP1.x = cx - bfx * L * 0.38;
    tubeP1.y = cy - bfy * L * 0.38;
    tubeP1.z = cz - bfz * L * 0.38;
    drawTube3D(evalSegTube, 1.0, 4, L * 0.18, L * 0.07, id, 30, 104, 52, 114, 206, 122);

    // Tight dark crimson inner scroll bud core
    const coreOpen = easeOutCubic(raw);
    const coreR = L * 0.085 * (0.55 + 0.45 * coreOpen);
    stampEllipsoid(
      cx + bfx * L * 0.09,
      cy + bfy * L * 0.09,
      cz + bfz * L * 0.09,
      coreR, coreR, 0, id,
      86, 8, 22, 168, 24, 52
    );

    const NU = 6, NV = 5, stride = NV + 1;
    tint = PETAL_TINTS.rose;

    for (let ring = 0; ring < ROSE_RINGS.length; ring++) {
      const R = ROSE_RINGS[ring];
      const open = easeOutCubic(clamp((raw - R.delay) / (1 - R.delay), 0, 1));
      const len = L * R.len;
      mRing = R.deep;
      mOuterDim = 0.78 + 0.22 * (1 - R.deep);
      const scrollTwist = ring < 2 ? 0.24 * (2 - ring) : 0.08;

      for (let k = 0; k < R.n; k++) {
        const phi = k * (TWO_PI / R.n) + ring * 0.78 + hd.seed * 0.13;
        const cPhi = Math.cos(phi), sPhi = Math.sin(phi);
        const pdx = basis.rx * cPhi + basis.ux * sPhi;
        const pdy = basis.ry * cPhi + basis.uy * sPhi;
        const pdz = basis.rz * cPhi + basis.uz * sPhi;
        const tdx = -basis.rx * sPhi + basis.ux * cPhi;
        const tdy = -basis.ry * sPhi + basis.uy * cPhi;
        const tdz = -basis.rz * sPhi + basis.uz * cPhi;

        for (let i = 0; i <= NU; i++) {
          const u = i / NU;
          roseProfile(u, R, ring, open, L, rosePk);
          const r = rosePk.r, h = rosePk.h;
          const u2 = u < 1 ? Math.min(1, u + 0.04) : u - 0.04;
          roseProfile(u2, R, ring, open, L, rosePk);
          const sgn = u < 1 ? 1 : -1;
          const dr = (rosePk.r - r) * sgn, dh = (rosePk.h - h) * sgn;
          const dl = Math.hypot(dr, dh) || 1;
          const nr = -dh / dl, nh = dr / dl;

          const e = (u - 0.56) / 0.56;
          const prof = Math.sqrt(Math.max(0.02, 1 - e * e * 0.94));
          const halfW = len * R.wid * prof * (0.50 + 0.50 * open);
          const lip = u > 0.72 ? (u - 0.72) / 0.28 : 0;
          const lipCurve = lip * lip;

          for (let j = 0; j <= NV; j++) {
            const v = (j / NV) * 2 - 1;
            const av = v < 0 ? -v : v;
            const idx2 = i * stride + j;
            const d = len * 0.16 * v * v * Math.sin(u * PI * 0.92) * (0.45 + 0.55 * open);
            // Rolled recurved lip for u > 0.72 with classic pointed center peak
            const rr = r + nr * d + len * lipCurve * R.recurve * 0.44 * open * (1 - 0.45 * v * v) +
              len * lip * (1 - av) * 0.07 * open;
            const hh = h + nh * d - len * lipCurve * R.recurve * 0.36 * open;
            const tt = v * halfW + len * scrollTwist * v * u * 0.18;
            vWx[idx2] = cx + pdx * rr + bfx * hh + tdx * tt;
            vWy[idx2] = cy + pdy * rr + bfy * hh + tdy * tt;
            vWz[idx2] = cz + pdz * rr + bfz * hh + tdz * tt;
            vU[idx2] = u;
            vV[idx2] = v;
            vAux[idx2] = 0;
          }
        }
        mSeed = hd.seed + ring * 13 + k * 7;
        mOpen = open;
        mBudGreen = 1 - smoothstep(0.02, 0.26, open);
        rasterGrid(NU, NV, id, MAT_TINT);
      }
    }
  }

  // ---- larkspur: tall tapering spire with 8 stacked 5-petal cobalt star florets
  const LARKSPUR_LEVELS = [
    { u: 0.12, size: 0.58, out: 0.20, delay: 0.00, bud: false },
    { u: 0.25, size: 0.54, out: 0.19, delay: 0.06, bud: false },
    { u: 0.38, size: 0.50, out: 0.17, delay: 0.12, bud: false },
    { u: 0.50, size: 0.45, out: 0.15, delay: 0.18, bud: false },
    { u: 0.62, size: 0.40, out: 0.13, delay: 0.24, bud: false },
    { u: 0.74, size: 0.35, out: 0.11, delay: 0.30, bud: false },
    { u: 0.85, size: 0.29, out: 0.08, delay: 0.36, bud: false },
    { u: 0.96, size: 0.24, out: 0.04, delay: 0.42, bud: true },
  ];

  function renderLarkspur(idx, t) {
    if (!setupHead(idx, t, 1.0, 0.18)) return;
    const { cx, cy, cz, L, raw, id } = hd;

    // Blend basis.fx with basis.ux so the spire rises boldly upright while fanning outward
    let sx = basis.fx * 0.38 + basis.ux * 0.92;
    let sy = basis.fy * 0.38 + basis.uy * 0.92;
    let sz = basis.fz * 0.38 + basis.uz * 0.92;
    const sLen = Math.hypot(sx, sy, sz) || 1;
    sx /= sLen; sy /= sLen; sz /= sLen;

    const spireBaseX = cx + basis.fx * L * 0.16 - sx * L * 0.56;
    const spireBaseY = cy + basis.fy * L * 0.10 - sy * L * 0.56;
    const spireBaseZ = cz + basis.fz * L * 0.16 - sz * L * 0.56;
    const spireH = L * 1.72;
    const spireProg = easeOutCubic(clamp(raw * 1.35, 0, 1));

    tubeP0.x = spireBaseX; tubeP0.y = spireBaseY; tubeP0.z = spireBaseZ;
    tubeP1.x = spireBaseX + sx * spireH;
    tubeP1.y = spireBaseY + sy * spireH;
    tubeP1.z = spireBaseZ + sz * spireH;
    drawTube3D(evalSegTube, spireProg, 10, L * 0.044, L * 0.015, ID.STEM, 22, 94, 48, 92, 206, 118);

    const NU = 4, NV = 2, stride = NV + 1;
    tint = PETAL_TINTS.larkspur;

    for (let fl = 0; fl < LARKSPUR_LEVELS.length; fl++) {
      const LV = LARKSPUR_LEVELS[fl];
      if (spireProg < LV.u * 0.85) continue;
      const open = easeOutCubic(clamp((raw - LV.delay) / (1 - LV.delay), 0, 1));
      if (open <= 0.03) continue;

      const ang = fl * 2.18 + hd.seed * 0.25;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const radX = basis.rx * ca + basis.fx * sa;
      const radY = basis.ry * ca + basis.fy * sa;
      const radZ = basis.rz * ca + basis.fz * sa;
      // Remove component along spire axis so florets radiate cleanly perpendicular to stem
      const dotS = radX * sx + radY * sy + radZ * sz;
      let oxDir = radX - sx * dotS;
      let oyDir = radY - sy * dotS;
      let ozDir = radZ - sz * dotS;
      const oLen = Math.hypot(oxDir, oyDir, ozDir) || 1;
      oxDir /= oLen; oyDir /= oLen; ozDir /= oLen;

      spirePt.x = spireBaseX + sx * (spireH * LV.u);
      spirePt.y = spireBaseY + sy * (spireH * LV.u);
      spirePt.z = spireBaseZ + sz * (spireH * LV.u);

      const fs = L * LV.size * (0.50 + 0.50 * open);
      const offDist = L * LV.out;
      const fx = spirePt.x + oxDir * offDist;
      const fy = spirePt.y + oyDir * offDist;
      const fz = spirePt.z + ozDir * offDist;

      if (!LV.bud) {
        tubeP0.x = spirePt.x; tubeP0.y = spirePt.y; tubeP0.z = spirePt.z;
        tubeP1.x = fx; tubeP1.y = fy; tubeP1.z = fz;
        drawTube3D(evalSegTube, 1.0, 2, L * 0.017, L * 0.012, ID.STEM, 26, 98, 52, 96, 206, 120);

        buildAxisBasis(oxDir + sx * 0.28, oyDir + sy * 0.28, ozDir + sz * 0.28, sx, sy, sz, subBasis);

        const eye = easeOutBack(clamp((open - 0.16) / 0.65, 0, 1));
        if (eye > 0.04) {
          const er = fs * 0.17 * eye;
          const ef = fs * 0.065;
          stampEllipsoid(
            fx + subBasis.fx * ef,
            fy + subBasis.fy * ef,
            fz + subBasis.fz * ef,
            er, er, 0, id,
            224, 228, 244, 255, 255, 255
          );
        }

        mRing = fl * 0.08;
        mOuterDim = 0.88 + 0.12 * (1 - fl * 0.06);
        for (let k = 0; k < 5; k++) {
          const phi = k * (TWO_PI / 5) + fl * 0.4;
          const cPhi = Math.cos(phi), sPhi = Math.sin(phi);
          const pdx = subBasis.rx * cPhi + subBasis.ux * sPhi;
          const pdy = subBasis.ry * cPhi + subBasis.uy * sPhi;
          const pdz = subBasis.rz * cPhi + subBasis.uz * sPhi;
          const tdx = -subBasis.rx * sPhi + subBasis.ux * cPhi;
          const tdy = -subBasis.ry * sPhi + subBasis.uy * cPhi;
          const tdz = -subBasis.rz * sPhi + subBasis.uz * cPhi;

          for (let i = 0; i <= NU; i++) {
            const u = i / NU;
            const rBud = fs * 0.14 * Math.sin(u * PI);
            const hBud = fs * (0.04 + 0.72 * u);
            const rOpen = fs * (0.06 + 0.94 * u);
            const hOpen = fs * (0.10 * Math.sin(u * 2.1) - 0.06 * u * u);
            const r = mix(rBud, rOpen, open);
            const h = mix(hBud, hOpen, open);
            const prof = Math.pow(Math.sin(Math.min(u, 0.999) * PI), 0.72) * (1 - 0.28 * u) + 0.04 * (1 - u);
            const halfW = fs * 0.34 * prof * (0.45 + 0.55 * open);

            for (let j = 0; j <= NV; j++) {
              const v = (j / NV) * 2 - 1;
              const idx2 = i * stride + j;
              const fold = -0.04 * fs * (1 - Math.abs(v));
              const tt = v * halfW;
              vWx[idx2] = fx + pdx * r + subBasis.fx * (h + fold) + tdx * tt;
              vWy[idx2] = fy + pdy * r + subBasis.fy * (h + fold) + tdy * tt;
              vWz[idx2] = fz + pdz * r + subBasis.fz * (h + fold) + tdz * tt;
              vU[idx2] = u;
              vV[idx2] = v;
              vAux[idx2] = 0;
            }
          }
          mSeed = hd.seed + fl * 9 + k;
          mOpen = open;
          mBudGreen = 1 - smoothstep(0.06, 0.38, open);
          rasterGrid(NU, NV, id, MAT_TINT);
        }
      } else {
        // Closed cobalt bud crowning the spire tip
        const br = fs * 0.36;
        stampEllipsoid(fx, fy, fz, br, br * 1.45, 0, id, 62, 92, 214, 178, 206, 255);
      }
    }
  }

  // ---- poppy: 4 broad crinkled silky scarlet petals around a charcoal seed pod and dark/gold anthers
  function renderPoppy(idx, t) {
    if (!setupHead(idx, t, 0.84)) return;
    const { cx, cy, cz, L, raw, id } = hd;
    const podProg = easeOutBack(clamp((raw - 0.14) / 0.65, 0, 1));

    if (podProg > 0.04) {
      const podR = L * 0.135 * podProg;
      const podF = L * 0.14;
      stampEllipsoid(
        cx + basis.fx * podF,
        cy + basis.fy * podF,
        cz + basis.fz * podF,
        podR, podR, 0, id,
        36, 36, 42, 108, 114, 102
      );
      const aCount = 10;
      const aRing = L * 0.185 * (0.45 + 0.55 * podProg);
      const aRad = L * 0.032 * podProg;
      const aFwd = L * 0.095;
      for (let k = 0; k < aCount; k++) {
        const ang = k * (TWO_PI / aCount) + hd.seed * 0.1;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const odd = k & 1;
        stampEllipsoid(
          cx + (basis.rx * ca + basis.ux * sa) * aRing + basis.fx * aFwd,
          cy + (basis.ry * ca + basis.uy * sa) * aRing + basis.fy * aFwd,
          cz + (basis.rz * ca + basis.uz * sa) * aRing + basis.fz * aFwd,
          aRad, aRad, 0, id,
          odd ? 42 : 56, odd ? 32 : 40, odd ? 38 : 30,
          odd ? 212 : 240, odd ? 174 : 196, odd ? 62 : 76
        );
      }
    }

    const NU = 6, NV = 8, stride = NV + 1;
    tint = PETAL_TINTS.poppy;
    for (let k = 0; k < 4; k++) {
      const inner = k >= 2;
      const delay = inner ? 0.10 : 0.0;
      const open = easeOutCubic(clamp((raw - delay) / (1 - delay), 0, 1));
      const phi = hd.seed * 0.2 + (k % 2) * PI + (inner ? PI * 0.5 : 0);
      const cPhi = Math.cos(phi), sPhi = Math.sin(phi);
      const pdx = basis.rx * cPhi + basis.ux * sPhi;
      const pdy = basis.ry * cPhi + basis.uy * sPhi;
      const pdz = basis.rz * cPhi + basis.uz * sPhi;
      const tdx = -basis.rx * sPhi + basis.ux * cPhi;
      const tdy = -basis.ry * sPhi + basis.uy * cPhi;
      const tdz = -basis.rz * sPhi + basis.uz * cPhi;
      const len = L * (inner ? 0.96 : 1.0);
      const zOff = inner ? 0.025 * L : 0;
      const wid = inner ? 0.84 : 0.88;
      const seed = hd.seed + k * 13;
      mRing = inner ? 0.22 : 0.0;
      mOuterDim = inner ? 0.96 : 1.0;

      for (let i = 0; i <= NU; i++) {
        const u = i / NU;
        const rBud = len * 0.28 * Math.sin(u * PI * 0.92);
        const hBud = len * (0.02 + 0.82 * u);
        const rOpen = len * (0.08 + 0.92 * u);
        const hOpen = zOff + len * (0.14 * u + 0.24 * u * u - 0.04 * Math.sin(u * PI));
        const r = mix(rBud, rOpen, open);
        const h0 = mix(hBud, hOpen, open);
        const prof = Math.pow(Math.sin(Math.min(u * 0.92 + 0.08, 1) * PI * 0.62), 0.72) *
          (0.20 + 0.80 * Math.pow(u, 0.45)) * (1 - 0.12 * Math.pow(u, 6));
        const halfW = len * wid * prof * (0.42 + 0.58 * open);
        const colorU = clamp((u - 0.14) / 0.72, 0, 1);

        for (let j = 0; j <= NV; j++) {
          const v = (j / NV) * 2 - 1;
          const idx2 = i * stride + j;
          const cup = len * 0.12 * v * v * Math.sin(u * PI * 0.9) * (0.4 + 0.6 * open);
          const crinkle = len * (
            0.048 * Math.sin(v * 7.5 + u * 3.8 + seed) +
            0.024 * Math.sin(v * 13.0 - u * 5.0 + seed * 1.7)
          ) * Math.pow(u, 1.3) * (0.3 + 0.7 * open);
          const tt = v * halfW;
          vWx[idx2] = cx + pdx * r + basis.fx * (h0 + cup + crinkle) + tdx * tt;
          vWy[idx2] = cy + pdy * r + basis.fy * (h0 + cup + crinkle) + tdy * tt;
          vWz[idx2] = cz + pdz * r + basis.fz * (h0 + cup + crinkle) + tdz * tt;
          vU[idx2] = colorU;
          vV[idx2] = v;
          vAux[idx2] = 0;
        }
      }
      mSeed = seed;
      mOpen = open;
      mBudGreen = 1 - smoothstep(0.04, 0.30, open);
      rasterGrid(NU, NV, id, MAT_TINT);
    }
  }

  const HEAD_RENDERERS = {
    lily: renderLily,
    poinsettia: renderPoinsettia,
    peony: renderPeony,
    cosmos: renderCosmos,
    chrysanthemum: renderChrysanthemum,
    narcissus: renderNarcissus,
    carnation: renderCarnation,
    violet: renderViolet,
    daisy: renderDaisy,
    'lily-of-the-valley': renderLilyOfTheValley,
    rose: renderRose,
    larkspur: renderLarkspur,
    poppy: renderPoppy,
  };

  // --------------------------------------------------------------------------
  //  4. Ribbed teardrop buds (ID.BUD)
  // --------------------------------------------------------------------------

  function renderBud(bud, t) {
    const prog = easeOutBack(clamp((t - bud.emergeStart) / bud.emergeDur, 0, 1));
    if (prog <= 0.02) return;

    const dLen = Math.hypot(bud.dx, bud.dy, bud.dz) || 1;
    const ax = bud.dx / dLen, ay = bud.dy / dLen, az = bud.dz / dLen;

    let rx = ay, ry = -ax;
    const rLen = Math.hypot(rx, ry) || 1;
    rx /= rLen; ry /= rLen;
    const ux = ry * az;
    const uy = -rx * az;
    const uz = rx * ay - ry * ax;

    const sw = evalSway(bud.y + ay * bud.length * 0.5, bud.phase, 1.05);
    const bx = bud.x + sw.dx;
    const by = bud.y + sw.dy;
    const bz = bud.z + sw.dz;

    // peony buds are short round balls; lily buds are long ribbed teardrops
    const round = traits.buds === 'round';
    const len = bud.length * prog * (round ? 0.62 : 1);
    const maxR = bud.radius * (0.48 + 0.52 * prog) * (round ? 1.45 : 1);
    const NU = 7, NV = 6, stride = NV + 1;

    for (let i = 0; i <= NU; i++) {
      const u = i / NU;
      const prof = round
        ? Math.pow(Math.sin(u * PI), 0.5) + 0.06 * (1 - u)
        : Math.pow(Math.sin(u * PI), 0.70) * (1 - 0.14 * u) + 0.08 * (1 - u);
      const rad = maxR * prof;
      const cx = bx + ax * (len * u);
      const cy = by + ay * (len * u);
      const cz = bz + az * (len * u);

      for (let j = 0; j <= NV; j++) {
        const vt = j / NV;
        const theta = vt * TWO_PI;
        const c3 = Math.cos(3 * theta);
        const rib = 1 + 0.11 * c3 * Math.sin(u * PI);
        const rr = rad * rib;
        const cT = Math.cos(theta), sT = Math.sin(theta);
        const idx = i * stride + j;
        vWx[idx] = cx + (rx * cT + ux * sT) * rr;
        vWy[idx] = cy + (ry * cT + uy * sT) * rr;
        vWz[idx] = cz + (uz * sT) * rr;
        vU[idx] = u;
        vV[idx] = vt;
        vAux[idx] = c3 < -0.6 ? (-c3 - 0.6) * 2.5 : 0;
      }
    }

    mBudPink = bud.pinkness * (traits.budPink === undefined ? 1 : traits.budPink);
    rasterGrid(NU, NV, ID.BUD, MAT_BUD);
  }

  // --------------------------------------------------------------------------
  //  5. Envelope, animated flap and wax heart seal
  // --------------------------------------------------------------------------

  function getEnvelopeBasis(t) {
    const appear = smoothstep(ENVELOPE_START, ENVELOPE_END, t);
    const slideY = (1 - appear) * -0.075;
    const sw = evalSway(ENVELOPE.cy, 0.35, 0.32);
    const ct = Math.cos(ENVELOPE.tilt);
    const st = Math.sin(ENVELOPE.tilt);
    return {
      appear,
      cx: ENVELOPE.cx + sw.dx,
      cy: ENVELOPE.cy + slideY + sw.dy,
      cz: ENVELOPE.cz + sw.dz,
      hw: ENVELOPE.halfW * (0.86 + 0.14 * appear),
      hh: ENVELOPE.halfH * (0.86 + 0.14 * appear),
      rx: ct, ry: st,
      ux: -st, uy: ct,
    };
  }

  function renderEnvelope(t, envelopeOpen, letterRiseOpt) {
    if (t < ENVELOPE_START) return;
    const eb = getEnvelopeBasis(t);
    const fade = clamp(eb.appear, 0.12, 1);
    const open = easeInOutCubic(clamp(envelopeOpen || 0, 0, 1));
    const letterRise = letterRiseOpt === undefined
      ? smoothstep(0.16, 1.0, open)
      : easeOutCubic(clamp(letterRiseOpt, 0, 1));

    mEnvFade = fade;
    mEnvOpen = open;

    const flapAngle = open * PI * 0.93;
    const flapLen = eb.hh * 1.18;
    const cFlap = Math.cos(flapAngle);
    const sFlap = Math.sin(flapAngle);
    const c32 = colorData32;

    // 1. Crimson wax heart seal (#ff2850); pulses like a heartbeat once it has landed
    // the screen facing heart stamp fades out once the front turns away
    const sealFade = fade * (1 - smoothstep(0.05, 0.42, open)) * smoothstep(0.15, 0.55, proj.facing);
    if (sealFade > 0.05) {
      const sealPulse = (t >= ENVELOPE_END && open < 0.05 && proj.time > 0)
        ? (0.5 + 0.5 * Math.sin(proj.time * 2.8))
        : 0;
      const sealDist = flapLen * 0.85;
      const sly = eb.hh - sealDist * cFlap;
      const slz = eb.cz + 0.032 + sealDist * sFlap * 0.45;
      const sxW = eb.cx + eb.ux * sly;
      const syW = eb.cy + eb.uy * sly;

      const p = projectPoint(sxW, syW, slz);
      const sealR = Math.max(1.85, 0.048 * (1 + sealPulse * 0.05) * p.persp * proj.scale);
      const padX = Math.ceil(sealR * proj.invAspect * 1.35) + 1;
      const padY = Math.ceil(sealR * 1.35) + 1;

      const ix0 = Math.max(0, Math.floor(p.x - padX));
      const ix1 = Math.min(bufCols - 1, Math.ceil(p.x + padX));
      const iy0 = Math.max(0, Math.floor(p.y - padY));
      const iy1 = Math.min(bufRows - 1, Math.ceil(p.y + padY));
      const cAsp = proj.cellAspect;

      for (let py = iy0; py <= iy1; py++) {
        const hy = -(py + 0.5 - p.y) / sealR + 0.12;
        const rowOff = py * bufCols;
        for (let px = ix0; px <= ix1; px++) {
          const hx = ((px + 0.5 - p.x) * cAsp) / sealR;
          const x2 = hx * hx;
          const y2 = hy * hy;
          const a = x2 + y2 - 1;
          const heartVal = a * a * a - x2 * y2 * hy;
          if (heartVal > 0.08) continue;

          const idx = rowOff + px;
          const z = p.z + 0.018;
          if (z < zBuf[idx]) continue;

          const hi = Math.exp(-((hx + 0.36) * (hx + 0.36) + (hy - 0.36) * (hy - 0.36)) * 5.2);
          const rim = smoothstep(-0.18, 0.08, heartVal);
          const rimGlint = rim * sealPulse * 0.55;

          zBuf[idx] = z;
          idBuf[idx] = ID.ENVELOPE;
          const r = (mix(255, 178, rim) + hi * (36 + sealPulse * 34) + rimGlint * 110) * sealFade;
          const g = (mix(40, 10, rim) + hi * (115 + sealPulse * 38) + rimGlint * 64) * sealFade;
          const b = (mix(80, 28, rim) + hi * (115 + sealPulse * 32) + rimGlint * 56) * sealFade;
          const cr = r < 0 ? 0 : r > 255 ? 255 : r | 0;
          const cg = g < 0 ? 0 : g > 255 ? 255 : g | 0;
          const cb = b < 0 ? 0 : b > 255 ? 255 : b | 0;
          if (c32) {
            c32[idx] = 0xff000000 | (cb << 16) | (cg << 8) | cr;
          } else {
            const o = idx << 2;
            colorData[o] = cr;
            colorData[o + 1] = cg;
            colorData[o + 2] = cb;
            colorData[o + 3] = 255;
          }
        }
      }
    }

    // 2. Hinged top flap (sits behind the letter once opened past 90°)
    const fNU = 3, fNV = 4, fStride = fNV + 1;
    for (let i = 0; i <= fNU; i++) {
      const tv = i / fNU;
      const dist = tv * flapLen;
      const ly = eb.hh - dist * cFlap;
      const lz = cFlap >= 0
        ? eb.cz + 0.020 + dist * sFlap * 0.45
        : eb.cz + 0.004 + dist * sFlap * 0.12;
      const halfSpan = eb.hw * (1 - tv * 0.96);

      for (let j = 0; j <= fNV; j++) {
        const u = (j / fNV) * 2 - 1;
        const idx = i * fStride + j;
        const lx = u * halfSpan;
        vWx[idx] = eb.cx + eb.rx * lx + eb.ux * ly;
        vWy[idx] = eb.cy + eb.ry * lx + eb.uy * ly;
        vWz[idx] = lz;
        vU[idx] = u;
        vV[idx] = tv;
      }
    }
    mEnvInner = open > 0.52 ? 1 : 0;
    rasterGrid(fNU, fNV, ID.ENVELOPE, MAT_ENV_FLAP);

    // 3. Letter sheet (tucked below +hh inside the pocket, rises above the flap)
    if (letterRise > 0.02) {
      const lNU = 4, lNV = 3, lStride = lNV + 1;
      const lHW = eb.hw * 0.84;
      const lBottom = eb.hh * (0.15 + 0.35 * letterRise);
      const lTop = eb.hh * (0.85 + 2.35 * letterRise);

      for (let i = 0; i <= lNU; i++) {
        const tv = i / lNU;
        const ly = mix(lBottom, lTop, tv);
        const aboveRim = clamp((ly - eb.hh) / eb.hh, 0, 1);
        const lz = eb.cz + 0.010 + 0.036 * aboveRim;
        for (let j = 0; j <= lNV; j++) {
          const tu = (j / lNV) * 2 - 1;
          const idx = i * lStride + j;
          const lx = tu * lHW;
          vWx[idx] = eb.cx + eb.rx * lx + eb.ux * ly;
          vWy[idx] = eb.cy + eb.ry * lx + eb.uy * ly;
          vWz[idx] = lz;
          vU[idx] = tu;
          vV[idx] = tv;
        }
      }
      rasterGrid(lNU, lNV, ID.ENVELOPE, MAT_ENV_LETTER);
    }

    // 4. Envelope pocket
    const bNU = 3, bNV = 3, bStride = bNV + 1;
    for (let i = 0; i <= bNU; i++) {
      const v = (i / bNU) * 2 - 1;
      for (let j = 0; j <= bNV; j++) {
        const u = (j / bNV) * 2 - 1;
        const idx = i * bStride + j;
        const lx = u * eb.hw;
        const ly = v * eb.hh;
        vWx[idx] = eb.cx + eb.rx * lx + eb.ux * ly;
        vWy[idx] = eb.cy + eb.ry * lx + eb.uy * ly;
        vWz[idx] = eb.cz + 0.016;
        vU[idx] = u;
        vV[idx] = v;
      }
    }
    rasterGrid(bNU, bNV, ID.ENVELOPE, MAT_ENV_BODY);
  }

  // --------------------------------------------------------------------------
  //  Public interface
  // --------------------------------------------------------------------------

  // nearest lilies first so the z test rejects hidden petals early at any yaw
  function sortLiliesByDepth() {
    for (let i = 0; i < LILIES.length; i++) {
      const f = LILIES[i];
      lilyDepth[i] = -f.x * proj.sinY + f.z * proj.cosY;
    }
    lilyOrder.sort((a, b) => lilyDepth[b] - lilyDepth[a]);
  }

  function render(colorCtx, idCtx, cols, rows, opts = {}) {
    const c = Math.floor(cols);
    const r = Math.floor(rows);
    if (c <= 0 || r <= 0) return;

    const t = clamp(opts.t === undefined ? BLOOM_DURATION : opts.t, 0, BLOOM_DURATION);
    const envelopeOpen = clamp(opts.envelopeOpen || 0, 0, 1);
    const letterRise = opts.letterRise === undefined
      ? undefined
      : clamp(opts.letterRise, 0, 1);

    flower = FLOWER_TRAITS[opts.flower] ? opts.flower : 'lily';
    traits = FLOWER_TRAITS[flower];
    pal = PALETTES[opts.palette] || PALETTES[DEFAULT_PALETTE[flower]];
    const showEnvelope = opts.envelope !== false;

    setupProjection(c, r, opts);
    ensureBuffers(colorCtx, idCtx, c, r);

    // Draw front to back so the Z test rejects hidden cells early
    if (showEnvelope) {
      renderEnvelope(t, envelopeOpen, letterRise);
    }
    if (flower !== 'none') {
      const drawHead = HEAD_RENDERERS[flower] || renderLily;
      sortLiliesByDepth();
      for (let i = 0; i < lilyOrder.length; i++) {
        drawHead(lilyOrder[i], t);
      }
    }
    renderButterflies(opts);
    renderRibbon(t);
    if (flower !== 'none') {
      renderFillers(t);
    }
    if (showEnvelope) {
      setEnvelopeHalo(t);
    } else {
      mEnvHalo = 0;
    }
    renderWrapCone(t);
    if (traits.buds) {
      for (let i = 0; i < BUDS.length; i++) {
        renderBud(BUDS[i], t);
      }
    }
    if (flower !== 'none') {
      renderStemsAndLeaves(t);
    }
    renderWrapSkirt(t);

    if (idCtx) {
      // Paint IDs without anti-aliasing: rgb(id * 20, 0, 0), alpha 255
      const total = c * r;
      const i32 = idData32;
      if (i32) {
        for (let idx = 0; idx < total; idx++) {
          const id = idBuf[idx];
          if (id !== 0) {
            i32[idx] = 0xff000000 | (id * 20);
          }
        }
      } else if (idData) {
        for (let idx = 0; idx < total; idx++) {
          const id = idBuf[idx];
          if (id !== 0) {
            const o = idx << 2;
            idData[o] = id * 20;
            idData[o + 3] = 255;
          }
        }
      }
      if (typeof idCtx.putImageData === 'function') {
        idCtx.putImageData(idImg, 0, 0);
      }
    }

    if (colorCtx && typeof colorCtx.putImageData === 'function') {
      colorCtx.putImageData(colorImg, 0, 0);
    }
  }

  function getLilyAnchor(index, cols, rows, opts = {}) {
    const idx = clamp(Math.floor(index), 0, LILY_TOTAL - 1);
    setupProjection(Math.floor(cols) || 1, Math.floor(rows) || 1, opts);
    const center = computeLilyCenter(idx);
    const f = LILIES[idx];
    buildBasis(f.yaw, f.pitch, f.roll, basis);
    const p = projectPoint(
      center.x + basis.fx * 0.04,
      center.y + basis.fy * 0.04,
      center.z + basis.fz * 0.04
    );
    return { x: p.x, y: p.y };
  }

  function getEnvelopeRect(cols, rows, opts = {}) {
    setupProjection(Math.floor(cols) || 1, Math.floor(rows) || 1, opts);
    const t = clamp(opts.t === undefined ? BLOOM_DURATION : opts.t, 0, BLOOM_DURATION);
    const eb = getEnvelopeBasis(Math.max(t, ENVELOPE_START));

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (let sy = -1; sy <= 1; sy += 2) {
      for (let sx = -1; sx <= 1; sx += 2) {
        const lx = sx * eb.hw;
        const ly = sy * eb.hh;
        const p = projectPoint(
          eb.cx + eb.rx * lx + eb.ux * ly,
          eb.cy + eb.ry * lx + eb.uy * ly,
          eb.cz
        );
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }
    }
    return {
      x: minX,
      y: minY,
      w: Math.max(1, maxX - minX),
      h: Math.max(1, maxY - minY),
    };
  }

  function isEnvelopeVisible(t) {
    return Number(t) >= ENVELOPE_START;
  }

  // which config whisper a lily index reveals
  function getLilyWhisperIndex(index) {
    const f = LILIES[clamp(Math.floor(index), 0, LILY_TOTAL - 1)];
    return f.whisper;
  }

  // the last frame's colors as RGBA bytes, for callers that upload directly to WebGL
  function getColorData() {
    return colorData;
  }

  // the last frame's raw hit-test IDs (Uint8Array, 1 byte per cell)
  function getIdData() {
    return idBuf;
  }

  return {
    render,
    getColorData,
    getIdData,
    getLilyAnchor,
    getLilyWhisperIndex,
    pickButterfly,
    getEnvelopeRect,
    isEnvelopeVisible,
  };
}
