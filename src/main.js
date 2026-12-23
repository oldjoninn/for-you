import {
  createBouquetModel,
  BLOOM_DURATION,
  ID,
  LILY_TOTAL,
  ZOOM_MIN,
  ZOOM_MAX,
  BUTTERFLY_COUNT,
  DEFAULT_PALETTE,
} from './bouquetModel.js';
import { createAsciiRenderer } from './asciiRenderer.js';
import { createGardenTiles } from './gardenTiles.js';
import {
  buildGarden,
  parseDate,
  isOpenAt,
  daysBetween,
} from './garden.js';
import {
  deriveVaultKey,
  exportVaultKey,
  importVaultKey,
  unsealJson,
  verifyVaultKey,
  verifyPreviewPassphrase,
} from './vault.js';

let gardenConfig = window.BOUQUET_CONFIG || {};
const DEFAULT_LETTER_FRAME = {
  top: '.~*~.  ---===( @}-;-  *  -;-{@ )===---  .~*~.',
  bottom: "'~*~*' ---===(   ~  . * .  ~   )===--- '*~*~'",
};

const LILY_COUNT = 5;
const WHISPER_DURATION_MS = 3800;
const CELEBRATION_WHISPER_MS = 5200;
const ENVELOPE_OPEN_MS = 300;
const LETTER_RISE_MS = 340;
const MODAL_CLOSE_MS = 260;
const LETTER_TUCK_MS = 260;
const ENVELOPE_CLOSE_MS = 300;
const INTRO_DISMISS_MS = 560;
const MAX_FRAME_DT = 0.05;
const CLICK_DRAG_THRESHOLD_PX = 16;

// swipe to turn tuning
const TWO_PI = Math.PI * 2;
const DRAG_WIDTHS_PER_TURN = 1.5; // canvas widths of horizontal drag for one full turn
const PITCH_PER_HEIGHT = 0.9; // radians of pitch per canvas height of vertical drag
const PITCH_LIMIT = 0.26; // about 15 degrees either way
const PITCH_RETURN_RATE = 1.4; // how fast pitch settles back to level after release
const INERTIA_FRICTION = 2.6; // exponential spin decay per second after a flick
const MAX_SPIN_SPEED = 10; // radians per second cap for flicks
const FLICK_HOLD_MS = 90; // holding still this long before release cancels the flick
const AUTO_ROTATE_IDLE_MS = 4000; // idle time before the slow showcase turn starts
const AUTO_ROTATE_SPEED = TWO_PI / 20; // one turn every 20 seconds
const AUTO_ROTATE_RAMP_S = 1.6; // seconds for auto turn to ease up to full speed
const AUTO_ROTATE_TURNS = 2; // showcase turns before it settles facing front
const REST_AFTER_MS = 90000; // untouched this long, the loop stops until the next touch
const FRONT_EASE_MS = 600; // ease back to the front before the letter opens
const BREEZE_DRAG_SPEED = 1.1; // px per ms a drag must exceed before it rustles the breeze
const BREEZE_DRAG_GAIN = 0.16; // breeze strength from the speed above that threshold
const TURN_HINT_KEY = 'for-you-turn-hint-seen';
const GARDEN_STORE_KEY = 'for-you-garden-v1';
const PREVIEW_SESSION_KEY = 'for-you-preview-unlocked';
const VAULT_KEY_STORAGE = 'for-you-vault-key-v1';
const SECRET_TAP_COUNT = 5;
const SECRET_TAP_WINDOW_MS = 2500;
const MAX_TIMER_MS = 60 * 60 * 1000; // re-check the clock at least hourly
const LETTER_SWIPE_PX = 48; // horizontal swipe distance that turns a letter page

// zoom tuning limits live in bouquetModel.js as ZOOM_MIN and ZOOM_MAX
const WHEEL_ZOOM_SPEED = 0.0016; // zoom per wheel delta pixel
const TRACKPAD_PINCH_SPEED = 0.012; // zoom per delta when the trackpad pinches with ctrl held
const ZOOM_SMOOTHING = 14; // how quickly wheel zoom glides to its target
const PAN_LIMIT = 0.42; // how far the zoomed view may shift per unit of extra zoom

// butterflies
const BUTTERFLY_FADE_S = 2.6; // seconds for butterflies to fly in after the bloom
const BUTTERFLY_STARTLE_S = 6; // seconds a tapped butterfly stays startled

const urlParams = typeof window !== 'undefined' && window.location
  ? new URLSearchParams(window.location.search)
  : new URLSearchParams();
const isOgMode = urlParams.get('og') === '1';
const isAutoplayMode = urlParams.get('autoplay') === '1';
const isDebugMode = Boolean(import.meta.env && import.meta.env.DEV) || urlParams.get('debug') === '1';
const isLocalHost = typeof window !== 'undefined' && window.location
  ? /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname)
  : false;

const reducedMotionQuery = typeof window.matchMedia === 'function'
  ? window.matchMedia('(prefers-reduced-motion: reduce)')
  : null;

function prefersReducedMotion() {
  return Boolean(reducedMotionQuery && reducedMotionQuery.matches);
}

