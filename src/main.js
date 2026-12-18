import '../bouquet.js';
import { createBouquetModel, BLOOM_DURATION, ID } from './bouquetModel.js';
import { createAsciiRenderer } from './asciiRenderer.js';

const config = window.BOUQUET_CONFIG || {};
const art = window.BOUQUET_ART || {};

const LILY_COUNT = 5;
const WHISPER_DURATION_MS = 3800;
const ENVELOPE_OPEN_MS = 360;
const MODAL_CLOSE_MS = 260;
const ENVELOPE_CLOSE_MS = 340;
const MAX_FRAME_DT = 0.05;
const CLICK_DRAG_THRESHOLD_PX = 18;

const reducedMotionQuery = typeof window.matchMedia === 'function'
  ? window.matchMedia('(prefers-reduced-motion: reduce)')
  : null;

function prefersReducedMotion() {
  return Boolean(reducedMotionQuery && reducedMotionQuery.matches);
}

// DOM references
const heroEyebrow = document.getElementById('hero-eyebrow');
const heroTitle = document.getElementById('hero-title');
const heroSubtitle = document.getElementById('hero-subtitle');

const bouquetCanvas = document.getElementById('bouquet-canvas');
const bloomWhisper = document.getElementById('bloom-whisper');
const bloomAgainBtn = document.getElementById('bloom-again-btn');
const openLetterBtn = document.getElementById('open-letter-btn');

const letterBackdrop = document.getElementById('letter-backdrop');
const letterModal = document.getElementById('letter-modal');
const letterOccasion = document.getElementById('letter-occasion');
const letterCloseBtn = document.getElementById('letter-close-btn');
const letterFrameTop = document.getElementById('letter-frame-top');
const letterGreeting = document.getElementById('letter-greeting');
const letterBody = document.getElementById('letter-body');
const letterClosing = document.getElementById('letter-closing');
const letterSignature = document.getElementById('letter-signature');
const letterPostscript = document.getElementById('letter-postscript');
const letterFrameBottom = document.getElementById('letter-frame-bottom');

const musicDock = document.getElementById('music-dock');
const musicToggleBtn = document.getElementById('music-toggle-btn');
const musicTrackLabel = document.getElementById('music-track-label');
const musicPanel = document.getElementById('music-panel');
const musicEmbedSlot = document.getElementById('music-embed-slot');

// Animation & interaction state
let model = null;
let renderer = null;
let rafId = null;
let lastFrameTime = performance.now();
let resizePending = false;

let bloomTime = prefersReducedMotion() ? BLOOM_DURATION : 0;
let explicitBloomReplay = false;
let elapsedTime = 0;

let parallaxX = 0;
let parallaxY = 0;
let targetParallaxX = 0;
let targetParallaxY = 0;
let pointerParallaxActive = false;

let envelopeOpen = 0;
let envelopeAnimState = null;

let isAnimating = false;
let isLetterOpen = false;
let lastTriggerType = null; // 'envelope' | 'button'
let lineTimers = [];
let whisperTimer = null;
let embedMounted = false;
let lastPointerDown = null;