function readSessionPreview() {
  try {
    return window.sessionStorage.getItem(PREVIEW_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

function writeSessionPreview(enabled) {
  try {
    if (enabled) {
      window.sessionStorage.setItem(PREVIEW_SESSION_KEY, '1');
    } else {
      window.sessionStorage.removeItem(PREVIEW_SESSION_KEY);
    }
  } catch {
    // storage may be blocked
  }
}

// ---------------------------------------------------------------------------
// The garden: one entry per bouquet, in the order the arrows step through them.
// Each entry's own fields override the shared ones at the top of config.js.
// ---------------------------------------------------------------------------
// a locked bouquet plays only its wrap and ribbon forming, then stops before
// the envelope would arrive (ribbon done at 3.2, envelope from 6.4)
const LOCKED_BLOOM_T = 3.3;
const FLOWER_NAMES = {
  lily: 'lily',
  poinsettia: 'poinsettia',
  peony: 'peony',
  cosmos: 'cosmos',
  chrysanthemum: 'chrysanthemum',
  narcissus: 'narcissus',
  carnation: 'carnation',
  violet: 'violet',
  daisy: 'daisy',
  'lily-of-the-valley': 'lily of the valley',
  rose: 'rose',
  larkspur: 'larkspur',
  poppy: 'poppy',
};
const SWITCH_FADE_MS = 260;
// ?preview=1 works only on local dev/loopback hosts; deployed hosts unlock via secret trigger
let isPreviewMode = (urlParams.get('preview') === '1' && (Boolean(import.meta.env && import.meta.env.DEV) || isLocalHost)) || readSessionPreview();
let garden = buildGarden(gardenConfig);
const store = loadStore();
saveStore();
let activeBouquetIndex = pickLandingIndex(urlParams.get('bouquet'));
let config = garden[activeBouquetIndex];
// found lily messages per bouquet, kept across visits
const foundByBouquet = new Map(
  Object.entries(store.found).map(([id, list]) => [id, new Set(list)])
);

// ---------------------------------------------------------------------------
// What the garden remembers between visits: found whispers, bouquets seen,
// hearts sent. Losing it (private mode, cleared storage) only loses progress.
// ---------------------------------------------------------------------------
function loadStore() {
  // a first visit takes what's open now as already seen, so "new" only ever
  // marks a bouquet that opened since she was last here
  const empty = {
    found: {},
    seen: garden.filter((b) => isBouquetOpen(b)).map((b) => b.id),
    hearts: [],
  };
  try {
    const parsed = JSON.parse(window.localStorage.getItem(GARDEN_STORE_KEY) || 'null');
    if (!parsed || typeof parsed !== 'object') {
      return empty;
    }
    const found = {};
    if (parsed.found && typeof parsed.found === 'object') {
      Object.entries(parsed.found).forEach(([id, list]) => {
        if (Array.isArray(list)) {
          found[id] = list.filter((n) => Number.isInteger(n) && n >= 0 && n < LILY_COUNT);
        }
      });
    }
    return {
      found,
      seen: Array.isArray(parsed.seen) ? parsed.seen.filter((x) => typeof x === 'string') : [],
      hearts: Array.isArray(parsed.hearts) ? parsed.hearts.filter((x) => typeof x === 'string') : [],
    };
  } catch {
    return empty;
  }
}

function saveStore() {
  // previews and link-preview captures leave her progress alone
  if (isOgMode || isPreviewMode) {
    return;
  }
  try {
    window.localStorage.setItem(GARDEN_STORE_KEY, JSON.stringify(store));
  } catch {
    // storage may be full or blocked
  }
}

function rememberFound(id, set) {
  if (isOgMode || isPreviewMode) {
    return;
  }
  foundByBouquet.set(id, new Set(set));
  store.found[id] = Array.from(set).sort();
  saveStore();
}

function isSeen(bouquet) {
  return store.seen.includes(bouquet.id);
}

function markSeen(bouquet) {
  if (!bouquet || isSeen(bouquet) || !isBouquetOpen(bouquet) || isOgMode || isPreviewMode) {
    return;
  }
  store.seen.push(bouquet.id);
  saveStore();
}

// an open bouquet she hasn't looked at yet
function isNewBouquet(bouquet) {
  return Boolean(bouquet) && isBouquetOpen(bouquet) && !isSeen(bouquet);
}

// opens at midnight on its date by the viewer's own clock and stays open after
function isBouquetOpen(bouquet) {
  return isPreviewMode || isOpenAt(bouquet, Date.now());
}

// "January 4", with the year when it isn't this year
function formatOpensOn(bouquet) {
  const opens = parseDate(bouquet && bouquet.opensOn);
  if (!opens) {
    return bouquet && bouquet.opensOn ? 'soon' : '';
  }
  const options = { month: 'long', day: 'numeric' };
  if (opens.getFullYear() !== new Date().getFullYear()) {
    options.year = 'numeric';
  }
  return opens.toLocaleDateString('en-US', options);
}

// "tomorrow", "in 5 days", or '' once it's open
function formatCountdown(bouquet) {
  const opens = parseDate(bouquet && bouquet.opensOn);
  if (!opens || isBouquetOpen(bouquet)) {
    return '';
  }
  const days = daysBetween(new Date(), opens);
  if (days <= 1) {
    return 'tomorrow';
  }
  return `in ${days} days`;
}

// "Opens January 4, in 15 days"
function formatLockedLine(bouquet) {
  const date = formatOpensOn(bouquet);
  const countdown = formatCountdown(bouquet);
  return countdown ? `Opens ${date}, ${countdown}` : `Opens ${date}`;
}

// ?bouquet=<id> if given, else the most recent open bouquet, else the first one
function pickLandingIndex(requestedId) {
  if (requestedId) {
    const requested = garden.findIndex((b) => b.id === requestedId);
    if (requested >= 0) {
      return requested;
    }
  }
  let index = 0;
  for (let i = 0; i < garden.length; i += 1) {
    if (isBouquetOpen(garden[i])) {
      index = i;
    }
  }
  return index;
}

function isActiveLocked() {
  return !isBouquetOpen(config);
}

// the flower a bouquet draws; a locked bouquet is an empty wrap until its day
function bouquetFlower(bouquet) {
  if (!isBouquetOpen(bouquet)) {
    return 'none';
  }
  const flower = bouquet && bouquet.flower;
  return flower === 'none' || FLOWER_NAMES[flower] ? flower : 'lily';
}

// the bouquet's configured flower regardless of lock state (used for shadowed preview silhouettes)
function rawBouquetFlower(bouquet) {
  const flower = bouquet && bouquet.flower;
  return flower === 'none' || FLOWER_NAMES[flower] ? flower : 'lily';
}

// wrap colors follow the occasion, so a locked bouquet keeps its own paper
function bouquetPalette(bouquet) {
  return (bouquet && bouquet.palette) || DEFAULT_PALETTE[bouquet && bouquet.flower] || DEFAULT_PALETTE.lily;
}

// locked bouquets show the full shadowed silhouette right away, matching the grid tile
function bloomEnd() {
  return BLOOM_DURATION;
}

// DOM references
const introOverlay = document.getElementById('intro-overlay');
const introEyebrow = document.getElementById('intro-eyebrow');
const introTitle = document.getElementById('intro-title');
const introNote = document.getElementById('intro-note');
const introMeta = document.getElementById('intro-meta');
const startBloomBtn = document.getElementById('start-bloom-btn');

const bouquetStage = document.querySelector('.bouquet-stage');
const heroHeader = document.querySelector('.hero-header');
const bottomBar = document.querySelector('.bottom-bar');

const heroTitle = document.getElementById('hero-title');
const backToStartBtn = document.getElementById('back-to-start-btn');
const prevBouquetBtn = document.getElementById('prev-bouquet-btn');
const nextBouquetBtn = document.getElementById('next-bouquet-btn');
const gardenGridBtn = document.getElementById('garden-grid-btn');
const gardenGrid = document.getElementById('garden-grid');
const gardenGridList = document.getElementById('garden-grid-list');
const gardenGridCloseBtn = document.getElementById('garden-grid-close-btn');

const bouquetCanvas = document.getElementById('bouquet-canvas');
const bloomWhisper = document.getElementById('bloom-whisper');
const whisperButtons = document.getElementById('whisper-buttons');
const whisperProgress = document.getElementById('whisper-progress');
const whisperDots = whisperProgress
  ? Array.from(whisperProgress.querySelectorAll('.whisper-dot'))
  : [];
const bloomCaption = document.getElementById('bloom-caption');
const turnHint = document.getElementById('turn-hint');
const bloomAgainBtn = document.getElementById('bloom-again-btn');
const openLetterBtn = document.getElementById('open-letter-btn');

const letterBackdrop = document.getElementById('letter-backdrop');
const letterModal = document.getElementById('letter-modal');
const letterOccasion = document.getElementById('letter-occasion');
const letterDate = document.getElementById('letter-date');
const letterCloseBtn = document.getElementById('letter-close-btn');
const letterFrameTop = document.getElementById('letter-frame-top');
const letterGreeting = document.getElementById('letter-greeting');
const letterPhotoWrap = document.getElementById('letter-photo-wrap');
const letterPhoto = document.getElementById('letter-photo');
const letterPhotoCaption = document.getElementById('letter-photo-caption');
const letterBody = document.getElementById('letter-body');
const letterClosing = document.getElementById('letter-closing');
const letterSignature = document.getElementById('letter-signature');
const letterPostscript = document.getElementById('letter-postscript');
const letterFrameBottom = document.getElementById('letter-frame-bottom');
const letterNav = document.getElementById('letter-nav');
const letterPrevBtn = document.getElementById('letter-prev-btn');
const letterCounter = document.getElementById('letter-counter');
const letterNextBtn = document.getElementById('letter-next-btn');
const letterActions = document.getElementById('letter-actions');
const letterReplyBtn = document.getElementById('letter-reply-btn');
const letterPrintBtn = document.getElementById('letter-print-btn');

const musicDock = document.getElementById('music-dock');
const musicToggleBtn = document.getElementById('music-toggle-btn');
const musicTrackLabel = document.getElementById('music-track-label');
const musicPanel = document.getElementById('music-panel');
const musicEmbedSlot = document.getElementById('music-embed-slot');
const musicOpenLink = document.getElementById('music-open-link');

const secretPreviewBtn = document.getElementById('secret-preview-btn');
const adminBar = document.getElementById('admin-bar');
const adminOpenBtn = document.getElementById('admin-open-btn');
const previewExitBtn = document.getElementById('preview-exit-btn');
const passphraseBackdrop = document.getElementById('passphrase-backdrop');
const passphraseModal = document.getElementById('passphrase-modal');
const passphraseEyebrow = document.getElementById('passphrase-eyebrow');
const passphraseTitle = document.getElementById('passphrase-title');
const passphraseNote = document.getElementById('passphrase-note');
const passphraseForm = document.getElementById('passphrase-form');
const passphraseInput = document.getElementById('passphrase-input');
const passphraseToggleBtn = document.getElementById('passphrase-toggle-btn');
const passphraseError = document.getElementById('passphrase-error');
const passphraseCancelBtn = document.getElementById('passphrase-cancel-btn');
const passphraseSubmitBtn = document.getElementById('passphrase-submit-btn');

// Animation & interaction state
let model = null;
let renderer = null;
let rafId = null;
let renderFrameCount = 0;
let lastFrameTime = performance.now();
let resizePending = false;

// the intro always waits for a tap and reduced motion only skips the bloom animation after it
let introDismissed = isOgMode || isAutoplayMode;
let bloomStarted = introDismissed;
let bloomTime = (isOgMode || (introDismissed && prefersReducedMotion())) ? bloomEnd() : 0;
let explicitBloomReplay = false;
let elapsedTime = 0;

let parallaxX = 0;
let parallaxY = 0;
let targetParallaxX = 0;
let targetParallaxY = 0;
let pointerParallaxActive = false;

// Breeze spring for fast drags
let breezeX = 0;
let breezeY = 0;
let breezeVx = 0;
let breezeVy = 0;
let isPointerDown = false;
let lastSwipeRippleTime = 0;

// 360 turn state rotationY is unbounded
let rotationY = 0;
let rotationX = 0;
let spinVelocity = 0;
let idleMs = 0;
let autoBlend = 0;
let isDragging = false;
let dragStart = null;
let lastDragMove = null;
let frontTween = null;
let hasTurned = readTurnHintSeen();

// zoom and pan pan is a fraction of the screen away from the default center
let zoom = 1;
let panX = 0;
let panY = 0;
let zoomTarget = 1;
let panTargetX = 0;
let panTargetY = 0;
const activePointers = new Map();
let pinch = null;

// butterflies fly in once the bloom finishes and can be startled by a tap
let butterflyPresence = 0;
const butterflyStartleAge = new Float32Array(BUTTERFLY_COUNT).fill(-1);
const butterflyStartleCount = new Int32Array(BUTTERFLY_COUNT);

let envelopeOpen = 0;
let letterRise = 0;
const activeTweens = {
  envelopeOpen: null,
  letterRise: null,
};

let isAnimating = false;
let isLetterOpen = false;
let hasOpenedLetter = false;
let lastTriggerType = null; // 'envelope' | 'button'
let currentNoteIndex = 0;
let lineTimers = [];
let whisperTimer = null;
let celebrationTimer = null;
let celebrationRippleTimers = [];
let celebrationTriggered = false;
const discoveredLilies = new Set();

let embedMounted = false;
let currentEmbed = null; // { music, embedInfo } for the active bouquet's song
let switchTimer = null;
let lastPointerDown = null;
let introHideTimer = null;
let lastLockedState = null;
let unlockTimer = null;
let lastActivityAt = performance.now();
let isResting = false;
let autoTurned = 0; // radians the showcase turn has covered since the last touch

// Vault encryption and secret preview state
const SEALED_FIELDS = ['letter', 'bloomWhispers', 'budWhisper', 'allWhispersFound', 'music'];
let vaultKey = null;
const decryptedIds = new Set();
let decryptedReplyEndpoint = null;
let vaultInitDone = false;
let unlockBusy = false;
let passphraseState = null; // { mode: 'vault' | 'preview', onSuccess, lastFocus }
let secretTapTimes = [];

function hasEncryption() {
  const enc = gardenConfig.encryption;
  return Boolean(
    enc &&
    typeof enc === 'object' &&
    typeof enc.salt === 'string' &&
    enc.salt &&
    typeof enc.check === 'string' &&
    enc.check
  );
}

function isBouquetSealed(bouquet) {
  return Boolean(
    bouquet &&
    typeof bouquet.sealed === 'string' &&
    bouquet.sealed &&
    !decryptedIds.has(bouquet.id)
  );
}

async function decryptBouquet(bouquet) {
  if (!vaultKey || !isBouquetSealed(bouquet)) {
    return false;
  }
  try {
    const payload = await unsealJson(bouquet.sealed, vaultKey, bouquet.id);
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      throw new Error('Decrypted payload is not an object');
    }
    for (let i = 0; i < SEALED_FIELDS.length; i += 1) {
      const field = SEALED_FIELDS[i];
      if (Object.prototype.hasOwnProperty.call(payload, field) && payload[field] !== undefined) {
        bouquet[field] = payload[field];
      }
    }
    decryptedIds.add(bouquet.id);
    return true;
  } catch (err) {
    console.warn(`Failed to decrypt bouquet "${bouquet.id}":`, err);
    return false;
  }
}

async function decryptOpenBouquets() {
  if (!vaultKey) {
    return false;
  }
  let changed = false;
  if (
    gardenConfig.reply &&
    typeof gardenConfig.reply.sealed === 'string' &&
    gardenConfig.reply.sealed &&
    !decryptedReplyEndpoint
  ) {
    try {
      const endpoint = await unsealJson(gardenConfig.reply.sealed, vaultKey, '__reply__');
      if (typeof endpoint === 'string' && /^https:\/\//i.test(endpoint.trim())) {
        decryptedReplyEndpoint = endpoint.trim();
        changed = true;
      }
    } catch (err) {
      console.warn('Failed to decrypt reply endpoint:', err);
    }
  }
  for (let i = 0; i < garden.length; i += 1) {
    const b = garden[i];
    if (isBouquetOpen(b) && isBouquetSealed(b)) {
      if (await decryptBouquet(b)) {
        changed = true;
      }
    }
  }
  return changed;
}

function readSavedVaultKey() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(VAULT_KEY_STORAGE) || 'null');
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      typeof parsed.salt !== 'string' ||
      typeof parsed.key !== 'string'
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

async function saveVaultKey(key) {
  if (isPreviewMode || isOgMode || !hasEncryption() || !key) {
    return;
  }
  try {
    const exported = await exportVaultKey(key);
    window.localStorage.setItem(
      VAULT_KEY_STORAGE,
      JSON.stringify({ salt: gardenConfig.encryption.salt, key: exported })
    );
  } catch {
    // storage may be full or blocked
  }
}

function clearSavedVaultKey() {
  try {
    window.localStorage.removeItem(VAULT_KEY_STORAGE);
  } catch {
    // storage may be blocked
  }
}

function updateGridLockButton() {
  const lockBtn = document.getElementById('garden-lock-btn');
  if (lockBtn) {
    lockBtn.hidden = !(hasEncryption() && Boolean(vaultKey) && !isPreviewMode);
  }
}

async function restoreSavedVaultKey() {
  try {
    if (!hasEncryption()) {
      return;
    }
    const saved = readSavedVaultKey();
    if (!saved) {
      return;
    }
    if (saved.salt !== gardenConfig.encryption.salt) {
      clearSavedVaultKey();
      return;
    }
    const key = await importVaultKey(saved.key);
    const valid = await verifyVaultKey(gardenConfig.encryption, key);
    if (!valid) {
      clearSavedVaultKey();
      return;
    }
    if (vaultKey) {
      return;
    }
    vaultKey = key;
    await decryptOpenBouquets();
    applyBouquetCopy();
    updateWhisperProgress();
    updateBloomCaption();
    updateTurnHint();
    updateGridLockButton();
  } catch {
    clearSavedVaultKey();
  } finally {
    vaultInitDone = true;
  }
}

let adminEditor = null;
let adminEditorPromise = null;

function isAdminEditorOpen() {
  return Boolean(adminEditor && adminEditor.isOpen());
}

async function reloadGardenFromConfig(nextConfig, { selectId = null, nextVaultKey = null, nextReplyEndpoint = null } = {}) {
  gardenConfig = nextConfig;
  window.BOUQUET_CONFIG = nextConfig;
  decryptedIds.clear();
  if (nextVaultKey) {
    vaultKey = nextVaultKey;
  }
  if (typeof nextReplyEndpoint === 'string') {
    decryptedReplyEndpoint = nextReplyEndpoint || null;
  }
  garden = buildGarden(gardenConfig);
  gardenTileEls = [];
  if (gardenGridList) {
    gardenGridList.innerHTML = '';
  }

  const desiredId = selectId || (config && config.id);
  const idx = desiredId ? garden.findIndex((b) => b.id === desiredId) : -1;
  activeBouquetIndex = idx >= 0 ? idx : clamp(activeBouquetIndex, 0, Math.max(0, garden.length - 1));
  config = garden[activeBouquetIndex];

  if (vaultKey) {
    await decryptOpenBouquets();
  }
  applyBouquetCopy();
  updateWhisperProgress();
  updateBloomCaption();
  updateTurnHint();
  updateIntroMeta();
  updateGridLockButton();
  if (introDismissed) {
    bloomTime = bloomEnd();
    renderCurrentFrame();
  }
}

async function getAdminEditor() {
  if (adminEditor) {
    return adminEditor;
  }
  if (!adminEditorPromise) {
    adminEditorPromise = import('./adminEditor.js').then(({ createAdminEditor }) => {
      adminEditor = createAdminEditor({
        getConfig: () => gardenConfig,
        getVaultKey: () => vaultKey,
        getDecryptedReplyEndpoint: () => decryptedReplyEndpoint,
        getActiveBouquetId: () => (config ? config.id : null),
        onVaultKeyUnlocked: async (key) => {
          vaultKey = key;
          await decryptOpenBouquets();
          applyBouquetCopy();
          updateWhisperProgress();
          updateBloomCaption();
          updateTurnHint();
          updateGridLockButton();
        },
        onApplyPreview: (previewCfg, targetId) => {
          reloadGardenFromConfig(previewCfg, { selectId: targetId });
        },
        onPublished: async (encryptedCfg, { vaultKey: nextKey, selectId, replyEndpoint }) => {
          await reloadGardenFromConfig(encryptedCfg, {
            selectId,
            nextVaultKey: nextKey,
            nextReplyEndpoint: replyEndpoint,
          });
        },
        onOpenChange: (open) => {
          setBackgroundInert(open || isLetterOpen || isGardenGridOpen || !introDismissed || Boolean(passphraseState));
          if (open) {
            stopLoop();
          } else if (introDismissed && !isLetterOpen && !isGardenGridOpen) {
            startLoop();
          }
        },
      });
      return adminEditor;
    }).catch((err) => {
      // forget the failed load so the next click tries again
      adminEditorPromise = null;
      throw err;
    });
  }
  return adminEditorPromise;
}

function canOpenAdminEditor() {
  return isPreviewMode && introDismissed && !isLetterOpen && !isAnimating && !isGardenGridOpen && !passphraseState;
}

let adminOpenLabel = null;
let adminOpening = false;

// loads the editor on first use; a failed load says so on the button
async function openAdminEditor() {
  if (adminOpening || !canOpenAdminEditor()) {
    return;
  }
  adminOpening = true;
  if (adminOpenBtn) {
    adminOpenLabel = adminOpenLabel || adminOpenBtn.textContent;
    adminOpenBtn.textContent = adminOpenLabel;
  }
  try {
    const editor = await getAdminEditor();
    // a letter may have opened, or preview ended, while it was loading
    if (canOpenAdminEditor()) {
      await editor.open();
    }
  } catch (err) {
    console.error('The letter editor could not open', err);
    if (adminOpenBtn) {
      adminOpenBtn.textContent = 'Couldn’t load. Try again';
    }
  } finally {
    adminOpening = false;
  }
}

function updatePreviewControls() {
  document.body.classList.toggle('is-preview-mode', isPreviewMode);
  if (secretPreviewBtn) {
    secretPreviewBtn.hidden = !introDismissed || isOgMode || isPreviewMode;
  }
  if (adminBar) {
    adminBar.hidden = !introDismissed || isOgMode || !isPreviewMode;
  }
}

async function enterPreviewMode({ openEditor = false } = {}) {
  isPreviewMode = true;
  writeSessionPreview(true);
  updatePreviewControls();
  if (vaultKey) {
    await decryptOpenBouquets();
  }
  updateGridLockButton();
  refreshLockState();
  if (openEditor) {
    await openAdminEditor();
  }
}

function forceCloseLetter() {
  clearLineTimers();
  if (activeTweens.envelopeOpen) {
    clearTimeout(activeTweens.envelopeOpen.fallbackTimer);
    const resolve = activeTweens.envelopeOpen.resolve;
    activeTweens.envelopeOpen = null;
    resolve();
  }
  if (activeTweens.letterRise) {
    clearTimeout(activeTweens.letterRise.fallbackTimer);
    const resolve = activeTweens.letterRise.resolve;
    activeTweens.letterRise = null;
    resolve();
  }
  if (letterModal) {
    letterModal.classList.remove('is-open', 'is-closing');
  }
  if (letterBackdrop) {
    letterBackdrop.classList.remove('is-closing');
    letterBackdrop.hidden = true;
  }
  letterRise = 0;
  envelopeOpen = 0;
  isLetterOpen = false;
  isAnimating = false;
  setBackgroundInert(isGardenGridOpen || !introDismissed || Boolean(passphraseState) || isAdminEditorOpen());
  updateWhisperProgress();
  updateTurnHint();
}

function exitPreviewMode() {
  if (adminEditor && adminEditor.isOpen()) {
    adminEditor.close({ restoreFocus: false });
  }
  isPreviewMode = false;
  writeSessionPreview(false);
  updatePreviewControls();
  if (isLetterOpen && !isOpenAt(config, Date.now())) {
    forceCloseLetter();
  }
  const maxIdx = maxNavIndex();
  if (activeBouquetIndex > maxIdx) {
    setActiveBouquet(maxIdx);
    if (introDismissed) {
      bloomTime = bloomEnd();
      renderCurrentFrame();
    }
  }
  updateGridLockButton();
  refreshLockState();
}

function openPassphraseModal(mode, onSuccess = null) {
  if (!passphraseBackdrop || !passphraseModal || !passphraseInput) {
    return;
  }
  const lastFocus = passphraseState ? passphraseState.lastFocus : document.activeElement;
  passphraseState = { mode, onSuccess, lastFocus };
  unlockBusy = false;

  const isPreviewPrompt = mode === 'preview';
  if (passphraseEyebrow) {
    passphraseEyebrow.textContent = isPreviewPrompt ? 'Owner admin' : 'Sealed for you';
  }
  if (passphraseTitle) {
    passphraseTitle.textContent = isPreviewPrompt ? 'Enter admin passphrase' : 'Enter your passphrase';
  }
  if (passphraseNote) {
    passphraseNote.textContent = isPreviewPrompt
      ? 'Opens the encrypted letter editor and previews upcoming bouquets in this tab.'
      : (isPreviewMode
        ? 'Only kept for this tab while in admin mode.'
        : 'Your device will remember it after this.');
  }
  passphraseInput.value = '';
  passphraseInput.type = 'password';
  passphraseInput.placeholder = 'Passphrase';
  if (passphraseToggleBtn) {
    passphraseToggleBtn.setAttribute('aria-pressed', 'false');
    passphraseToggleBtn.setAttribute('aria-label', 'Show passphrase');
    passphraseToggleBtn.textContent = 'Show';
  }
  if (passphraseError) {
    passphraseError.textContent = '';
  }
  if (passphraseSubmitBtn) {
    passphraseSubmitBtn.disabled = false;
    passphraseSubmitBtn.textContent = 'Unlock';
  }

  passphraseBackdrop.hidden = false;
  setBackgroundInert(true);
  try {
    passphraseInput.focus({ preventScroll: true });
  } catch {
    passphraseInput.focus();
  }
}

function closePassphraseModal({ restoreFocus = true } = {}) {
  if (!passphraseBackdrop) {
    return;
  }
  const prev = passphraseState;
  passphraseState = null;
  unlockBusy = false;
  passphraseBackdrop.hidden = true;
  if (passphraseInput) {
    passphraseInput.value = '';
    passphraseInput.type = 'password';
  }
  if (passphraseToggleBtn) {
    passphraseToggleBtn.setAttribute('aria-pressed', 'false');
    passphraseToggleBtn.setAttribute('aria-label', 'Show passphrase');
    passphraseToggleBtn.textContent = 'Show';
  }
  if (passphraseError) {
    passphraseError.textContent = '';
  }
  if (passphraseSubmitBtn) {
    passphraseSubmitBtn.disabled = false;
  }
  setBackgroundInert(isLetterOpen || isGardenGridOpen || !introDismissed);
  if (restoreFocus && prev && prev.lastFocus && typeof prev.lastFocus.focus === 'function') {
    const target = prev.lastFocus;
    if (
      document.contains(target) &&
      !target.closest('[hidden]') &&
      !target.inert &&
      target.getAttribute('aria-hidden') !== 'true'
    ) {
      try {
        target.focus({ preventScroll: true });
      } catch {
        target.focus();
      }
      return;
    }
    focusCanvas();
  }
}

async function handlePassphraseSubmit(e) {
  e.preventDefault();
  if (!passphraseState || unlockBusy || !passphraseInput) {
    return;
  }
  const { mode, onSuccess } = passphraseState;
  const val = passphraseInput.value;
  if (!val) {
    return;
  }
  unlockBusy = true;
  if (passphraseError) {
    passphraseError.textContent = '';
  }
  if (passphraseSubmitBtn) {
    passphraseSubmitBtn.disabled = true;
    passphraseSubmitBtn.textContent = 'Checking…';
  }

  try {
    if (mode === 'preview') {
      const ok = await verifyPreviewPassphrase(val);
      if (!passphraseState) {
        return;
      }
      if (!ok) {
        if (passphraseError) {
          passphraseError.textContent = 'That passphrase did not match.';
        }
        if (passphraseSubmitBtn) {
          passphraseSubmitBtn.disabled = false;
          passphraseSubmitBtn.textContent = 'Preview';
        }
        passphraseInput.focus();
        passphraseInput.select();
        unlockBusy = false;
        return;
      }
      closePassphraseModal({ restoreFocus: false });
      await enterPreviewMode({ openEditor: true });
      return;
    }

    if (!hasEncryption()) {
      if (passphraseError) {
        passphraseError.textContent = 'Encryption is not configured.';
      }
      if (passphraseSubmitBtn) {
        passphraseSubmitBtn.disabled = false;
        passphraseSubmitBtn.textContent = 'Unlock';
      }
      unlockBusy = false;
      return;
    }

    const key = await deriveVaultKey(
      val,
      gardenConfig.encryption.salt,
      gardenConfig.encryption.iterations
    );
    const valid = await verifyVaultKey(gardenConfig.encryption, key);
    if (!passphraseState) {
      return;
    }
    if (!valid) {
      if (passphraseError) {
        passphraseError.textContent = 'That passphrase did not match.';
      }
      if (passphraseSubmitBtn) {
        passphraseSubmitBtn.disabled = false;
        passphraseSubmitBtn.textContent = 'Unlock';
      }
      passphraseInput.focus();
      passphraseInput.select();
      unlockBusy = false;
      return;
    }

    vaultKey = key;
    await saveVaultKey(key);
    await decryptOpenBouquets();
    applyBouquetCopy();
    updateWhisperProgress();
    updateBloomCaption();
    updateTurnHint();
    updateGridLockButton();

    const cb = onSuccess;
    closePassphraseModal({ restoreFocus: !cb });
    if (typeof cb === 'function') {
      cb();
    }
  } catch (err) {
    console.warn('Passphrase check failed:', err);
    if (passphraseState) {
      if (passphraseError) {
        passphraseError.textContent = 'Could not check that passphrase. Please try again.';
      }
      if (passphraseSubmitBtn) {
        passphraseSubmitBtn.disabled = false;
        passphraseSubmitBtn.textContent = mode === 'preview' ? 'Preview' : 'Unlock';
      }
      unlockBusy = false;
    }
  }
}

function wait(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function readTurnHintSeen() {
  try {
    return window.localStorage.getItem(TURN_HINT_KEY) === '1';
  } catch {
    return false;
  }
}

function formatRecipientTitle() {
  const recipient = (config.recipient || '').trim();
  if (recipient) {
    return /^for\s+/i.test(recipient) ? recipient : `For ${recipient}`;
  }
  return 'For You';
}

// the letter as a list of pages each page a list of paragraphs
// accepts pages as arrays or as objects with paragraphs and falls back to a single paragraphs page
function getLetterPages() {
  const letter = config.letter || {};
  const raw = Array.isArray(letter.pages) && letter.pages.length > 0
    ? letter.pages
    : [letter.paragraphs || []];
  const pages = [];
  for (let i = 0; i < raw.length; i += 1) {
    const page = raw[i];
    const paragraphs = Array.isArray(page)
      ? page
      : (page && Array.isArray(page.paragraphs) ? page.paragraphs : []);
    pages.push({
      paragraphs: paragraphs.filter((p) => typeof p === 'string' && p.trim()),
      photo: page && !Array.isArray(page) ? page.photo : undefined,
    });
  }
  return pages.length ? pages : [{ paragraphs: [] }];
}

// ---------------------------------------------------------------------------
// 1. Page text, intro and letter content
// ---------------------------------------------------------------------------
function renderNote(index, immediateReveal = false) {
  const letter = config.letter || {};
  const pages = getLetterPages();
  const total = pages.length;
  currentNoteIndex = clamp(index, 0, total - 1);
  const page = pages[currentNoteIndex];
  const isFirst = currentNoteIndex === 0;
  const isLast = currentNoteIndex === total - 1;

  if (letterOccasion) {
    letterOccasion.textContent = letter.occasion !== undefined ? letter.occasion : (config.occasion || '');
  }
  if (letterDate) {
    letterDate.textContent = letter.date || '';
  }
  // greeting opens page one
  if (letterGreeting) {
    letterGreeting.textContent = isFirst ? (letter.greeting || '') : '';
    letterGreeting.hidden = !isFirst || !letter.greeting;
  }

  // the photo sits on page one unless a page brings its own
  if (letterPhotoWrap && letterPhoto && letterPhotoCaption) {
    const photo = page.photo || (isFirst ? letter.photo : null) || {};
    const src = typeof photo.src === 'string' ? photo.src.trim() : '';
    if (src) {
      letterPhoto.src = src;
      letterPhoto.alt = photo.caption || 'Keepsake memory';
      letterPhotoCaption.textContent = photo.caption || '';
      letterPhotoWrap.hidden = false;
    } else {
      letterPhotoWrap.hidden = true;
      letterPhoto.removeAttribute('src');
      letterPhoto.alt = '';
      letterPhotoCaption.textContent = '';
    }
  }

  // closing signature and postscript end the last page
  if (letterClosing) {
    letterClosing.textContent = isLast ? (letter.closing || '') : '';
    letterClosing.hidden = !isLast;
  }
  if (letterSignature) {
    letterSignature.textContent = isLast ? (letter.signature || config.sender || '') : '';
    letterSignature.hidden = !isLast;
  }
  if (letterPostscript) {
    letterPostscript.textContent = isLast ? (letter.postscript || '') : '';
    letterPostscript.hidden = !isLast || !letter.postscript;
  }

  if (letterActions) {
    letterActions.hidden = !isLast;
  }

  if (letterNav && letterCounter) {
    if (total > 1) {
      letterNav.hidden = false;
      letterCounter.textContent = `Page ${currentNoteIndex + 1} of ${total}`;
      if (letterPrevBtn) {
        letterPrevBtn.disabled = isFirst;
      }
      if (letterNextBtn) {
        letterNextBtn.disabled = isLast;
      }
    } else {
      letterNav.hidden = true;
      letterCounter.textContent = '';
    }
  }

  if (letterBody) {
    letterBody.replaceChildren();
    const paragraphs = page.paragraphs;
    const frag = document.createDocumentFragment();
    for (let i = 0; i < paragraphs.length; i += 1) {
      const p = document.createElement('p');
      p.className = 'letter-line';
      if (immediateReveal) {
        p.classList.add('is-visible');
      }
      p.textContent = paragraphs[i];
      frag.appendChild(p);
    }
    letterBody.appendChild(frag);
  }
}

// turn the letter by one page and replay the line reveal
function turnLetterPage(delta) {
  const total = getLetterPages().length;
  const next = clamp(currentNoteIndex + delta, 0, total - 1);
  if (next === currentNoteIndex) {
    return;
  }
  const reduced = prefersReducedMotion();
  renderNote(next, reduced);
  if (!reduced) {
    revealLinesStaggered();
  }
  if (letterModal) {
    letterModal.scrollTop = 0;
  }
  // keep keyboard focus on a usable button when one end disables
  const active = document.activeElement;
  if (active && active.disabled) {
    const other = active === letterNextBtn ? letterPrevBtn : letterNextBtn;
    if (other && !other.disabled) {
      other.focus();
    } else if (letterCloseBtn) {
      letterCloseBtn.focus();
    }
  }
}

// Under "Tap to bloom": days since the first day, and what opens next.
// Recomputed whenever the start page shows, so it's right after midnight too.
function updateIntroMeta() {
  if (!introMeta) {
    return;
  }
  const parts = [];
  const since = parseDate(gardenConfig.monthsaries && gardenConfig.monthsaries.since);
  if (since) {
    const days = daysBetween(since, new Date());
    if (days > 0) {
      parts.push(`${days.toLocaleString('en-US')} ${days === 1 ? 'day' : 'days'} together`);
    }
  }
  const next = garden.find((b) => !isBouquetOpen(b) && parseDate(b.opensOn));
  if (next) {
    parts.push(`${next.occasion || 'The next bouquet'} opens ${formatCountdown(next)}`);
  }
  introMeta.replaceChildren(...parts.map((text) => {
    const line = document.createElement('span');
    line.textContent = text;
    return line;
  }));
  introMeta.hidden = parts.length === 0;
}

function initCopy() {
  if (config.pageTitle) {
    document.title = config.pageTitle;
  }

  const titleText = formatRecipientTitle();
  if (heroTitle) {
    heroTitle.textContent = config.heading || titleText;
  }

  if (introEyebrow && config.headerEyebrow) {
    introEyebrow.textContent = config.headerEyebrow;
  }
  if (introTitle) {
    introTitle.textContent = titleText;
  }
  if (introNote && config.headerSubtitle) {
    introNote.textContent = config.headerSubtitle;
  }
  updateIntroMeta();

  const frame = DEFAULT_LETTER_FRAME;
  if (letterFrameTop && frame.top) {
    letterFrameTop.textContent = frame.top;
  }
  if (letterFrameBottom && frame.bottom) {
    letterFrameBottom.textContent = frame.bottom;
  }

  renderNote(0, false);
}

// ---------------------------------------------------------------------------
// 2. Intro overlay, modal focus handling and bloom caption
// ---------------------------------------------------------------------------
function setBackgroundInert(inert) {
  const targets = [
    bouquetStage,
    heroHeader,
    bottomBar,
    musicDock,
    bloomWhisper,
    whisperProgress,
    bloomCaption,
    turnHint,
    whisperButtons,
    backToStartBtn,
    gardenGridBtn,
    secretPreviewBtn,
    adminBar,
    prevBouquetBtn,
    nextBouquetBtn,
  ];
  const value = Boolean(inert);
  for (let i = 0; i < targets.length; i += 1) {
    const el = targets[i];
    if (el && 'inert' in el) {
      el.inert = value;
    }
  }
}

function getFocusableElements(container) {
  if (!container) {
    return [];
  }
  return Array.from(
    container.querySelectorAll(
      'button:not([disabled]):not([hidden]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
  ).filter((el) => !el.closest('[hidden]') && el.getClientRects().length > 0);
}

function trapFocus(container, event) {
  if (!container || !event || event.key !== 'Tab') {
    return;
  }
  const focusables = getFocusableElements(container);
  if (!focusables.length) {
    event.preventDefault();
    return;
  }
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  const active = document.activeElement;
  if (event.shiftKey) {
    if (active === first || !container.contains(active)) {
      event.preventDefault();
      last.focus();
    }
  } else if (active === last || !container.contains(active)) {
    event.preventDefault();
    first.focus();
  }
}

function updateWhisperProgress() {
  if (!whisperProgress) {
    return;
  }
  const count = discoveredLilies.size;
  const shouldShow = count > 0 && !isOgMode && introDismissed && !isLetterOpen;
  whisperProgress.classList.toggle('is-visible', shouldShow);
  whisperProgress.setAttribute('aria-hidden', shouldShow ? 'false' : 'true');
  const isComplete = count >= LILY_COUNT;
  for (let i = 0; i < whisperDots.length; i += 1) {
    const dot = whisperDots[i];
    const dotIndex = Number(dot.dataset.dot);
    const found = Number.isFinite(dotIndex) ? discoveredLilies.has(dotIndex) : i < count;
    dot.classList.toggle('is-found', found);
    dot.classList.toggle('is-complete', isComplete && found);
  }
}

function updateBloomCaption() {
  if (!bloomCaption) {
    return;
  }

  if (isActiveLocked()) {
    const lockedText = formatLockedLine(config);
    if (bloomCaption.textContent !== lockedText) {
      bloomCaption.textContent = lockedText;
    }
    const whisperShowing = Boolean(bloomWhisper && bloomWhisper.classList.contains('is-visible'));
    bloomCaption.classList.toggle('is-visible', introDismissed && !isOgMode && !whisperShowing);
    return;
  }

  if (
    isOgMode ||
    !introDismissed ||
    !bloomStarted ||
    prefersReducedMotion() ||
    isLetterOpen ||
    hasOpenedLetter ||
    discoveredLilies.size > 0 ||
    (bloomWhisper && bloomWhisper.classList.contains('is-visible'))
  ) {
    bloomCaption.classList.remove('is-visible');
    return;
  }

  const flowerName = FLOWER_NAMES[bouquetFlower(config)];
  const doneText = flowerName ? `Tap a ${flowerName}, or open the letter` : 'Open the letter';
  const nextText = bloomTime < 7.6
    ? (flowerName ? 'Growing something for you…' : 'Wrapping something for you…')
    : doneText;

  if (bloomCaption.textContent !== nextText) {
    bloomCaption.textContent = nextText;
  }
  bloomCaption.classList.add('is-visible');
}

function initIntroOverlay() {
  if (isOgMode) {
    document.body.classList.add('is-og-capture');
  }

  if (!introOverlay) {
    return;
  }

  if (introDismissed) {
    introOverlay.hidden = true;
    introOverlay.classList.add('is-dismissed');
    setBackgroundInert(false);
  } else {
    introOverlay.hidden = false;
    introOverlay.classList.remove('is-dismissed');
    setBackgroundInert(true);
    if (!isOgMode && startBloomBtn && typeof startBloomBtn.focus === 'function') {
      try {
        startBloomBtn.focus({ preventScroll: true });
      } catch {
        startBloomBtn.focus();
      }
    }
  }
}

function startBloomFromIntro() {
  if (introDismissed) {
    return;
  }

  const landing = pickLandingIndex(urlParams.get('bouquet'));
  if (landing !== activeBouquetIndex) {
    setActiveBouquet(landing);
  }

  introDismissed = true;
  markSeen(config);
  updateGardenNav();
  bloomStarted = true;
  bloomTime = 0;
  // tapping "Tap to bloom" asks for the animation, so it plays even when the
  // device prefers reduced motion (the same as "Bloom again")
  explicitBloomReplay = true;
  lastFrameTime = performance.now();

  if (introOverlay) {
    introOverlay.classList.add('is-dismissed');
    if (introHideTimer) {
      clearTimeout(introHideTimer);
    }
    if (prefersReducedMotion()) {
      introOverlay.hidden = true;
    } else {
      introHideTimer = setTimeout(() => {
        if (introOverlay) {
          introOverlay.hidden = true;
        }
        introHideTimer = null;
      }, INTRO_DISMISS_MS);
    }
  }

  setBackgroundInert(false);
  updatePreviewControls();
  updateWhisperProgress();
  updateBloomCaption();
  updateTurnHint();
  renderCurrentFrame();
  startLoop();

  if (bouquetCanvas && typeof bouquetCanvas.focus === 'function') {
    try {
      bouquetCanvas.focus({ preventScroll: true });
    } catch {
      bouquetCanvas.focus();
    }
  }
}

// ---------------------------------------------------------------------------
// 3. Render loop, breeze spring and envelope tweens
// ---------------------------------------------------------------------------
function getRenderTime() {
  if (isOgMode || prefersReducedMotion()) {
    return 0;
  }
  return elapsedTime;
}

function getModelOpts(cellAspect) {
  const locked = isActiveLocked();
  return {
    t: locked ? BLOOM_DURATION : bloomTime,
    time: getRenderTime(),
    cellAspect,
    rotationY,
    rotationX,
    parallaxX,
    parallaxY,
    breezeX,
    breezeY,
    envelopeOpen: locked ? 0 : envelopeOpen,
    letterRise: locked ? 0 : letterRise,
    envelope: !locked,
    zoom,
    panX,
    panY,
    // still frames skip the fade so butterflies simply sit in place
    butterflies: locked ? 0 : (prefersReducedMotion() || isOgMode ? butterflyTarget() : butterflyPresence),
    butterflyStartleAge,
    butterflyStartleCount,
    flower: locked ? rawBouquetFlower(config) : bouquetFlower(config),
    palette: bouquetPalette(config),
  };
}

// an idle model frame is due every other 60Hz frame; the slack absorbs rAF jitter
const IDLE_MODEL_FRAME_MS = 1000 / 30 - 4;
let lastModelRenderAt = 0; // start of the last frame that rendered the model

function renderCurrentFrame({ stardustOnly = false, skipModel = false, now = performance.now() } = {}) {
  if (!model || !renderer) {
    return;
  }
  const grid = renderer.getGrid();
  if (!grid || !grid.cols || !grid.rows) {
    return;
  }
  const renderTime = getRenderTime();
  // stars drift one screen width per full turn so space turns with the bouquet
  if (typeof renderer.setStarShift === 'function') {
    const wrapped = ((rotationY % TWO_PI) + TWO_PI) % TWO_PI;
    renderer.setStarShift((wrapped / TWO_PI) * grid.cols);
  }
  if (typeof renderer.setShadow === 'function') {
    renderer.setShadow(!stardustOnly && isActiveLocked());
  }
  if (stardustOnly) {
    renderer.clearSource();
  } else if (!skipModel) {
    model.render(null, null, grid.cols, grid.rows, getModelOpts(grid.cellAspect));
    if (typeof renderer.setFrameBuffers === 'function') {
      renderer.setFrameBuffers(model.getColorData(), model.getIdData());
    }
    lastModelRenderAt = now;
  }
  renderer.draw(renderTime);
  renderFrameCount += 1;
}

function setTweenTarget(key, value) {
  if (key === 'envelopeOpen') {
    envelopeOpen = value;
  } else {
    letterRise = value;
  }
}

function getTweenTarget(key) {
  return key === 'envelopeOpen' ? envelopeOpen : letterRise;
}

function animateValue(key, toValue, durationMs) {
  const clampedTo = clamp(toValue, 0, 1);
  const existing = activeTweens[key];

  if (existing) {
    clearTimeout(existing.fallbackTimer);
    const prevResolve = existing.resolve;
    activeTweens[key] = null;
    prevResolve();
  }

  if (durationMs <= 0 || prefersReducedMotion()) {
    setTweenTarget(key, clampedTo);
    renderCurrentFrame();
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    const finish = () => {
      const current = activeTweens[key];
      if (!current || current.finish !== finish) {
        return;
      }
      clearTimeout(current.fallbackTimer);
      setTweenTarget(key, clampedTo);
      activeTweens[key] = null;
      resolve();
    };

    const fallbackTimer = setTimeout(finish, durationMs + 160);
    activeTweens[key] = {
      from: getTweenTarget(key),
      to: clampedTo,
      startTime: performance.now(),
      duration: durationMs,
      resolve,
      finish,
      fallbackTimer,
    };
  });
}

function animateEnvelopeOpen(toValue, durationMs) {
  return animateValue('envelopeOpen', toValue, durationMs);
}

function animateLetterRise(toValue, durationMs) {
  return animateValue('letterRise', toValue, durationMs);
}

function stepTween(key, now) {
  const tween = activeTweens[key];
  if (!tween) {
    return;
  }
  const progress = clamp((now - tween.startTime) / tween.duration, 0, 1);
  const eased = 1 - Math.pow(1 - progress, 3);
  setTweenTarget(key, tween.from + (tween.to - tween.from) * eased);

  if (progress >= 1) {
    tween.finish();
  }
}

// ---------------------------------------------------------------------------
// 3b. swipe to turn rotation inertia auto turn and ease to front
// ---------------------------------------------------------------------------
function isRotationLocked() {
  return isLetterOpen || isAnimating || !introDismissed;
}

function noteInteraction() {
  idleMs = 0;
  autoBlend = 0;
  autoTurned = 0;
}

function easeInOutCubic(x) {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) * 0.5;
}

// ease to the nearest front facing turn resolves when the bouquet faces the viewer
function easeRotationToFront(durationMs = FRONT_EASE_MS) {
  spinVelocity = 0;
  noteInteraction();
  if (frontTween) {
    clearTimeout(frontTween.fallbackTimer);
    const prevResolve = frontTween.resolve;
    frontTween = null;
    prevResolve();
  }
  const targetY = Math.round(rotationY / TWO_PI) * TWO_PI;
  const delta = Math.abs(targetY - rotationY) + Math.abs(rotationX) +
    Math.abs(zoom - 1) + Math.abs(panX) + Math.abs(panY);
  zoomTarget = 1;
  panTargetX = 0;
  panTargetY = 0;
  pinch = null;
  if (delta < 0.004 || prefersReducedMotion() || isOgMode) {
    rotationY = targetY;
    rotationX = 0;
    zoom = 1;
    panX = 0;
    panY = 0;
    renderCurrentFrame();
    return Promise.resolve();
  }
  // tiny offsets settle quicker than a half turn
  const duration = delta < 0.35 ? durationMs * 0.5 : durationMs;
  return new Promise((resolve) => {
    const finish = () => {
      if (!frontTween || frontTween.finish !== finish) {
        return;
      }
      clearTimeout(frontTween.fallbackTimer);
      rotationY = targetY;
      rotationX = 0;
      zoom = 1;
      panX = 0;
      panY = 0;
      frontTween = null;
      resolve();
    };
    const fallbackTimer = setTimeout(finish, duration + 180);
    frontTween = {
      fromY: rotationY,
      fromX: rotationX,
      fromZoom: zoom,
      fromPanX: panX,
      fromPanY: panY,
      toY: targetY,
      start: performance.now(),
      duration,
      finish,
      resolve,
      fallbackTimer,
    };
    startLoop();
  });
}

function stepRotation(dt, now) {
  if (frontTween) {
    const p = clamp((now - frontTween.start) / frontTween.duration, 0, 1);
    const e = easeInOutCubic(p);
    rotationY = frontTween.fromY + (frontTween.toY - frontTween.fromY) * e;
    rotationX = frontTween.fromX * (1 - e);
    zoom = frontTween.fromZoom + (1 - frontTween.fromZoom) * e;
    panX = frontTween.fromPanX * (1 - e);
    panY = frontTween.fromPanY * (1 - e);
    if (p >= 1) {
      frontTween.finish();
    }
    return;
  }

  if (isRotationLocked()) {
    spinVelocity = 0;
    noteInteraction();
    return;
  }
  if (isDragging) {
    return;
  }

  // reduced motion keeps manual drag but drops inertia auto turn and pitch drift
  if (prefersReducedMotion() || isOgMode) {
    spinVelocity = 0;
    autoBlend = 0;
    return;
  }

  if (spinVelocity !== 0) {
    rotationY += spinVelocity * dt;
    spinVelocity *= Math.exp(-INERTIA_FRICTION * dt);
    if (Math.abs(spinVelocity) < 0.02) {
      spinVelocity = 0;
    }
  }

  if (rotationX !== 0) {
    rotationX *= Math.exp(-PITCH_RETURN_RATE * dt);
    if (Math.abs(rotationX) < 0.0005) {
      rotationX = 0;
    }
  }

  // slow showcase turn once the bloom has finished and nobody has touched it;
  // after a couple of turns it slows into facing front and stays there
  if (introDismissed && bloomTime >= bloomEnd() && spinVelocity === 0) {
    idleMs += dt * 1000;
    if (idleMs >= AUTO_ROTATE_IDLE_MS && autoTurned >= 0) {
      autoBlend = Math.min(1, autoBlend + dt / AUTO_ROTATE_RAMP_S);
      const speed = AUTO_ROTATE_SPEED * autoBlend;
      if (autoTurned < AUTO_ROTATE_TURNS * TWO_PI) {
        rotationY += speed * dt;
        autoTurned += speed * dt;
      } else {
        let ahead = (TWO_PI - (((rotationY % TWO_PI) + TWO_PI) % TWO_PI)) % TWO_PI;
        if (ahead > TWO_PI - 0.001) {
          ahead = 0;
        }
        const step = speed * clamp(ahead / 0.6, 0.18, 1) * dt;
        if (ahead <= step) {
          rotationY += ahead;
          autoBlend = 0;
          autoTurned = -1; // settled until the next touch
        } else {
          rotationY += step;
        }
      }
    }
  } else if (spinVelocity !== 0) {
    idleMs = 0;
  }

  // keep the unbounded angle small so float precision never drifts
  if (rotationY > 4 * Math.PI || rotationY < -4 * Math.PI) {
    rotationY %= TWO_PI;
  }
}

// ---------------------------------------------------------------------------
// 3c. zoom toward a point with pinch or wheel
// ---------------------------------------------------------------------------
function clampPan(z, x, y) {
  const limit = Math.max(0, z - 1) * PAN_LIMIT;
  return [clamp(x, -limit, limit), clamp(y, -limit, limit)];
}

// screen point as an offset from the default bouquet center in screen fractions
function anchorFromClient(clientX, clientY) {
  const rect = bouquetCanvas.getBoundingClientRect();
  return [
    (clientX - rect.left) / Math.max(1, rect.width) - 0.5,
    (clientY - rect.top) / Math.max(1, rect.height) - 0.488,
  ];
}

// zoom so the point under the anchor stays put
function computeZoomAt(fromZoom, fromPanX, fromPanY, toZoom, ax, ay) {
  const z = clamp(toZoom, ZOOM_MIN, ZOOM_MAX);
  const k = z / fromZoom;
  return [z, ...clampPan(z, ax - (ax - fromPanX) * k, ay - (ay - fromPanY) * k)];
}

function canZoom() {
  return introDismissed && !isLetterOpen && !isAnimating && !frontTween;
}

function applyZoomImmediate(z, x, y) {
  zoom = zoomTarget = z;
  panX = panTargetX = x;
  panY = panTargetY = y;
  if (rafId === null) {
    renderCurrentFrame();
  }
}

function handleWheelZoom(e) {
  if (!canZoom()) {
    return;
  }
  e.preventDefault();
  const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
  const speed = e.ctrlKey ? TRACKPAD_PINCH_SPEED : WHEEL_ZOOM_SPEED;
  const factor = Math.exp(-e.deltaY * unit * speed);
  const [ax, ay] = anchorFromClient(e.clientX, e.clientY);
  const [z, x, y] = computeZoomAt(zoomTarget, panTargetX, panTargetY, zoomTarget * factor, ax, ay);
  noteInteraction();
  if (prefersReducedMotion() || rafId === null) {
    applyZoomImmediate(z, x, y);
  } else {
    zoomTarget = z;
    panTargetX = x;
    panTargetY = y;
  }
}

function stepZoom(dt) {
  if (frontTween || pinch) {
    return;
  }
  const k = 1 - Math.exp(-ZOOM_SMOOTHING * dt);
  zoom += (zoomTarget - zoom) * k;
  panX += (panTargetX - panX) * k;
  panY += (panTargetY - panY) * k;
  if (Math.abs(zoom - zoomTarget) < 0.0005) {
    zoom = zoomTarget;
  }
}

function pinchMetrics() {
  const pts = Array.from(activePointers.values());
  const a = pts[0];
  const b = pts[1];
  return {
    dist: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
    midX: (a.x + b.x) * 0.5,
    midY: (a.y + b.y) * 0.5,
  };
}

function startPinch() {
  // a second finger turns the gesture into a pinch and cancels any turn
  endDrag(false);
  isPointerDown = false;
  if (lastPointerDown) {
    lastPointerDown.dragged = true;
  }
  const m = pinchMetrics();
  const [ax, ay] = anchorFromClient(m.midX, m.midY);
  pinch = { dist0: m.dist, zoom0: zoom, ax0: ax, ay0: ay, panX0: panX, panY0: panY };
  noteInteraction();
  spinVelocity = 0;
}

function updatePinch() {
  if (!pinch || activePointers.size < 2) {
    return;
  }
  const m = pinchMetrics();
  const [ax, ay] = anchorFromClient(m.midX, m.midY);
  const z = clamp(pinch.zoom0 * (m.dist / pinch.dist0), ZOOM_MIN, ZOOM_MAX);
  // keep the content that started under the fingers under the moving midpoint
  const k = z / pinch.zoom0;
  const [x, y] = clampPan(z, ax - (pinch.ax0 - pinch.panX0) * k, ay - (pinch.ay0 - pinch.panY0) * k);
  applyZoomImmediate(z, x, y);
  noteInteraction();
}

// ---------------------------------------------------------------------------
// 3d. butterflies
// ---------------------------------------------------------------------------
function butterflyTarget() {
  return introDismissed && bloomTime >= BLOOM_DURATION ? 1 : 0;
}

function stepButterflies(dt) {
  const target = butterflyTarget();
  if (prefersReducedMotion() || isOgMode) {
    butterflyPresence = target;
  } else {
    const step = dt / BUTTERFLY_FADE_S;
    butterflyPresence = target > butterflyPresence
      ? Math.min(target, butterflyPresence + step)
      : Math.max(target, butterflyPresence - step * 1.6);
  }
  for (let i = 0; i < BUTTERFLY_COUNT; i += 1) {
    if (butterflyStartleAge[i] >= 0) {
      butterflyStartleAge[i] += dt;
      if (butterflyStartleAge[i] > BUTTERFLY_STARTLE_S) {
        butterflyStartleAge[i] = -1;
      }
    }
  }
}

function startleButterfly(index) {
  if (index < 0 || index >= BUTTERFLY_COUNT) {
    return;
  }
  butterflyStartleCount[index] += 1;
  butterflyStartleAge[index] = 0;
}

function updateTurnHint() {
  if (!turnHint) {
    return;
  }
  const show = !hasTurned &&
    !isOgMode &&
    !isActiveLocked() &&
    introDismissed &&
    bloomTime >= BLOOM_DURATION - 0.4 &&
    !isLetterOpen &&
    !isAnimating;
  turnHint.classList.toggle('is-visible', show);
}

function markTurned() {
  if (hasTurned) {
    return;
  }
  hasTurned = true;
  try {
    window.localStorage.setItem(TURN_HINT_KEY, '1');
  } catch {
    // storage may be blocked
  }
  updateTurnHint();
}

function shouldRunLoop() {
  if (!renderer || !model) {
    return false;
  }
  if (document.hidden || isGardenGridOpen) {
    return false;
  }
  if (isOgMode) {
    return false;
  }
  if (frontTween || activeTweens.envelopeOpen || activeTweens.letterRise) {
    return true;
  }
  return !prefersReducedMotion() || explicitBloomReplay;
}

function stopLoop() {
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
}

function startLoop() {
  isResting = false;
  if (!shouldRunLoop() || rafId !== null) {
    return;
  }
  lastFrameTime = performance.now();
  rafId = requestAnimationFrame(tick);
}

// any touch, key or wheel counts; a resting loop starts again
function markActivity() {
  lastActivityAt = performance.now();
  if (isResting) {
    startLoop();
  }
}

// Nothing has been touched for a while and nothing is moving on its own, so
// the last frame can stay on screen while the phone saves its battery.
function canRest(now) {
  return now - lastActivityAt > REST_AFTER_MS &&
    (!bloomStarted || bloomTime >= bloomEnd()) &&
    !frontTween &&
    !activeTweens.envelopeOpen &&
    !activeTweens.letterRise &&
    !isDragging &&
    !pinch &&
    spinVelocity === 0 &&
    !(autoBlend > 0 && autoTurned >= 0) &&
    breezeX === 0 && breezeY === 0 &&
    Math.abs(zoom - zoomTarget) < 0.001 &&
    butterflyPresence === butterflyTarget();
}

function tick(now) {
  rafId = null;
  if (!shouldRunLoop()) {
    return;
  }

  const dt = clamp((now - lastFrameTime) / 1000, 0, MAX_FRAME_DT);
  lastFrameTime = now;

  const reduced = prefersReducedMotion();

  if (bloomStarted && (!reduced || explicitBloomReplay)) {
    const end = bloomEnd();
    if (bloomTime < end) {
      bloomTime = Math.min(end, bloomTime + dt);
      if (bloomTime >= end) {
        explicitBloomReplay = false;
      }
    } else {
      explicitBloomReplay = false;
    }
  }

  if (reduced || isOgMode) {
    elapsedTime = 0;
    parallaxX = 0;
    parallaxY = 0;
    targetParallaxX = 0;
    targetParallaxY = 0;
    breezeX = 0;
    breezeY = 0;
    breezeVx = 0;
    breezeVy = 0;
  } else {
    elapsedTime += dt;
    const damp = 1 - Math.exp(-dt * 7.5);
    parallaxX += (targetParallaxX - parallaxX) * damp;
    parallaxY += (targetParallaxY - parallaxY) * damp;

    // Damped spring for the breeze wave that fast drags set off
    if (breezeX !== 0 || breezeY !== 0 || breezeVx !== 0 || breezeVy !== 0) {
      const accelX = -22 * breezeX - 4.6 * breezeVx;
      const accelY = -22 * breezeY - 4.6 * breezeVy;
      breezeVx += accelX * dt;
      breezeVy += accelY * dt;
      breezeX = clamp(breezeX + breezeVx * dt, -1.35, 1.35);
      breezeY = clamp(breezeY + breezeVy * dt, -1.1, 1.1);

      if (Math.abs(breezeX) < 0.0005 && Math.abs(breezeVx) < 0.001) {
        breezeX = 0;
        breezeVx = 0;
      }
      if (Math.abs(breezeY) < 0.0005 && Math.abs(breezeVy) < 0.001) {
        breezeY = 0;
        breezeVy = 0;
      }
    }
  }

  stepRotation(dt, now);
  stepZoom(dt);
  stepButterflies(dt);
  stepTween('envelopeOpen', now);
  stepTween('letterRise', now);
  updateBloomCaption();
  updateTurnHint();

  const tweensActive = Boolean(activeTweens.envelopeOpen || activeTweens.letterRise);

  if (!introDismissed) {
    renderCurrentFrame({ stardustOnly: true });
  } else if (isLetterOpen && !isAnimating && !tweensActive && !frontTween) {
    renderer.draw(getRenderTime());
    renderFrameCount += 1;
  } else {
    const activeInteraction =
      isDragging ||
      Boolean(pinch) ||
      spinVelocity !== 0 ||
      breezeX !== 0 ||
      breezeY !== 0 ||
      bloomTime < bloomEnd() ||
      Boolean(frontTween) ||
      tweensActive ||
      Math.abs(zoom - zoomTarget) > 0.001 ||
      Math.abs(targetParallaxX - parallaxX) > 0.002 ||
      Math.abs(targetParallaxY - parallaxY) > 0.002 ||
      butterflyPresence !== butterflyTarget();
    // Keep WebGL (stars, stardust, shimmer, ripples) at full 60fps while pacing
    // passive idle CPU rasterization to ~30fps to cut mobile CPU/battery load in half.
    const skipModel = !activeInteraction && (now - lastModelRenderAt) < IDLE_MODEL_FRAME_MS;
    renderCurrentFrame({ skipModel, now });
  }

  if (shouldRunLoop()) {
    if (canRest(now)) {
      isResting = true;
      return;
    }
    rafId = requestAnimationFrame(tick);
  }
}

// ---------------------------------------------------------------------------
// 3d. The clock: bouquets open at midnight while the page is open
// ---------------------------------------------------------------------------
function scheduleClockCheck() {
  if (unlockTimer) {
    clearTimeout(unlockTimer);
  }
  const now = new Date();
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
  const waitMs = clamp(midnight - now.getTime() + 500, 1000, MAX_TIMER_MS);
  unlockTimer = setTimeout(refreshLockState, waitMs);
}

// Countdowns move on a day, and the bouquet on screen may have just opened:
// then its letter, song and buttons appear and it blooms from the start.
function refreshLockState() {
  scheduleClockCheck();
  if (gardenTileEls.length) {
    updateGardenTileText();
    if (isGardenGridOpen) {
      drawGardenTiles(performance.now());
    }
  }
  updateGardenNav();
  updateIntroMeta();
  const locked = isActiveLocked();
  if (locked === lastLockedState) {
    if (vaultKey && garden.some((b) => isBouquetOpen(b) && isBouquetSealed(b))) {
      const targetId = config.id;
      decryptOpenBouquets().then((changed) => {
        if (changed && config.id === targetId) {
          applyBouquetCopy();
          updateWhisperProgress();
          updateBloomCaption();
          updateTurnHint();
        }
      });
    }
    updateCanvasLabel();
    updateBloomCaption();
    return;
  }
  const applyUnlockedView = () => {
    hideBloomWhisper();
    applyBouquetCopy();
    if (introDismissed && !isLetterOpen && !isAnimating) {
      bloomStarted = true;
      bloomTime = isActiveLocked() ? BLOOM_DURATION : 0;
      explicitBloomReplay = !isActiveLocked();
      butterflyPresence = 0;
      lastFrameTime = performance.now();
      startLoop();
    }
    updateWhisperProgress();
    updateBloomCaption();
    updateTurnHint();
    renderCurrentFrame();
  };
  if (!locked && vaultKey && isBouquetSealed(config)) {
    const targetId = config.id;
    decryptOpenBouquets().then(() => {
      if (config.id === targetId && !isActiveLocked()) {
        applyUnlockedView();
      }
    });
    return;
  }
  if (!locked && vaultKey) {
    decryptOpenBouquets();
  }
  applyUnlockedView();
}

function scheduleResize() {
  if (!renderer || resizePending) {
    return;
  }
  resizePending = true;
  requestAnimationFrame(() => {
    resizePending = false;
    if (!renderer) {
      return;
    }
    renderer.resize();
    if (gardenTiles && typeof gardenTiles.invalidateSizes === 'function') {
      gardenTiles.invalidateSizes();
      redrawStillGrid();
    }
    renderCurrentFrame({ stardustOnly: !introDismissed });
  });
}

function initBouquetStage() {
  if (!bouquetCanvas) {
    return;
  }

  model = createBouquetModel();
  renderer = createAsciiRenderer(bouquetCanvas, {
    reducedMotion: () => isOgMode || prefersReducedMotion(),
    preserveDrawingBuffer: isOgMode,
  });
  renderer.resize();

  elapsedTime = 0;
  lastFrameTime = performance.now();

  updatePreviewControls();
  updateBloomCaption();
  updateWhisperProgress();
  updateTurnHint();
  renderCurrentFrame({ stardustOnly: !introDismissed });
  startLoop();

  window.addEventListener('resize', scheduleResize, { passive: true });
  if (window.visualViewport && typeof window.visualViewport.addEventListener === 'function') {
    window.visualViewport.addEventListener('resize', scheduleResize, { passive: true });
  }
}

// ---------------------------------------------------------------------------
// 4. Lily whispers, the all-found celebration and replay
// ---------------------------------------------------------------------------
function clearCelebrationTimers() {
  if (celebrationTimer) {
    clearTimeout(celebrationTimer);
    celebrationTimer = null;
  }
  for (let i = 0; i < celebrationRippleTimers.length; i += 1) {
    clearTimeout(celebrationRippleTimers[i]);
  }
  celebrationRippleTimers = [];
}

function hideBloomWhisper() {
  if (whisperTimer) {
    clearTimeout(whisperTimer);
    whisperTimer = null;
  }
  if (bloomWhisper) {
    bloomWhisper.classList.remove('is-visible', 'is-celebration');
    bloomWhisper.textContent = '';
  }
  updateBloomCaption();
}

function showWhisperText(text, { duration = WHISPER_DURATION_MS, celebration = false } = {}) {
  if (!bloomWhisper || !text) {
    return;
  }

  if (whisperTimer) {
    clearTimeout(whisperTimer);
    whisperTimer = null;
  }

  bloomWhisper.textContent = text;
  bloomWhisper.classList.toggle('is-celebration', Boolean(celebration));
  bloomWhisper.classList.add('is-visible');
  updateBloomCaption();

  whisperTimer = setTimeout(() => {
    bloomWhisper.classList.remove('is-visible', 'is-celebration');
    bloomWhisper.textContent = '';
    whisperTimer = null;
    updateBloomCaption();
  }, duration);
}

function showBloomWhisper(bloomIndex) {
  const whispers = Array.isArray(config.bloomWhispers) ? config.bloomWhispers : [];
  const text = whispers[bloomIndex];
  if (!text) {
    return;
  }
  showWhisperText(text, { duration: WHISPER_DURATION_MS, celebration: false });
}

function triggerAllWhispersCelebration() {
  if (!renderer || !model || isLetterOpen) {
    return;
  }

  if (typeof renderer.celebrate === 'function') {
    renderer.celebrate(2.8);
  }

  const grid = renderer.getGrid();
  if (grid && grid.cols && grid.rows) {
    for (let i = 0; i < LILY_TOTAL; i += 1) {
      const timer = setTimeout(() => {
        if (!renderer || !model) {
          return;
        }
        const currentGrid = renderer.getGrid();
        const anchor = model.getLilyAnchor(
          i,
          currentGrid.cols || grid.cols,
          currentGrid.rows || grid.rows,
          getModelOpts(currentGrid.cellAspect || grid.cellAspect)
        );
        if (anchor && Number.isFinite(anchor.x) && Number.isFinite(anchor.y)) {
          renderer.ripple(anchor.x, anchor.y);
        }
      }, i * 110);
      celebrationRippleTimers.push(timer);
    }
  }

  const msg = config.allWhispersFound || 'You found every hidden whisper ♥ Every petal was made for you.';
  showWhisperText(msg, { duration: CELEBRATION_WHISPER_MS, celebration: true });
}

// one hidden message found, by a tap on a flower or its button
function revealWhisper(whisperIndex) {
  showBloomWhisper(whisperIndex);
  discoveredLilies.add(whisperIndex);
  rememberFound(config.id, discoveredLilies);
  updateWhisperProgress();
  updateWhisperButtons();
  updateBloomCaption();

  if (!celebrationTriggered && discoveredLilies.size === LILY_COUNT) {
    celebrationTriggered = true;
    celebrationTimer = setTimeout(() => {
      celebrationTimer = null;
      triggerAllWhispersCelebration();
    }, 3400);
  }
}

// Keyboard and screen reader users can't aim at a flower, so each message
// also has a button; they stay out of sight until focused.
function updateWhisperButtons() {
  if (!whisperButtons) {
    return;
  }
  const hasFlower = Boolean(FLOWER_NAMES[bouquetFlower(config)]);
  if (!isActiveLocked() && hasFlower && isBouquetSealed(config)) {
    const sealedKey = `${config.id}:sealed`;
    if (!hasEncryption()) {
      whisperButtons.hidden = true;
      whisperButtons.replaceChildren();
      whisperButtons.dataset.bouquet = '';
      return;
    }
    whisperButtons.hidden = false;
    if (whisperButtons.dataset.bouquet === sealedKey) {
      return;
    }
    whisperButtons.dataset.bouquet = sealedKey;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'whisper-btn';
    btn.textContent = 'Unlock hidden messages';
    btn.addEventListener('click', () => {
      if (!isLetterOpen && !isAnimating && introDismissed && isBouquetSealed(config)) {
        openPassphraseModal('vault', () => updateWhisperButtons());
      }
    });
    whisperButtons.replaceChildren(btn);
    return;
  }
  const whispers = Array.isArray(config.bloomWhispers) ? config.bloomWhispers : [];
  const usable = !isActiveLocked() && hasFlower && whispers.some(Boolean);
  whisperButtons.hidden = !usable;
  if (!usable) {
    whisperButtons.replaceChildren();
    whisperButtons.dataset.bouquet = '';
    return;
  }
  // relabel in place so a pressed button keeps keyboard focus
  if (whisperButtons.dataset.bouquet === config.id) {
    whisperButtons.querySelectorAll('.whisper-btn').forEach((btn) => {
      const i = Number(btn.dataset.whisper);
      btn.textContent = `Hidden message ${i + 1} of ${LILY_COUNT}${discoveredLilies.has(i) ? ' (found)' : ''}`;
    });
    return;
  }
  whisperButtons.dataset.bouquet = config.id;
  const buttons = [];
  for (let i = 0; i < LILY_COUNT; i += 1) {
    if (!whispers[i]) {
      continue;
    }
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'whisper-btn';
    btn.dataset.whisper = String(i);
    const found = discoveredLilies.has(i);
    btn.textContent = `Hidden message ${i + 1} of ${LILY_COUNT}${found ? ' (found)' : ''}`;
    btn.addEventListener('click', () => {
      if (!isLetterOpen && !isAnimating && introDismissed) {
        revealWhisper(i);
      }
    });
    buttons.push(btn);
  }
  whisperButtons.replaceChildren(...buttons);
}

// Bloom again replays the flowers; messages she found stay found
function replayBloom() {
  clearCelebrationTimers();
  hasOpenedLetter = false;
  hideBloomWhisper();
  updateWhisperProgress();

  if (!introDismissed) {
    startBloomFromIntro();
    return;
  }

  bloomStarted = true;
  bloomTime = 0;
  explicitBloomReplay = true;
  easeRotationToFront();
  lastFrameTime = performance.now();

  if (renderer) {
    renderer.setHover(null);
  }
  if (bouquetCanvas) {
    bouquetCanvas.classList.remove('is-interactive-hover');
  }
  updateBloomCaption();
  updateTurnHint();
  renderCurrentFrame();
  startLoop();
}

// ---------------------------------------------------------------------------
// 5. Letter open and close sequence
// ---------------------------------------------------------------------------
function clearLineTimers() {
  for (let i = 0; i < lineTimers.length; i += 1) {
    clearTimeout(lineTimers[i]);
  }
  lineTimers = [];
}

function getLetterLines() {
  if (!letterBody) {
    return [];
  }
  return Array.from(letterBody.querySelectorAll('.letter-line'));
}

function setAllLinesVisible(visible) {
  clearLineTimers();
  const lines = getLetterLines();
  for (let i = 0; i < lines.length; i += 1) {
    lines[i].classList.toggle('is-visible', Boolean(visible));
  }
}

function revealLinesStaggered() {
  clearLineTimers();
  const lines = getLetterLines();
  if (!lines.length) {
    return;
  }
  if (prefersReducedMotion()) {
    setAllLinesVisible(true);
    return;
  }
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const delay = 140 + i * 240;
    const timer = setTimeout(() => {
      line.classList.add('is-visible');
    }, delay);
    lineTimers.push(timer);
  }
}

function restoreTriggerFocus() {
  if (lastTriggerType === 'envelope' && bouquetCanvas && typeof bouquetCanvas.focus === 'function') {
    bouquetCanvas.focus();
    return;
  }
  if (openLetterBtn && typeof openLetterBtn.focus === 'function') {
    openLetterBtn.focus();
  }
}

function triggerEnvelopeRipple() {
  if (!renderer || !model || !model.isEnvelopeVisible(bloomTime)) {
    return;
  }
  const grid = renderer.getGrid();
  if (!grid || !grid.cols || !grid.rows) {
    return;
  }
  const rect = model.getEnvelopeRect(grid.cols, grid.rows, getModelOpts(grid.cellAspect));
  if (rect && Number.isFinite(rect.x) && Number.isFinite(rect.y)) {
    const cx = rect.x + (Number.isFinite(rect.w) ? rect.w * 0.5 : 0);
    const cy = rect.y + (Number.isFinite(rect.h) ? rect.h * 0.5 : 0);
    renderer.ripple(cx, cy);
  }
}

async function openLetter(triggerType) {
  if (isAnimating || isLetterOpen || !letterBackdrop || !letterModal || isActiveLocked()) {
    return;
  }
  if (isBouquetSealed(config)) {
    if (!introDismissed) {
      startBloomFromIntro();
    }
    if (hasEncryption()) {
      openPassphraseModal('vault', () => {
        if (!isBouquetSealed(config)) {
          openLetter(triggerType);
        }
      });
    }
    return;
  }
  if (!introDismissed) {
    startBloomFromIntro();
  }

  isAnimating = true;
  hasOpenedLetter = true;
  lastTriggerType = triggerType || 'button';
  clearCelebrationTimers();
  hideBloomWhisper();
  updateBloomCaption();
  updateTurnHint();

  if (renderer) {
    renderer.setHover(null);
  }
  if (bouquetCanvas) {
    bouquetCanvas.classList.remove('is-interactive-hover');
  }

  try {
    renderNote(currentNoteIndex, false);
    setAllLinesVisible(false);
    letterBackdrop.classList.remove('is-closing');
    letterModal.classList.remove('is-open', 'is-closing');

    const reduced = prefersReducedMotion();
    const envelopeReady = Boolean(model && model.isEnvelopeVisible(bloomTime));

    if (reduced || !envelopeReady) {
      rotationY = Math.round(rotationY / TWO_PI) * TWO_PI;
      rotationX = 0;
      spinVelocity = 0;
      noteInteraction();
      envelopeOpen = 1;
      letterRise = 1;
      renderCurrentFrame();
      letterBackdrop.hidden = false;
      if (!reduced) {
        void letterModal.offsetWidth;
      }
      letterModal.classList.add('is-open');
      isLetterOpen = true;
      isAnimating = false;
      setBackgroundInert(true);
      updateWhisperProgress();
      updateTurnHint();
      if (reduced) {
        setAllLinesVisible(true);
      } else {
        revealLinesStaggered();
      }
      if (letterCloseBtn) {
        letterCloseBtn.focus();
      }
      return;
    }

    // 1. Turn back to the front so the envelope faces the viewer before it opens
    await easeRotationToFront();

    // 2. Envelope flap lifts and the wax seal breaks
    triggerEnvelopeRipple();
    await animateEnvelopeOpen(1, ENVELOPE_OPEN_MS);

    // 3. The small letter sheet rises out of the envelope
    await animateLetterRise(1, LETTER_RISE_MS);

    // 4. Show the HTML letter and stagger its paragraphs
    letterBackdrop.hidden = false;
    void letterModal.offsetWidth;
    letterModal.classList.add('is-open');
    isLetterOpen = true;
    isAnimating = false;
    setBackgroundInert(true);
    updateWhisperProgress();
    updateTurnHint();

    if (letterCloseBtn) {
      letterCloseBtn.focus();
    }
    revealLinesStaggered();
  } catch (err) {
    console.error('Failed to open letter:', err);
    isAnimating = false;
    setBackgroundInert(isLetterOpen || !introDismissed);
    updateWhisperProgress();
    updateTurnHint();
  }
}