function wait(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

// ---------------------------------------------------------------------------
// 1. Initialize Page & Letter Copy from BOUQUET_CONFIG & BOUQUET_ART
// ---------------------------------------------------------------------------
function initCopy() {
  if (config.pageTitle) {
    document.title = config.pageTitle;
  }

  if (heroEyebrow && config.headerEyebrow) {
    heroEyebrow.textContent = config.headerEyebrow;
  }

  if (heroTitle) {
    const recipient = (config.recipient || '').trim();
    if (recipient) {
      heroTitle.textContent = /^for\s+/i.test(recipient) ? recipient : `For ${recipient}`;
    } else {
      heroTitle.textContent = 'For You';
    }
  }

  if (heroSubtitle && config.headerSubtitle) {
    heroSubtitle.textContent = config.headerSubtitle;
  }

  const letter = config.letter || {};
  if (letterOccasion) {
    letterOccasion.textContent = config.occasion || '';
  }
  if (letterGreeting) {
    letterGreeting.textContent = letter.greeting || '';
  }
  if (letterClosing) {
    letterClosing.textContent = letter.closing || '';
  }
  if (letterSignature) {
    letterSignature.textContent = letter.signature || config.sender || '';
  }
  if (letterPostscript) {
    letterPostscript.textContent = letter.postscript || '';
  }

  const frame = art.letterFrame || {};
  if (letterFrameTop && frame.top) {
    letterFrameTop.textContent = frame.top;
  }
  if (letterFrameBottom && frame.bottom) {
    letterFrameBottom.textContent = frame.bottom;
  }

  if (letterBody) {
    letterBody.replaceChildren();
    const paragraphs = Array.isArray(letter.paragraphs) ? letter.paragraphs : [];
    const frag = document.createDocumentFragment();
    for (let i = 0; i < paragraphs.length; i += 1) {
      const p = document.createElement('p');
      p.className = 'letter-line';
      p.textContent = paragraphs[i];
      frag.appendChild(p);
    }
    letterBody.appendChild(frag);
  }
}

// ---------------------------------------------------------------------------
// 2. Dense-ASCII Bouquet Render Loop & Envelope Tweening
// ---------------------------------------------------------------------------
function getRenderTime() {
  return prefersReducedMotion() ? 0 : elapsedTime;
}

function getModelOpts(cellAspect) {
  return {
    t: bloomTime,
    time: getRenderTime(),
    cellAspect,
    parallaxX,
    parallaxY,
    envelopeOpen
  };
}

function renderCurrentFrame() {
  if (!model || !renderer) {
    return;
  }
  const grid = renderer.getGrid();
  if (!grid || !grid.cols || !grid.rows) {
    return;
  }
  const sources = renderer.getSourceContexts();
  if (!sources || !sources.colorCtx || !sources.idCtx) {
    return;
  }
  const renderTime = getRenderTime();
  model.render(sources.colorCtx, sources.idCtx, grid.cols, grid.rows, getModelOpts(grid.cellAspect));
  renderer.draw(renderTime);
}

function animateEnvelopeOpen(toValue, durationMs) {
  const clampedTo = clamp(toValue, 0, 1);

  if (envelopeAnimState) {
    clearTimeout(envelopeAnimState.fallbackTimer);
    const prevResolve = envelopeAnimState.resolve;
    envelopeAnimState = null;
    prevResolve();
  }

  if (durationMs <= 0 || prefersReducedMotion()) {
    envelopeOpen = clampedTo;
    renderCurrentFrame();
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    const finish = () => {
      if (!envelopeAnimState || envelopeAnimState.finish !== finish) {
        return;
      }
      clearTimeout(envelopeAnimState.fallbackTimer);
      envelopeOpen = clampedTo;
      envelopeAnimState = null;
      resolve();
    };

    const fallbackTimer = setTimeout(finish, durationMs + 160);
    envelopeAnimState = {
      from: envelopeOpen,
      to: clampedTo,
      startTime: performance.now(),
      duration: durationMs,
      resolve,
      finish,
      fallbackTimer
    };
  });
}

function stepEnvelopeAnim(now) {
  if (!envelopeAnimState) {
    return;
  }
  const progress = clamp((now - envelopeAnimState.startTime) / envelopeAnimState.duration, 0, 1);
  // Ease-out cubic for crisp, natural paper flap motion
  const eased = 1 - Math.pow(1 - progress, 3);
  envelopeOpen = envelopeAnimState.from + (envelopeAnimState.to - envelopeAnimState.from) * eased;

  if (progress >= 1) {
    envelopeAnimState.finish();
  }
}

function tick(now) {
  const dt = clamp((now - lastFrameTime) / 1000, 0, MAX_FRAME_DT);
  lastFrameTime = now;

  const reduced = prefersReducedMotion();

  if (!reduced || explicitBloomReplay) {
    if (bloomTime < BLOOM_DURATION) {
      bloomTime = Math.min(BLOOM_DURATION, bloomTime + dt);
      if (bloomTime >= BLOOM_DURATION) {
        explicitBloomReplay = false;
      }
    } else {
      explicitBloomReplay = false;
    }
  }

  if (reduced) {
    elapsedTime = 0;
    parallaxX = 0;
    parallaxY = 0;
    targetParallaxX = 0;
    targetParallaxY = 0;
  } else {
    elapsedTime += dt;
    const damp = 1 - Math.exp(-dt * 7.5);
    parallaxX += (targetParallaxX - parallaxX) * damp;
    parallaxY += (targetParallaxY - parallaxY) * damp;
  }

  stepEnvelopeAnim(now);
  renderCurrentFrame();

  rafId = requestAnimationFrame(tick);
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
    renderCurrentFrame();
  });
}