async function closeLetter() {
  if (isAnimating || !isLetterOpen || !letterBackdrop || !letterModal) {
    return;
  }
  isAnimating = true;
  clearLineTimers();

  try {
    if (prefersReducedMotion()) {
      letterModal.classList.remove('is-open', 'is-closing');
      letterBackdrop.classList.remove('is-closing');
      letterBackdrop.hidden = true;
      letterRise = 0;
      envelopeOpen = 0;
      renderCurrentFrame();
      isLetterOpen = false;
      isAnimating = false;
      setBackgroundInert(false);
      updateWhisperProgress();
      updateTurnHint();
      noteInteraction();
      restoreTriggerFocus();
      return;
    }

    // 1. Animate modal out (~260ms)
    letterModal.classList.remove('is-open');
    letterModal.classList.add('is-closing');
    letterBackdrop.classList.add('is-closing');

    await wait(MODAL_CLOSE_MS);
    letterBackdrop.hidden = true;
    letterBackdrop.classList.remove('is-closing');
    letterModal.classList.remove('is-closing');
    isLetterOpen = false;
    setBackgroundInert(false);
    updateWhisperProgress();
    updateTurnHint();

    // 2. Tuck the sheet down, then fold the flap closed (skipped if hidden)
    if (model && model.isEnvelopeVisible(bloomTime)) {
      await animateLetterRise(0, LETTER_TUCK_MS);
      await animateEnvelopeOpen(0, ENVELOPE_CLOSE_MS);
    } else {
      letterRise = 0;
      envelopeOpen = 0;
      renderCurrentFrame();
    }

    isAnimating = false;
    noteInteraction();
    restoreTriggerFocus();
  } catch (err) {
    console.error('Failed to close letter:', err);
    isLetterOpen = false;
    isAnimating = false;
    setBackgroundInert(false);
    updateWhisperProgress();
    updateTurnHint();
  }
}

// ---------------------------------------------------------------------------
// 5b. Send a heart back, and keep a printed copy of the letter
// ---------------------------------------------------------------------------
function replyConfig() {
  const reply = gardenConfig.reply;
  if (!reply || typeof reply !== 'object') {
    return null;
  }
  const hasSealed = typeof reply.sealed === 'string' && reply.sealed.length > 0;
  const endpoint = hasSealed
    ? (typeof decryptedReplyEndpoint === 'string' ? decryptedReplyEndpoint.trim() : '')
    : (typeof reply.endpoint === 'string' ? reply.endpoint.trim() : '');
  return /^https:\/\//i.test(endpoint) ? { ...reply, endpoint } : null;
}

function updateReplyButton() {
  if (!letterReplyBtn) {
    return;
  }
  const reply = replyConfig();
  letterReplyBtn.hidden = !reply || isActiveLocked();
  if (letterReplyBtn.hidden) {
    return;
  }
  const sent = store.hearts.includes(config.id);
  letterReplyBtn.textContent = sent ? 'Heart sent ♥' : `${reply.label || 'Send a heart back'} ♥`;
  letterReplyBtn.disabled = sent;
}

async function sendHeart() {
  const reply = replyConfig();
  if (!reply || !letterReplyBtn || store.hearts.includes(config.id)) {
    return;
  }
  letterReplyBtn.disabled = true;
  letterReplyBtn.textContent = 'Sending…';
  const message = `♥ from the ${config.occasion || 'garden'} bouquet`;
  let body = message;
  if (/(^|\.)formspree\.io\//i.test(reply.endpoint.replace(/^https:\/\//i, ''))) {
    body = new FormData();
    body.append('message', message);
    body.append('bouquet', config.id);
  }
  try {
    // a simple no-cors POST: ntfy and Formspree both take it, and no reply is read
    await fetch(reply.endpoint, { method: 'POST', body, mode: 'no-cors' });
    store.hearts.push(config.id);
    saveStore();
    updateReplyButton();
  } catch {
    letterReplyBtn.disabled = false;
    letterReplyBtn.textContent = 'Not sent. Try again ♥';
  }
}