function initBouquetStage() {
  if (!bouquetCanvas) {
    return;
  }

  model = createBouquetModel();
  renderer = createAsciiRenderer(bouquetCanvas, { reducedMotion: prefersReducedMotion });
  renderer.resize();

  bloomTime = prefersReducedMotion() ? BLOOM_DURATION : 0;
  elapsedTime = 0;
  lastFrameTime = performance.now();

  renderCurrentFrame();
  rafId = requestAnimationFrame(tick);

  window.addEventListener('resize', scheduleResize, { passive: true });
  if (window.visualViewport && typeof window.visualViewport.addEventListener === 'function') {
    window.visualViewport.addEventListener('resize', scheduleResize, { passive: true });
  }
}

// ---------------------------------------------------------------------------
// 3. Bloom Whispers & Bouquet Replay
// ---------------------------------------------------------------------------
function hideBloomWhisper() {
  if (whisperTimer) {
    clearTimeout(whisperTimer);
    whisperTimer = null;
  }
  if (bloomWhisper) {
    bloomWhisper.classList.remove('is-visible');
    bloomWhisper.textContent = '';
  }
}

function showBloomWhisper(bloomIndex) {
  if (!bloomWhisper) {
    return;
  }
  const whispers = Array.isArray(config.bloomWhispers) ? config.bloomWhispers : [];
  const text = whispers[bloomIndex];
  if (!text) {
    return;
  }

  if (whisperTimer) {
    clearTimeout(whisperTimer);
    whisperTimer = null;
  }

  bloomWhisper.textContent = text;
  bloomWhisper.classList.add('is-visible');

  whisperTimer = setTimeout(() => {
    bloomWhisper.classList.remove('is-visible');
    bloomWhisper.textContent = '';
    whisperTimer = null;
  }, WHISPER_DURATION_MS);
}

function replayBloom() {
  hideBloomWhisper();
  bloomTime = 0;
  explicitBloomReplay = true;
  lastFrameTime = performance.now();

  if (renderer) {
    renderer.setHover(null);
  }
  if (bouquetCanvas) {
    bouquetCanvas.classList.remove('is-interactive-hover');
  }
  renderCurrentFrame();
}

// ---------------------------------------------------------------------------
// 4. Letter Modal Open / Close State Machine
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
    const delay = 140 + i * 260;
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
  if (isAnimating || isLetterOpen || !letterBackdrop || !letterModal) {
    return;
  }
  isAnimating = true;
  lastTriggerType = triggerType || 'button';
  hideBloomWhisper();

  if (renderer) {
    renderer.setHover(null);
  }
  if (bouquetCanvas) {
    bouquetCanvas.classList.remove('is-interactive-hover');
  }

  try {
    setAllLinesVisible(false);
    letterBackdrop.classList.remove('is-closing');
    letterModal.classList.remove('is-open', 'is-closing');

    if (prefersReducedMotion()) {
      envelopeOpen = 1;
      renderCurrentFrame();
      letterBackdrop.hidden = false;
      letterModal.classList.add('is-open');
      setAllLinesVisible(true);
      isLetterOpen = true;
      isAnimating = false;
      if (letterCloseBtn) {
        letterCloseBtn.focus();
      }
      return;
    }

    // 1. Celebratory ripple at envelope center + smooth flap lift (0 -> 1)
    triggerEnvelopeRipple();
    await animateEnvelopeOpen(1, ENVELOPE_OPEN_MS);

    // 2. Open letter modal & stagger paragraphs in
    letterBackdrop.hidden = false;
    void letterModal.offsetWidth;
    letterModal.classList.add('is-open');
    isLetterOpen = true;
    isAnimating = false;

    if (letterCloseBtn) {
      letterCloseBtn.focus();
    }
    revealLinesStaggered();
  } catch (err) {
    console.error('Failed to open letter:', err);
    isAnimating = false;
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
      envelopeOpen = 0;
      renderCurrentFrame();
      isLetterOpen = false;
      isAnimating = false;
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

    // 2. Smoothly fold envelope flap closed (1 -> 0, ~340ms)
    await animateEnvelopeOpen(0, ENVELOPE_CLOSE_MS);

    isAnimating = false;
    restoreTriggerFocus();
  } catch (err) {
    console.error('Failed to close letter:', err);
    isLetterOpen = false;
    isAnimating = false;
  }
}