// every page of the letter on paper, then back to the page she was reading
function printLetter() {
  const letter = config.letter || {};
  const pages = getLetterPages();
  const keep = currentNoteIndex;
  renderNote(pages.length - 1, true);
  if (letterGreeting && letter.greeting) {
    letterGreeting.textContent = letter.greeting;
    letterGreeting.hidden = false;
  }
  if (letterBody) {
    const frag = document.createDocumentFragment();
    pages.forEach((page, i) => {
      page.paragraphs.forEach((text, j) => {
        const p = document.createElement('p');
        p.className = 'letter-line is-visible';
        if (i > 0 && j === 0) {
          p.classList.add('letter-page-start');
        }
        p.textContent = text;
        frag.append(p);
      });
    });
    letterBody.replaceChildren(frag);
  }
  document.body.classList.add('is-printing-letter');
  const restore = () => {
    window.removeEventListener('afterprint', restore);
    document.body.classList.remove('is-printing-letter');
    renderNote(keep, true);
  };
  window.addEventListener('afterprint', restore);
  window.print();
}

// ---------------------------------------------------------------------------
// 6. Music player (#music-dock)
// ---------------------------------------------------------------------------
function parseMusicEmbed(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return null;
  }
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return null;
  }

  const spotifyMatch = trimmed.match(
    /open\.spotify\.com\/(?:intl-[a-z-]+\/)?(track|album|playlist)\/([a-zA-Z0-9]+)/i
  );
  if (spotifyMatch) {
    const kind = spotifyMatch[1].toLowerCase();
    const spotifyId = spotifyMatch[2];
    return {
      provider: 'spotify',
      embedUrl: `https://open.spotify.com/embed/${kind}/${spotifyId}?utm_source=generator&theme=0`,
      height: 152,
    };
  }

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();
    let videoId = '';

    if (host === 'youtu.be') {
      videoId = parsed.pathname.replace(/^\/+/, '').split('/')[0];
    } else if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'music.youtube.com' ||
      host === 'youtube-nocookie.com'
    ) {
      if (parsed.pathname === '/watch') {
        videoId = parsed.searchParams.get('v') || '';
      } else {
        const parts = parsed.pathname.replace(/^\/+/, '').split('/');
        if ((parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live') && parts[1]) {
          videoId = parts[1];
        }
      }
    }

    if (videoId && /^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
      return {
        provider: 'youtube',
        embedUrl: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?rel=0`,
        height: 180,
      };
    }
  } catch {
    // Invalid URL
  }

  return null;
}

// load the active bouquet's song; switching bouquets stops whatever was playing
function applyMusic() {
  if (!musicDock || !musicToggleBtn || !musicPanel || !musicEmbedSlot) {
    return;
  }

  musicEmbedSlot.replaceChildren();
  embedMounted = false;
  musicPanel.hidden = true;
  musicDock.classList.add('is-collapsed');
  musicToggleBtn.setAttribute('aria-expanded', 'false');

  // a locked bouquet keeps its song a surprise too
  if (isActiveLocked()) {
    currentEmbed = null;
    musicDock.hidden = true;
    if (musicOpenLink) {
      musicOpenLink.hidden = true;
      musicOpenLink.removeAttribute('href');
    }
    return;
  }

  if (isBouquetSealed(config)) {
    if (config.hasSong && hasEncryption()) {
      currentEmbed = { sealed: true };
      musicDock.hidden = false;
      if (musicOpenLink) {
        musicOpenLink.hidden = true;
        musicOpenLink.removeAttribute('href');
      }
      if (musicTrackLabel) {
        musicTrackLabel.textContent = 'Our Song';
      }
      return;
    }
    currentEmbed = null;
    musicDock.hidden = true;
    if (musicOpenLink) {
      musicOpenLink.hidden = true;
      musicOpenLink.removeAttribute('href');
    }
    return;
  }

  const music = config.music || {};
  const embedInfo = parseMusicEmbed(music.url);

  if (music.enabled === false || !embedInfo) {
    currentEmbed = null;
    musicDock.hidden = true;
    if (musicOpenLink) {
      musicOpenLink.hidden = true;
      musicOpenLink.removeAttribute('href');
    }
    return;
  }

  currentEmbed = { music, embedInfo };
  musicDock.hidden = false;

  // the embed plays a preview when she isn't signed in; this opens the full song
  if (musicOpenLink) {
    musicOpenLink.href = music.url.trim();
    musicOpenLink.textContent = embedInfo.provider === 'spotify' ? 'Open in Spotify' : 'Open in YouTube';
    musicOpenLink.hidden = false;
  }

  if (musicTrackLabel) {
    if (music.title && music.artist) {
      const titleEl = document.createElement('span');
      titleEl.textContent = music.title;
      const artistEl = document.createElement('span');
      artistEl.className = 'music-artist';
      artistEl.textContent = music.artist;
      musicTrackLabel.replaceChildren(titleEl, ' ', artistEl);
    } else {
      musicTrackLabel.textContent = music.title || music.label || 'Our Song';
    }
  }
}

function initMusicPlayer() {
  if (!musicDock || !musicToggleBtn || !musicPanel || !musicEmbedSlot) {
    return;
  }

  musicToggleBtn.addEventListener('click', () => {
    if (!currentEmbed) {
      return;
    }
    if (currentEmbed.sealed) {
      if (hasEncryption()) {
        openPassphraseModal('vault', () => {
          if (currentEmbed && !currentEmbed.sealed) {
            musicToggleBtn.click();
          }
        });
      }
      return;
    }
    const { music, embedInfo } = currentEmbed;
    const shouldOpen = musicPanel.hidden;
    if (shouldOpen) {
      if (!embedMounted) {
        const iframe = document.createElement('iframe');
        iframe.src = embedInfo.embedUrl;
        iframe.height = String(embedInfo.height);
        iframe.title = `${music.title || music.label || 'Music player'} (${embedInfo.provider})`;
        iframe.loading = 'lazy';
        iframe.allow = 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture';
        iframe.allowFullscreen = true;
        musicEmbedSlot.appendChild(iframe);
        embedMounted = true;
      }
      musicPanel.hidden = false;
      musicDock.classList.remove('is-collapsed');
      musicToggleBtn.setAttribute('aria-expanded', 'true');
    } else {
      musicPanel.hidden = true;
      musicDock.classList.add('is-collapsed');
      musicToggleBtn.setAttribute('aria-expanded', 'false');
    }
  });

  applyMusic();
}

// ---------------------------------------------------------------------------
// 6b. Moving around the garden and back to the start page
// ---------------------------------------------------------------------------
function setNavButton(btn, bouquet, word) {
  if (!btn) {
    return;
  }
  btn.hidden = !bouquet;
  if (!bouquet) {
    return;
  }
  const label = btn.querySelector('.garden-nav-label');
  if (label) {
    label.textContent = bouquet.occasion || '';
  }
  const fresh = isNewBouquet(bouquet);
  btn.classList.toggle('is-new', fresh);
  btn.setAttribute(
    'aria-label',
    `${word} bouquet: ${bouquet.occasion || ''}${fresh ? ', new' : ''}`.trim()
  );
}

// highest index reachable via prev/next navigation in normal view:
// all open bouquets plus the single next upcoming locked bouquet
function maxNavIndex() {
  const nextLocked = findNextLockedIndex();
  return nextLocked === -1 ? garden.length - 1 : nextLocked;
}

// arrows stop at the first bouquet and after the single next locked bouquet (all open in preview)
function updateGardenNav() {
  const maxIdx = maxNavIndex();
  const prevIndex = activeBouquetIndex > 0 ? Math.min(activeBouquetIndex - 1, maxIdx) : -1;
  const nextIndex = activeBouquetIndex + 1 <= maxIdx ? activeBouquetIndex + 1 : -1;
  setNavButton(prevBouquetBtn, prevIndex >= 0 ? garden[prevIndex] : null, 'Previous');
  setNavButton(nextBouquetBtn, nextIndex >= 0 ? garden[nextIndex] : null, 'Next');
}

// heading, letter, buttons, arrows and song for the active bouquet
function applyBouquetCopy() {
  if (heroTitle) {
    heroTitle.textContent = config.heading || formatRecipientTitle();
  }
  renderNote(0, false);
  const locked = isActiveLocked();
  document.body.classList.toggle('is-bouquet-locked', locked);
  if (openLetterBtn) {
    openLetterBtn.hidden = locked;
  }
  if (bloomAgainBtn) {
    bloomAgainBtn.hidden = locked;
  }
  lastLockedState = locked;
  if (introDismissed) {
    markSeen(config);
  }
  updateCanvasLabel();
  updateWhisperButtons();
  updateGardenNav();
  applyMusic();
  updateReplyButton();
  updatePreviewControls();
}

// what a screen reader hears for the bouquet on the canvas
function updateCanvasLabel() {
  if (!bouquetCanvas) {
    return;
  }
  const occasion = config.occasion ? `${config.occasion} bouquet` : 'A bouquet';
  let text;
  if (isActiveLocked()) {
    text = `${occasion}: a shadowed silhouette waiting to bloom. ${formatLockedLine(config)}.`;
  } else {
    const flower = FLOWER_NAMES[bouquetFlower(config)];
    const what = flower ? `of ${flower} flowers` : 'wrap tied with a ribbon';
    text = `${occasion} ${what}, drawn in colored ASCII characters, with a letter tucked inside. ` +
      'Press Enter to open the letter, or the arrow keys to turn it.';
  }
  bouquetCanvas.setAttribute('aria-label', text);
}

function setActiveBouquet(index) {
  if (discoveredLilies.size) {
    rememberFound(config.id, discoveredLilies);
  }
  activeBouquetIndex = clamp(index, 0, garden.length - 1);
  config = garden[activeBouquetIndex];

  clearCelebrationTimers();
  hideBloomWhisper();
  discoveredLilies.clear();
  const saved = foundByBouquet.get(config.id);
  if (saved) {
    saved.forEach((i) => discoveredLilies.add(i));
  }
  celebrationTriggered = discoveredLilies.size >= LILY_COUNT;
  hasOpenedLetter = false;
  currentNoteIndex = 0;
  envelopeOpen = 0;
  letterRise = 0;
  butterflyPresence = 0;

  // each bouquet arrives facing her at the default size
  resetView();

  if (renderer) {
    renderer.setHover(null);
  }
  if (bouquetCanvas) {
    bouquetCanvas.classList.remove('is-interactive-hover');
  }

  applyBouquetCopy();
  updateWhisperProgress();
  updateBloomCaption();
  updateTurnHint();
  if (vaultKey && isBouquetOpen(config) && isBouquetSealed(config)) {
    const targetId = config.id;
    decryptBouquet(config).then((ok) => {
      if (ok && config.id === targetId) {
        applyBouquetCopy();
        updateWhisperProgress();
        updateBloomCaption();
        updateTurnHint();
      }
    });
  }
}

// facing front at the default size, with no spin or pinch in progress
function resetView() {
  if (frontTween) {
    clearTimeout(frontTween.fallbackTimer);
    const prevResolve = frontTween.resolve;
    frontTween = null;
    prevResolve();
  }
  spinVelocity = 0;
  rotationY = 0;
  rotationX = 0;
  zoom = 1;
  zoomTarget = 1;
  panX = 0;
  panY = 0;
  panTargetX = 0;
  panTargetY = 0;
  pinch = null;
  noteInteraction();
}

// the current bouquet fades out and the next one blooms in its place
function switchBouquet(step) {
  const maxIdx = maxNavIndex();
  if (step > 0) {
    const next = activeBouquetIndex + step;
    if (next > maxIdx) {
      return;
    }
    goToBouquet(next);
  } else if (step < 0) {
    const prev = Math.min(activeBouquetIndex + step, maxIdx);
    if (prev >= 0) {
      goToBouquet(prev);
    }
  }
}

function goToBouquet(target) {
  if (
    target === activeBouquetIndex ||
    target < 0 ||
    target >= garden.length ||
    target > maxNavIndex() ||
    !introDismissed ||
    isLetterOpen ||
    isAnimating ||
    switchTimer
  ) {
    return;
  }

  const swap = () => {
    switchTimer = null;
    setActiveBouquet(target);
    bloomStarted = true;
    bloomTime = isActiveLocked() ? BLOOM_DURATION : 0;
    explicitBloomReplay = !isActiveLocked();
    lastFrameTime = performance.now();
    renderCurrentFrame();
    if (bouquetCanvas) {
      bouquetCanvas.classList.remove('is-switching');
    }
    startLoop();
  };

  if (prefersReducedMotion() || !bouquetCanvas) {
    swap();
    return;
  }
  bouquetCanvas.classList.add('is-switching');
  switchTimer = setTimeout(swap, SWITCH_FADE_MS);
}

function returnToStart() {
  if (!introOverlay || !introDismissed || isLetterOpen || isAnimating) {
    return;
  }
  if (switchTimer) {
    clearTimeout(switchTimer);
    switchTimer = null;
  }
  if (introHideTimer) {
    clearTimeout(introHideTimer);
    introHideTimer = null;
  }
  if (bouquetCanvas) {
    bouquetCanvas.classList.remove('is-switching');
  }

  clearCelebrationTimers();
  hideBloomWhisper();
  applyMusic(); // stops the song

  introDismissed = false;
  bloomStarted = false;
  explicitBloomReplay = false;
  bloomTime = 0;
  butterflyPresence = 0;
  resetView();
  updateIntroMeta();

  introOverlay.hidden = false;
  void introOverlay.offsetWidth;
  introOverlay.classList.remove('is-dismissed');
  setBackgroundInert(true);

  updatePreviewControls();
  updateWhisperProgress();
  updateBloomCaption();
  updateTurnHint();
  renderCurrentFrame();

  if (startBloomBtn && typeof startBloomBtn.focus === 'function') {
    try {
      startBloomBtn.focus({ preventScroll: true });
    } catch {
      startBloomBtn.focus();
    }
  }
}

// ---------------------------------------------------------------------------
// 6c. The garden grid: every bouquet as a small turning tile
// ---------------------------------------------------------------------------
const GRID_FRAME_MS = 66; // tiles redraw at about 15 frames a second
const GRID_TURN_S = 16; // seconds for one full turn of a tile
let gardenTiles = null;
let gardenTileEls = [];
let isGardenGridOpen = false;
let gridRafId = null;
let gridLastDraw = 0;
let gridStartTime = 0;
let gridHideTimer = null;

// earliest upcoming locked bouquet (preferring valid dates over unreadable ones)
function findNextLockedIndex() {
  const dated = garden.findIndex((b) => !isBouquetOpen(b) && Boolean(parseDate(b.opensOn)));
  return dated !== -1 ? dated : garden.findIndex((b) => !isBouquetOpen(b));
}

function createTileLockIcon() {
  const wrap = document.createElement('span');
  wrap.className = 'garden-tile-lock';
  wrap.setAttribute('aria-hidden', 'true');
  wrap.hidden = true;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '16');
  svg.setAttribute('height', '16');
  svg.setAttribute('focusable', 'false');
  const rect = document.createElementNS(ns, 'rect');
  rect.setAttribute('x', '5');
  rect.setAttribute('y', '11');
  rect.setAttribute('width', '14');
  rect.setAttribute('height', '10');
  rect.setAttribute('rx', '2');
  const shackle = document.createElementNS(ns, 'path');
  shackle.setAttribute('d', 'M8 11V7a4 4 0 0 1 8 0v4');
  svg.append(rect, shackle);
  wrap.append(svg);
  return wrap;
}

function buildGardenGrid() {
  if (!gardenGridList || gardenTileEls.length) {
    return;
  }
  gardenTiles = createGardenTiles();
  gardenTileEls = garden.map((bouquet, index) => {
    const item = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'garden-tile';
    btn.dataset.index = String(index);
    const stage = document.createElement('span');
    stage.className = 'garden-tile-stage';
    const art = document.createElement('canvas');
    art.className = 'garden-tile-art';
    art.setAttribute('aria-hidden', 'true');
    const lock = createTileLockIcon();
    stage.append(art, lock);
    const occasion = document.createElement('span');
    occasion.className = 'garden-tile-occasion';
    const date = document.createElement('span');
    date.className = 'garden-tile-date';
    const countdown = document.createElement('span');
    countdown.className = 'garden-tile-countdown';
    const badge = document.createElement('span');
    badge.className = 'garden-tile-new';
    badge.textContent = 'new';
    badge.setAttribute('aria-hidden', 'true');
    btn.append(stage, badge, occasion, date, countdown);
    btn.addEventListener('click', () => {
      if (!isBouquetOpen(garden[index])) {
        return;
      }
      closeGardenGrid({ restoreFocus: false });
      focusCanvas();
      goToBouquet(index);
    });
    item.append(btn);
    gardenGridList.append(item);
    return { item, btn, stage, art, lock, occasion, date, countdown, badge };
  });
  if (gardenGridList.parentElement && !document.getElementById('garden-grid-foot')) {
    gardenGridList.parentElement.append(buildGridFoot());
  }
}

// occasion, date and locked state can change while the page is open (midnight)
function updateGardenTileText() {
  const nextLockedIndex = findNextLockedIndex();
  gardenTileEls.forEach((tile, index) => {
    const bouquet = garden[index];
    const open = isBouquetOpen(bouquet);
    const visible = open || index === nextLockedIndex;
    const dateText = formatOpensOn(bouquet);
    const countdown = formatCountdown(bouquet);
    const fresh = isNewBouquet(bouquet);
    tile.item.hidden = !visible;
    tile.btn.disabled = !open;
    tile.lock.hidden = open;
    tile.occasion.textContent = bouquet.occasion || '';
    tile.date.textContent = open ? dateText : `Opens ${dateText}`;
    tile.countdown.textContent = countdown;
    tile.countdown.hidden = !countdown;
    tile.badge.hidden = !fresh;
    tile.btn.classList.toggle('is-locked', !open);
    tile.btn.setAttribute('aria-current', open && index === activeBouquetIndex ? 'true' : 'false');
    const where = open && index === activeBouquetIndex ? ', showing now' : '';
    const when = open ? dateText : `opens ${dateText}${countdown ? `, ${countdown}` : ''}, locked`;
    tile.btn.setAttribute(
      'aria-label',
      `${bouquet.occasion || 'Bouquet'}, ${when}${fresh ? ', new' : ''}${where}`
    );
  });
  updateCalendarLink();
  updateGridLockButton();
}

// under the tiles: more is growing, and the dates for her calendar
function buildGridFoot() {
  const foot = document.createElement('footer');
  foot.id = 'garden-grid-foot';
  foot.className = 'garden-grid-foot';
  const note = document.createElement('p');
  note.className = 'garden-grid-more';
  note.textContent = 'More is growing.';
  const link = document.createElement('a');
  link.id = 'garden-calendar-link';
  link.className = 'garden-calendar-link';
  link.textContent = 'Add the next dates to your calendar';
  link.download = 'garden-dates.ics';
  link.href = '#';
  link.addEventListener('click', (e) => {
    const ics = buildCalendar();
    if (!ics) {
      e.preventDefault();
      return;
    }
    if (calendarUrl) {
      URL.revokeObjectURL(calendarUrl);
    }
    calendarUrl = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
    link.href = calendarUrl;
  });
  const lockBtn = document.createElement('button');
  lockBtn.id = 'garden-lock-btn';
  lockBtn.type = 'button';
  lockBtn.className = 'garden-lock-btn';
  lockBtn.textContent = 'Lock letters on this device';
  lockBtn.hidden = !(hasEncryption() && Boolean(vaultKey) && !isPreviewMode);
  lockBtn.addEventListener('click', () => {
    clearSavedVaultKey();
    closeGardenGrid({ restoreFocus: false });
    window.location.reload();
  });
  foot.append(note, link, lockBtn);
  return foot;
}

let calendarUrl = null;

function upcomingBouquets() {
  return garden.filter((b) => !isBouquetOpen(b) && parseDate(b.opensOn));
}

function updateCalendarLink() {
  const link = document.getElementById('garden-calendar-link');
  if (link) {
    link.hidden = upcomingBouquets().length === 0;
  }
}

function icsEscape(text) {
  return String(text).replace(/\\/g, '\\\\').replace(/[,;]/g, (c) => `\\${c}`).replace(/\n/g, '\\n');
}

// all-day events on each upcoming opening day, with a reminder at 9 in the
// morning; titles name only the occasion, never what's inside
function buildCalendar() {
  const upcoming = upcomingBouquets();
  if (!upcoming.length) {
    return '';
  }
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const pageUrl = `${window.location.origin}${window.location.pathname}`;
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//for-you//garden//EN',
    'CALSCALE:GREGORIAN',
  ];
  upcoming.forEach((b) => {
    const opens = parseDate(b.opensOn);
    const end = new Date(opens.getFullYear(), opens.getMonth(), opens.getDate() + 1);
    const day = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    const title = `${b.occasion || 'A bouquet'} bouquet opens`;
    lines.push(
      'BEGIN:VEVENT',
      `UID:${b.id}-${day(opens)}@for-you`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${day(opens)}`,
      `DTEND;VALUE=DATE:${day(end)}`,
      `SUMMARY:${icsEscape(title)}`,
      `DESCRIPTION:${icsEscape(`Something is waiting in the garden: ${pageUrl}`)}`,
      `URL:${pageUrl}?bouquet=${encodeURIComponent(b.id)}`,
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${icsEscape(title)}`,
      'TRIGGER;RELATED=START:PT9H',
      'END:VALARM',
      'END:VEVENT'
    );
  });
  lines.push('END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}

function drawGardenTiles(now) {
  const still = prefersReducedMotion();
  const turn = still ? 0.35 : (((now - gridStartTime) / 1000) / GRID_TURN_S) * TWO_PI;
  const viewH = window.innerHeight || 900;
  gardenTileEls.forEach((tile, index) => {
    if (tile.item.hidden) {
      return;
    }
    const rect = tile.item.getBoundingClientRect();
    if (rect.bottom < -40 || rect.top > viewH + 40) {
      return;
    }
    const bouquet = garden[index];
    const open = isBouquetOpen(bouquet);
    gardenTiles.draw(tile.art, {
      flower: open ? bouquetFlower(bouquet) : rawBouquetFlower(bouquet),
      palette: bouquetPalette(bouquet),
      // each tile starts at its own angle so the row doesn't turn in lockstep
      rotationY: turn + index * 0.9,
      bloomT: BLOOM_DURATION,
      shadow: !open,
    });
  });
}

function gridTick(now) {
  gridRafId = null;
  if (!isGardenGridOpen) {
    return;
  }
  if (now - gridLastDraw >= GRID_FRAME_MS) {
    gridLastDraw = now;
    drawGardenTiles(now);
  }
  if (!prefersReducedMotion() && !document.hidden) {
    gridRafId = requestAnimationFrame(gridTick);
  }
}

// With reduced motion there is no redraw loop, so tiles that scroll or resize
// into view are drawn here instead.
let gridStillPending = false;
function redrawStillGrid() {
  if (!isGardenGridOpen || !prefersReducedMotion() || gridStillPending) {
    return;
  }
  gridStillPending = true;
  requestAnimationFrame(() => {
    gridStillPending = false;
    if (isGardenGridOpen) {
      drawGardenTiles(performance.now());
    }
  });
}

function openGardenGrid() {
  if (!gardenGrid || isGardenGridOpen || !introDismissed || isLetterOpen || isAnimating) {
    return;
  }
  buildGardenGrid();
  updateGardenTileText();
  if (gridHideTimer) {
    clearTimeout(gridHideTimer);
    gridHideTimer = null;
  }
  isGardenGridOpen = true;
  gardenGrid.hidden = false;
  void gardenGrid.offsetWidth;
  gardenGrid.classList.add('is-open');
  gardenGrid.scrollTop = 0;
  if (gardenTiles && typeof gardenTiles.invalidateSizes === 'function') {
    gardenTiles.invalidateSizes();
  }
  if (gardenGridBtn) {
    gardenGridBtn.setAttribute('aria-expanded', 'true');
  }
  setBackgroundInert(true);
  hideBloomWhisper();
  stopLoop();

  gridStartTime = performance.now();
  gridLastDraw = 0;
  drawGardenTiles(gridStartTime);
  if (gridRafId === null && !prefersReducedMotion()) {
    gridRafId = requestAnimationFrame(gridTick);
  }

  const current = gardenTileEls[activeBouquetIndex];
  const canFocusCurrent = Boolean(current && !current.item.hidden && !current.btn.disabled);
  const focusTarget = canFocusCurrent ? current.btn : gardenGridCloseBtn;
  if (focusTarget) {
    try {
      focusTarget.focus({ preventScroll: true });
    } catch {
      focusTarget.focus();
    }
    if (canFocusCurrent) {
      current.btn.scrollIntoView({ block: 'nearest' });
    }
  }
}

function closeGardenGrid({ restoreFocus = true } = {}) {
  if (!gardenGrid || !isGardenGridOpen) {
    return;
  }
  isGardenGridOpen = false;
  if (gridRafId !== null) {
    cancelAnimationFrame(gridRafId);
    gridRafId = null;
  }
  gardenGrid.classList.remove('is-open');
  if (gardenGridBtn) {
    gardenGridBtn.setAttribute('aria-expanded', 'false');
  }
  setBackgroundInert(false);
  const hide = () => {
    gridHideTimer = null;
    if (!isGardenGridOpen) {
      gardenGrid.hidden = true;
    }
  };
  if (prefersReducedMotion()) {
    hide();
  } else {
    gridHideTimer = setTimeout(hide, 280);
  }
  lastFrameTime = performance.now();
  startLoop();
  if (restoreFocus && gardenGridBtn) {
    try {
      gardenGridBtn.focus({ preventScroll: true });
    } catch {
      gardenGridBtn.focus();
    }
  }
}

function focusCanvas() {
  if (bouquetCanvas && typeof bouquetCanvas.focus === 'function') {
    try {
      bouquetCanvas.focus({ preventScroll: true });
    } catch {
      bouquetCanvas.focus();
    }
  }
}

// ---------------------------------------------------------------------------
// 7. Pointer input, breeze, tilt and UI event wiring
// ---------------------------------------------------------------------------
function updateParallaxFromClient(clientX, clientY) {
  if (!bouquetCanvas || prefersReducedMotion()) {
    return;
  }
  const rect = bouquetCanvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) {
    return;
  }
  const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
  const ny = ((clientY - rect.top) / rect.height) * 2 - 1;
  targetParallaxX = clamp(nx, -1, 1);
  targetParallaxY = clamp(ny, -1, 1);
}

function isInteractiveId(id) {
  if (!model) {
    return false;
  }
  if (isActiveLocked()) {
    return id > 0;
  }
  const isLily = id >= ID.LILY_BASE && id < ID.LILY_BASE + LILY_TOTAL;
  const isBud = id === ID.BUD;
  const isEnvelope = id === ID.ENVELOPE && model.isEnvelopeVisible(bloomTime);
  return isLily || isBud || isEnvelope || id === ID.BUTTERFLY;
}

function handleCanvasTap(clientX, clientY) {
  if (!renderer || !model || isLetterOpen || isAnimating || !introDismissed || switchTimer) {
    return;
  }
  const cell = renderer.clientToCell(clientX, clientY);
  if (!cell || !Number.isFinite(cell.x) || !Number.isFinite(cell.y)) {
    return;
  }

  const id = renderer.sampleId(cell.x, cell.y);

  if (isActiveLocked()) {
    // a locked bouquet is a shadowed silhouette; tapping it says when the flowers come
    if (id > 0) {
      renderer.ripple(cell.x, cell.y);
      showWhisperText(`The flowers arrive ${formatOpensOn(config)}`, {
        duration: WHISPER_DURATION_MS,
        celebration: false,
      });
    }
    return;
  }

  if (id === ID.ENVELOPE && model.isEnvelopeVisible(bloomTime)) {
    openLetter('envelope');
  } else if (id >= ID.LILY_BASE && id < ID.LILY_BASE + LILY_TOTAL) {
    // back lilies reuse a front whisper so the easter egg still counts five
    const whisperIndex = model.getLilyWhisperIndex(id - ID.LILY_BASE);
    if (isBouquetSealed(config)) {
      if (hasEncryption()) {
        openPassphraseModal('vault', () => {
          if (isBouquetSealed(config)) {
            return;
          }
          if (renderer) {
            renderer.ripple(cell.x, cell.y);
          }
          revealWhisper(whisperIndex);
        });
      }
      return;
    }
    renderer.ripple(cell.x, cell.y);
    revealWhisper(whisperIndex);
  } else if (id === ID.BUD) {
    if (isBouquetSealed(config)) {
      if (hasEncryption()) {
        openPassphraseModal('vault', () => {
          if (isBouquetSealed(config)) {
            return;
          }
          if (renderer) {
            renderer.ripple(cell.x, cell.y);
          }
          showWhisperText(
            config.budWhisper || 'Still blooming, like everything ahead of us.',
            { duration: WHISPER_DURATION_MS, celebration: false }
          );
        });
      }
      return;
    }
    renderer.ripple(cell.x, cell.y);
    showWhisperText(
      config.budWhisper || 'Still blooming, like everything ahead of us.',
      { duration: WHISPER_DURATION_MS, celebration: false }
    );
  } else if (id === ID.BUTTERFLY) {
    // the tapped butterfly darts away then loops back
    renderer.ripple(cell.x, cell.y);
    startleButterfly(model.pickButterfly(cell.x, cell.y));
  } else if (id === ID.WRAP || id === ID.STEM) {
    renderer.ripple(cell.x, cell.y);
  }
}

function endDrag(allowFlick) {
  if (isDragging) {
    const sinceMove = lastDragMove ? performance.now() - lastDragMove.time : Infinity;
    if (!allowFlick || sinceMove > FLICK_HOLD_MS || prefersReducedMotion()) {
      spinVelocity = 0;
    }
    noteInteraction();
  }
  isDragging = false;
  isPointerDown = false;
  dragStart = null;
  lastDragMove = null;
  if (bouquetCanvas) {
    bouquetCanvas.classList.remove('is-dragging');
  }
}

function resetPointerDrag() {
  endDrag(false);
}

// horizontal drag turns pitch follows vertical drag and fast drags rustle the breeze
function handleDragMove(e, cell, id) {
  if (!isPointerDown || !dragStart || isRotationLocked()) {
    return;
  }
  const now = performance.now();

  if (!isDragging) {
    const moved = Math.hypot(e.clientX - dragStart.x, e.clientY - dragStart.y);
    if (moved <= CLICK_DRAG_THRESHOLD_PX) {
      return;
    }
    isDragging = true;
    if (lastPointerDown) {
      lastPointerDown.dragged = true;
    }
    bouquetCanvas.classList.add('is-dragging');
    try {
      bouquetCanvas.setPointerCapture(e.pointerId);
    } catch {
      // capture is optional
    }
    markTurned();
  }

  const rect = bouquetCanvas.getBoundingClientRect();
  const w = Math.max(1, rect.width);
  const h = Math.max(1, rect.height);
  const dx = e.clientX - lastDragMove.x;
  const dy = e.clientY - lastDragMove.y;
  const dtMs = Math.max(8, now - lastDragMove.time);

  const dYaw = (dx / w) * (TWO_PI / DRAG_WIDTHS_PER_TURN);
  rotationY += dYaw;
  rotationX = clamp(rotationX + (dy / h) * PITCH_PER_HEIGHT, -PITCH_LIMIT, PITCH_LIMIT);

  // smoothed angular velocity for the flick on release
  const instVel = clamp(dYaw / (dtMs / 1000), -MAX_SPIN_SPEED, MAX_SPIN_SPEED);
  spinVelocity = spinVelocity * 0.4 + instVel * 0.6;
  noteInteraction();

  // breeze only as a light side effect of fast drags
  const speed = Math.hypot(dx, dy) / dtMs;
  if (speed > BREEZE_DRAG_SPEED && !prefersReducedMotion()) {
    const excess = (speed - BREEZE_DRAG_SPEED) / speed;
    breezeVx = clamp(breezeVx + (dx / dtMs) * BREEZE_DRAG_GAIN * excess, -3.2, 3.2);
    breezeVy = clamp(breezeVy + (dy / dtMs) * BREEZE_DRAG_GAIN * 0.5 * excess, -2, 2);
    if (cell && now - lastSwipeRippleTime >= 160 && id !== ID.NONE) {
      renderer.ripple(cell.x, cell.y);
      lastSwipeRippleTime = now;
    }
  }

  lastDragMove = { x: e.clientX, y: e.clientY, time: now };
  if (rafId === null) {
    renderCurrentFrame();
  }
}

function bindCanvasEvents() {
  if (!bouquetCanvas) {
    return;
  }

  bouquetCanvas.addEventListener('pointermove', (e) => {
    if (!renderer || !model || isLetterOpen || !introDismissed) {
      if (renderer) {
        renderer.setHover(null);
      }
      bouquetCanvas.classList.remove('is-interactive-hover');
      return;
    }

    pointerParallaxActive = true;
    updateParallaxFromClient(e.clientX, e.clientY);

    const cell = renderer.clientToCell(e.clientX, e.clientY);
    const validCell = cell && Number.isFinite(cell.x) && Number.isFinite(cell.y);
    let id = ID.NONE;
    if (validCell) {
      renderer.setHover(cell.x, cell.y);
      id = renderer.sampleId(cell.x, cell.y);
      bouquetCanvas.classList.toggle('is-interactive-hover', !isDragging && isInteractiveId(id));
    } else {
      renderer.setHover(null);
      bouquetCanvas.classList.remove('is-interactive-hover');
    }

    if (activePointers.has(e.pointerId)) {
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    if (pinch) {
      updatePinch();
      return;
    }
    handleDragMove(e, validCell ? cell : null, id);
  });

  bouquetCanvas.addEventListener('pointerleave', () => {
    pointerParallaxActive = false;
    targetParallaxX = 0;
    targetParallaxY = 0;
    if (!isDragging) {
      lastPointerDown = null;
      resetPointerDrag();
    }
    if (renderer) {
      renderer.setHover(null);
    }
    bouquetCanvas.classList.remove('is-interactive-hover');
  });

  bouquetCanvas.addEventListener('pointercancel', () => {
    pointerParallaxActive = false;
    targetParallaxX = 0;
    targetParallaxY = 0;
    lastPointerDown = null;
    resetPointerDrag();
    if (renderer) {
      renderer.setHover(null);
    }
    bouquetCanvas.classList.remove('is-interactive-hover');
  });

  bouquetCanvas.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') {
      return;
    }
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointers.size >= 2) {
      if (canZoom()) {
        startPinch();
      }
      return;
    }
    const now = performance.now();
    // any touch stops the auto turn and catches a spinning bouquet
    noteInteraction();
    spinVelocity = 0;
    isPointerDown = true;
    isDragging = false;
    dragStart = { x: e.clientX, y: e.clientY };
    lastDragMove = { x: e.clientX, y: e.clientY, time: now };
    lastPointerDown = {
      x: e.clientX,
      y: e.clientY,
      pointerType: e.pointerType,
      dragged: false,
    };
  });

  const releasePointer = (e) => {
    activePointers.delete(e.pointerId);
    if (pinch && activePointers.size < 2) {
      // stay still until every finger lifts so the turn never jumps after a pinch
      pinch = null;
      isPointerDown = false;
    }
  };

  bouquetCanvas.addEventListener('wheel', handleWheelZoom, { passive: false });

  window.addEventListener('pointerup', (e) => {
    releasePointer(e);
    endDrag(true);
    if (e.pointerType === 'touch') {
      pointerParallaxActive = false;
      targetParallaxX = 0;
      targetParallaxY = 0;
      if (renderer) {
        renderer.setHover(null);
      }
      if (bouquetCanvas) {
        bouquetCanvas.classList.remove('is-interactive-hover');
      }
    }
  });

  window.addEventListener('pointercancel', (e) => {
    releasePointer(e);
    resetPointerDrag();
  });

  bouquetCanvas.addEventListener('click', (e) => {
    if (lastPointerDown) {
      const dx = e.clientX - lastPointerDown.x;
      const dy = e.clientY - lastPointerDown.y;
      const dist = Math.hypot(dx, dy);
      const dragged = lastPointerDown.dragged;
      lastPointerDown = null;
      if (dragged || dist > CLICK_DRAG_THRESHOLD_PX) {
        return;
      }
    }
    // hit testing samples the idCtx of the current rotated frame
    handleCanvasTap(e.clientX, e.clientY);
  });

  bouquetCanvas.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openLetter('envelope');
    } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !isRotationLocked()) {
      // keyboard turning in fifteen degree steps
      e.preventDefault();
      noteInteraction();
      spinVelocity = 0;
      rotationY += (e.key === 'ArrowLeft' ? -1 : 1) * (Math.PI / 12);
      markTurned();
      renderCurrentFrame();
    } else if ((e.key === '+' || e.key === '=' || e.key === '-' || e.key === '_') && canZoom()) {
      // keyboard zoom around the bouquet center
      e.preventDefault();
      const factor = e.key === '-' || e.key === '_' ? 1 / 1.2 : 1.2;
      const [z, x, y] = computeZoomAt(zoomTarget, panTargetX, panTargetY, zoomTarget * factor, 0, 0);
      noteInteraction();
      applyZoomImmediate(z, x, y);
    }
  });

  // Small parallax from device tilt on phones; never asks for the iOS motion permission
  if (
    typeof window !== 'undefined' &&
    'DeviceOrientationEvent' in window &&
    typeof window.DeviceOrientationEvent?.requestPermission !== 'function'
  ) {
    window.addEventListener(
      'deviceorientation',
      (e) => {
        if (prefersReducedMotion() || pointerParallaxActive || isLetterOpen || !introDismissed) {
          return;
        }
        if (typeof e.gamma === 'number' && typeof e.beta === 'number') {
          const gx = clamp(e.gamma / 28, -1, 1);
          const by = clamp((e.beta - 45) / 28, -1, 1);
          targetParallaxX = gx * 0.65;
          targetParallaxY = by * 0.65;
        }
      },
      { passive: true }
    );
  }
}

function bindEvents() {
  bindCanvasEvents();

  if (introOverlay) {
    introOverlay.addEventListener('click', () => {
      startBloomFromIntro();
    });
    introOverlay.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        startBloomFromIntro();
      }
    });
  }

  if (startBloomBtn) {
    startBloomBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      startBloomFromIntro();
    });
  }

  if (bloomAgainBtn) {
    bloomAgainBtn.addEventListener('click', () => {
      replayBloom();
    });
  }

  if (backToStartBtn) {
    backToStartBtn.addEventListener('click', () => {
      returnToStart();
    });
  }

  if (gardenGridBtn) {
    gardenGridBtn.addEventListener('click', () => {
      openGardenGrid();
    });
  }

  if (gardenGridCloseBtn) {
    gardenGridCloseBtn.addEventListener('click', () => {
      closeGardenGrid();
    });
  }

  if (secretPreviewBtn) {
    secretPreviewBtn.addEventListener('click', () => {
      if (!introDismissed || isOgMode || isPreviewMode || isLetterOpen || isGardenGridOpen || passphraseState) {
        return;
      }
      const now = performance.now();
      secretTapTimes = secretTapTimes.filter((t) => now - t <= SECRET_TAP_WINDOW_MS);
      secretTapTimes.push(now);
      if (secretTapTimes.length >= SECRET_TAP_COUNT) {
        secretTapTimes = [];
        openPassphraseModal('preview');
      }
    });
  }

  if (gardenGrid) {
    gardenGrid.addEventListener('scroll', redrawStillGrid, { passive: true });
  }

  if (adminOpenBtn) {
    adminOpenBtn.addEventListener('click', () => {
      openAdminEditor();
    });
  }

  if (previewExitBtn) {
    previewExitBtn.addEventListener('click', () => {
      exitPreviewMode();
    });
  }

  if (passphraseToggleBtn && passphraseInput) {
    passphraseToggleBtn.addEventListener('click', () => {
      const show = passphraseInput.type === 'password';
      passphraseInput.type = show ? 'text' : 'password';
      passphraseToggleBtn.setAttribute('aria-pressed', show ? 'true' : 'false');
      passphraseToggleBtn.setAttribute('aria-label', show ? 'Hide passphrase' : 'Show passphrase');
      passphraseToggleBtn.textContent = show ? 'Hide' : 'Show';
      passphraseInput.focus();
    });
  }

  if (passphraseCancelBtn) {
    passphraseCancelBtn.addEventListener('click', () => {
      closePassphraseModal();
    });
  }

  if (passphraseBackdrop) {
    passphraseBackdrop.addEventListener('click', (e) => {
      if (e.target === passphraseBackdrop) {
        closePassphraseModal();
      }
    });
  }

  if (passphraseForm) {
    passphraseForm.addEventListener('submit', handlePassphraseSubmit);
  }

  if (prevBouquetBtn) {
    prevBouquetBtn.addEventListener('click', () => {
      switchBouquet(-1);
    });
  }

  if (nextBouquetBtn) {
    nextBouquetBtn.addEventListener('click', () => {
      switchBouquet(1);
    });
  }

  if (openLetterBtn) {
    openLetterBtn.addEventListener('click', () => {
      openLetter('button');
    });
  }

  if (letterReplyBtn) {
    letterReplyBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      sendHeart();
    });
  }

  if (letterPrintBtn) {
    letterPrintBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      printLetter();
    });
  }

  if (letterCloseBtn) {
    letterCloseBtn.addEventListener('click', () => {
      closeLetter();
    });
  }

  if (letterPrevBtn) {
    letterPrevBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      turnLetterPage(-1);
    });
  }

  if (letterNextBtn) {
    letterNextBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      turnLetterPage(1);
    });
  }

  if (letterPhoto) {
    letterPhoto.addEventListener('error', () => {
      if (letterPhotoWrap) {
        letterPhotoWrap.hidden = true;
      }
    });
  }

  if (letterBackdrop) {
    letterBackdrop.addEventListener('click', (e) => {
      if (e.target === letterBackdrop) {
        closeLetter();
      }
    });
  }

  if (letterModal) {
    // horizontal swipe on the letter turns pages vertical swipes still scroll it
    let letterSwipe = null;
    let lastLetterSwipeAt = 0;
    letterModal.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') {
        return;
      }
      letterSwipe = { x: e.clientX, y: e.clientY, time: performance.now() };
    });
    letterModal.addEventListener('pointerup', (e) => {
      if (!letterSwipe) {
        return;
      }
      const dx = e.clientX - letterSwipe.x;
      const dy = e.clientY - letterSwipe.y;
      const quick = performance.now() - letterSwipe.time < 900;
      letterSwipe = null;
      if (quick && Math.abs(dx) > LETTER_SWIPE_PX && Math.abs(dx) > Math.abs(dy) * 1.4) {
        lastLetterSwipeAt = performance.now();
        turnLetterPage(dx < 0 ? 1 : -1);
      }
    });
    letterModal.addEventListener('pointercancel', () => {
      letterSwipe = null;
    });

    letterModal.addEventListener('click', (e) => {
      if (
        e.target.closest('#letter-close-btn') ||
        e.target.closest('#letter-nav') ||
        e.target.closest('#letter-actions')
      ) {
        return;
      }
      if (performance.now() - lastLetterSwipeAt < 400) {
        return;
      }
      setAllLinesVisible(true);
    });
  }

  document.addEventListener('keydown', (e) => {
    if (isAdminEditorOpen()) {
      if (e.key === 'Escape') {
        e.preventDefault();
        adminEditor.close();
      }
      return;
    }
    if (passphraseBackdrop && !passphraseBackdrop.hidden && passphraseModal) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closePassphraseModal();
      } else if (e.key === 'Tab') {
        trapFocus(passphraseModal, e);
      }
      return;
    }
    if (isGardenGridOpen && gardenGrid) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeGardenGrid();
      } else if (e.key === 'Tab') {
        trapFocus(gardenGrid, e);
      }
      return;
    }
    if (isLetterOpen && letterModal) {
      if (e.key === 'Escape') {
        closeLetter();
        return;
      }
      if (e.key === 'Tab') {
        trapFocus(letterModal, e);
        return;
      }
      if (
        (e.key === 'ArrowLeft' || e.key === 'ArrowRight') &&
        !/INPUT|TEXTAREA|SELECT/.test(e.target?.tagName || '')
      ) {
        if (getLetterPages().length > 1) {
          e.preventDefault();
          turnLetterPage(e.key === 'ArrowRight' ? 1 : -1);
        }
      }
      return;
    }

    if (!introDismissed && introOverlay && !introOverlay.hidden && !isOgMode) {
      if (e.key === 'Tab') {
        trapFocus(introOverlay, e);
      }
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopLoop();
    } else {
      lastFrameTime = performance.now();
      markActivity();
      refreshLockState();
      startLoop();
      if (isGardenGridOpen && gridRafId === null && !prefersReducedMotion()) {
        gridRafId = requestAnimationFrame(gridTick);
      }
    }
  });

  // back from another app or the back-forward cache: the date may have moved on
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) {
      refreshLockState();
    }
  });
  window.addEventListener('focus', refreshLockState);

  if (reducedMotionQuery && typeof reducedMotionQuery.addEventListener === 'function') {
    reducedMotionQuery.addEventListener('change', () => {
      if (prefersReducedMotion()) {
        // leave the intro up if it is still waiting and jump a started bloom to its end
        explicitBloomReplay = false;
        if (bloomStarted) {
          bloomTime = bloomEnd();
        }
        elapsedTime = 0;
        parallaxX = 0;
        parallaxY = 0;
        targetParallaxX = 0;
        targetParallaxY = 0;
        breezeX = 0;
        breezeY = 0;
        breezeVx = 0;
        breezeVy = 0;
        spinVelocity = 0;
        autoBlend = 0;
        updateWhisperProgress();
        updateBloomCaption();
        updateTurnHint();
        renderCurrentFrame();
        stopLoop();
      } else {
        lastFrameTime = performance.now();
        updateWhisperProgress();
        updateBloomCaption();
        updateTurnHint();
        startLoop();
      }
    });
  }
}

// ---------------------------------------------------------------------------
// Startup and debug handle
// ---------------------------------------------------------------------------
// the canvas focus ring only shows for keyboard users, not after a tap
window.addEventListener('keydown', () => document.body.classList.add('uses-keyboard'), true);
window.addEventListener('pointerdown', () => document.body.classList.remove('uses-keyboard'), true);
['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'].forEach((type) => {
  window.addEventListener(type, markActivity, { capture: true, passive: true });
});

// messages she found here on an earlier visit
(foundByBouquet.get(config.id) || []).forEach((i) => discoveredLilies.add(i));
celebrationTriggered = discoveredLilies.size >= LILY_COUNT;

initCopy();
initIntroOverlay();
updatePreviewControls();
initBouquetStage();
initMusicPlayer();
applyBouquetCopy();
bindEvents();
scheduleClockCheck();
restoreSavedVaultKey();

// test handle, only in dev or with ?debug=1
if (isDebugMode) {
  window.__BOUQUET__ = {
    model,
    renderer,
    skipIntro: startBloomFromIntro,
    openGarden: openGardenGrid,
    refreshClock: refreshLockState,
    getState: () => ({
      resting: isResting,
      bouquet: config.id,
      locked: isActiveLocked(),
      preview: isPreviewMode,
      vaultUnlocked: Boolean(vaultKey),
      flower: bouquetFlower(config),
      gardenOpen: isGardenGridOpen,
      t: bloomTime,
      time: elapsedTime,
      bloomDone: bloomTime >= BLOOM_DURATION,
      introDismissed,
      letterOpen: isLetterOpen,
      envelopeOpen,
      letterRise,
      discoveredCount: discoveredLilies.size,
      breezeX,
      breezeY,
      rotationY,
      rotationX,
      spinVelocity,
      zoom,
      panX,
      panY,
      butterflies: butterflyPresence,
      autoBlend,
      renderFrameCount,
    }),
    setZoom: (z, x = 0, y = 0) => {
      const [cz, cx, cy] = computeZoomAt(1, 0, 0, Number(z) || 1, 0, 0);
      applyZoomImmediate(cz, x || cx, y || cy);
      renderCurrentFrame();
    },
    setButterflies: (v) => {
      butterflyPresence = clamp(Number(v) || 0, 0, 1);
      renderCurrentFrame();
    },
    setRotation: (y, x = 0) => {
      rotationY = Number(y) || 0;
      rotationX = clamp(Number(x) || 0, -PITCH_LIMIT, PITCH_LIMIT);
      spinVelocity = 0;
      noteInteraction();
      renderCurrentFrame();
    },
    setBloomTime: (t) => {
      introDismissed = true;
      bloomStarted = true;
      if (introOverlay) {
        introOverlay.classList.add('is-dismissed');
        introOverlay.hidden = true;
      }
      setBackgroundInert(isLetterOpen);
      const clamped = clamp(Number(t) || 0, 0, BLOOM_DURATION);
      bloomTime = clamped;
      if (bloomTime >= BLOOM_DURATION) {
        explicitBloomReplay = false;
      }
      lastFrameTime = performance.now();
      updateWhisperProgress();
      updateBloomCaption();
      updateTurnHint();
      renderCurrentFrame();
    },
    setLetterRise: (v) => {
      letterRise = clamp(Number(v) || 0, 0, 1);
      renderCurrentFrame();
    },
  };
}