// ---------------------------------------------------------------------------
// 5. Music Mini-Player (#music-dock)
// ---------------------------------------------------------------------------
function parseMusicEmbed(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return null;
  }
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return null;
  }

  // Spotify: open.spotify.com/(intl-xx/)?(track|album|playlist)/<id>
  const spotifyMatch = trimmed.match(
    /open\.spotify\.com\/(?:intl-[a-z-]+\/)?(track|album|playlist)\/([a-zA-Z0-9]+)/i
  );
  if (spotifyMatch) {
    const kind = spotifyMatch[1].toLowerCase();
    const spotifyId = spotifyMatch[2];
    return {
      provider: 'spotify',
      embedUrl: `https://open.spotify.com/embed/${kind}/${spotifyId}?utm_source=generator&theme=0`,
      height: 152
    };
  }

  // YouTube: youtube.com/watch?v=<id>, youtu.be/<id>, youtube.com/shorts/<id>, youtube.com/embed/<id>, youtube.com/live/<id>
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
        height: 180
      };
    }
  } catch {
    // Invalid URL
  }

  return null;
}

function initMusicPlayer() {
  if (!musicDock || !musicToggleBtn || !musicPanel || !musicEmbedSlot) {
    return;
  }

  const music = config.music || {};
  const embedInfo = parseMusicEmbed(music.url);

  if (music.enabled === false || !embedInfo) {
    musicDock.hidden = true;
    return;
  }

  if (musicTrackLabel) {
    if (music.title && music.artist) {
      musicTrackLabel.textContent = `${music.title} — ${music.artist}`;
    } else {
      musicTrackLabel.textContent = music.title || music.label || 'Our Song';
    }
  }

  musicToggleBtn.addEventListener('click', () => {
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
}

// ---------------------------------------------------------------------------
// 6. Canvas Pointer, Tilt & UI Event Wiring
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
  const isLily = id >= ID.LILY_BASE && id < ID.LILY_BASE + LILY_COUNT;
  const isEnvelope = id === ID.ENVELOPE && model.isEnvelopeVisible(bloomTime);
  return isLily || isEnvelope;
}

function handleCanvasTap(clientX, clientY) {
  if (!renderer || !model || isLetterOpen || isAnimating) {
    return;
  }
  const cell = renderer.clientToCell(clientX, clientY);
  if (!cell || !Number.isFinite(cell.x) || !Number.isFinite(cell.y)) {
    return;
  }

  const id = renderer.sampleId(cell.x, cell.y);

  if (id === ID.ENVELOPE && model.isEnvelopeVisible(bloomTime)) {
    openLetter('envelope');
  } else if (id >= ID.LILY_BASE && id < ID.LILY_BASE + LILY_COUNT) {
    const lilyIndex = id - ID.LILY_BASE;
    renderer.ripple(cell.x, cell.y);
    showBloomWhisper(lilyIndex);
  } else if (id === ID.BUD || id === ID.WRAP || id === ID.STEM) {
    renderer.ripple(cell.x, cell.y);
  }
}

function bindCanvasEvents() {
  if (!bouquetCanvas) {
    return;
  }

  bouquetCanvas.addEventListener('pointermove', (e) => {
    if (!renderer || !model || isLetterOpen) {
      if (renderer) {
        renderer.setHover(null);
      }
      bouquetCanvas.classList.remove('is-interactive-hover');
      return;
    }

    pointerParallaxActive = true;
    updateParallaxFromClient(e.clientX, e.clientY);

    const cell = renderer.clientToCell(e.clientX, e.clientY);
    if (!cell || !Number.isFinite(cell.x) || !Number.isFinite(cell.y)) {
      renderer.setHover(null);
      bouquetCanvas.classList.remove('is-interactive-hover');
      return;
    }

    renderer.setHover(cell.x, cell.y);
    const id = renderer.sampleId(cell.x, cell.y);
    bouquetCanvas.classList.toggle('is-interactive-hover', isInteractiveId(id));
  });

  bouquetCanvas.addEventListener('pointerleave', () => {
    pointerParallaxActive = false;
    targetParallaxX = 0;
    targetParallaxY = 0;
    lastPointerDown = null;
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
    if (renderer) {
      renderer.setHover(null);
    }
    bouquetCanvas.classList.remove('is-interactive-hover');
  });

  bouquetCanvas.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') {
      return;
    }
    lastPointerDown = {
      x: e.clientX,
      y: e.clientY,
      pointerType: e.pointerType
    };
  });

  bouquetCanvas.addEventListener('pointerup', (e) => {
    if (e.pointerType === 'touch') {
      pointerParallaxActive = false;
      targetParallaxX = 0;
      targetParallaxY = 0;
      if (renderer) {
        renderer.setHover(null);
      }
      bouquetCanvas.classList.remove('is-interactive-hover');
    }
  });

  bouquetCanvas.addEventListener('click', (e) => {
    if (lastPointerDown) {
      const dx = e.clientX - lastPointerDown.x;
      const dy = e.clientY - lastPointerDown.y;
      const dist = Math.hypot(dx, dy);
      lastPointerDown = null;
      if (dist > CLICK_DRAG_THRESHOLD_PX) {
        return;
      }
    }
    handleCanvasTap(e.clientX, e.clientY);
  });

  bouquetCanvas.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openLetter('envelope');
    }
  });

  // Subtle passive device tilt parallax on mobile (never requests intrusive iOS permission)
  if (
    typeof window !== 'undefined' &&
    'DeviceOrientationEvent' in window &&
    typeof window.DeviceOrientationEvent?.requestPermission !== 'function'
  ) {
    window.addEventListener(
      'deviceorientation',
      (e) => {
        if (prefersReducedMotion() || pointerParallaxActive || isLetterOpen) {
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

  if (bloomAgainBtn) {
    bloomAgainBtn.addEventListener('click', () => {
      replayBloom();
    });
  }

  if (openLetterBtn) {
    openLetterBtn.addEventListener('click', () => {
      openLetter('button');
    });
  }

  if (letterCloseBtn) {
    letterCloseBtn.addEventListener('click', () => {
      closeLetter();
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
    letterModal.addEventListener('click', (e) => {
      if (e.target.closest('#letter-close-btn')) {
        return;
      }
      setAllLinesVisible(true);
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isLetterOpen) {
      closeLetter();
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      lastFrameTime = performance.now();
    }
  });

  if (reducedMotionQuery && typeof reducedMotionQuery.addEventListener === 'function') {
    reducedMotionQuery.addEventListener('change', () => {
      if (prefersReducedMotion()) {
        explicitBloomReplay = false;
        bloomTime = BLOOM_DURATION;
        elapsedTime = 0;
        parallaxX = 0;
        parallaxY = 0;
        targetParallaxX = 0;
        targetParallaxY = 0;
        renderCurrentFrame();
      } else {
        lastFrameTime = performance.now();
      }
    });
  }
}

// ---------------------------------------------------------------------------
// Bootstrap & Debug Handle
// ---------------------------------------------------------------------------
initCopy();
initBouquetStage();
initMusicPlayer();
bindEvents();

window.__BOUQUET__ = {
  model,
  renderer,
  getState: () => ({
    t: bloomTime,
    time: elapsedTime,
    bloomDone: bloomTime >= BLOOM_DURATION,
    letterOpen: isLetterOpen,
    envelopeOpen
  }),
  setBloomTime: (t) => {
    const clamped = clamp(Number(t) || 0, 0, BLOOM_DURATION);
    bloomTime = clamped;
    if (bloomTime >= BLOOM_DURATION) {
      explicitBloomReplay = false;
    }
    lastFrameTime = performance.now();
    renderCurrentFrame();
  }
};
