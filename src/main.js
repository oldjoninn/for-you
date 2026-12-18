import '../bouquet.js';
import { createBouquetScene, isWebGLAvailable } from './scene.js';
import { createFallback2D } from './fallback2d.js';

const config = window.BOUQUET_CONFIG || {};
const art = window.BOUQUET_ART || {};

const reducedMotionQuery = typeof window.matchMedia === 'function'
  ? window.matchMedia('(prefers-reduced-motion: reduce)')
  : null;

function prefersReducedMotion() {
  return Boolean(reducedMotionQuery && reducedMotionQuery.matches);
}

// DOM references
const ambientLayer = document.getElementById('ambient-layer');
const heroEyebrow = document.getElementById('hero-eyebrow');
const heroTitle = document.getElementById('hero-title');
const heroSubtitle = document.getElementById('hero-subtitle');

const bouquetCard = document.getElementById('bouquet-card');
const bouquet3dEl = document.getElementById('bouquet-3d');
const bouquetCanvas = document.getElementById('bouquet-canvas');
const risingLetter = document.getElementById('rising-letter');
const bloomWhisper = document.getElementById('bloom-whisper');
const bouquetHint = document.getElementById('bouquet-hint');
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

// State
let currentEnvelopeFrame = 0;
let isAnimating = false;
let isLetterOpen = false;
let lastTriggerType = null; // 'envelope' | 'button'
let lineTimers = [];
let whisperTimer = null;
let ambientInterval = null;
let ambientSeedTimers = [];
let embedMounted = false;
const MAX_AMBIENT_PARTICLES = 14;

let scene3d = null;
let fallback2d = null;
let is3DMode = false;

function wait(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

// ---------------------------------------------------------------------------
// 1. Initialize Page & Letter Content from BOUQUET_CONFIG & BOUQUET_ART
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
// 2. Particle Bursts & Ambient Floating Sparkles / Petals
// ---------------------------------------------------------------------------
function pickPetalGlyph(preferWarm) {
  const glyphs = art.petalGlyphs;
  if (!Array.isArray(glyphs) || !glyphs.length) {
    return { char: '*', className: 'tok-pink-light' };
  }
  if (preferWarm) {
    const warm = glyphs.filter(
      (g) =>
        g.className === 'tok-pink-light' ||
        g.className === 'tok-pink-mid' ||
        g.className === 'tok-gold' ||
        g.className === 'tok-sparkle'
    );
    if (warm.length) {
      return warm[Math.floor(Math.random() * warm.length)];
    }
  }
  return glyphs[Math.floor(Math.random() * glyphs.length)];
}

function emitPetalBurst(originX, originY, options) {
  if (!ambientLayer || prefersReducedMotion()) {
    return;
  }
  const opts = options || {};
  const count = opts.count || 12;
  const upwardOnly = Boolean(opts.upwardOnly);

  for (let i = 0; i < count; i += 1) {
    const glyph = pickPetalGlyph(true);
    const particle = document.createElement('span');
    particle.className = `burst-petal ${glyph.className || 'tok-pink-light'}`;
    particle.textContent = glyph.char;
    particle.style.left = `${originX}px`;
    particle.style.top = `${originY}px`;
    particle.style.fontSize = `${(11 + Math.random() * 6).toFixed(1)}px`;
    ambientLayer.appendChild(particle);

    const angle = upwardOnly
      ? -Math.PI + Math.random() * Math.PI
      : Math.random() * Math.PI * 2;
    const dist = (upwardOnly ? 44 : 34) + Math.random() * 64;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist - (upwardOnly ? 26 : 16);
    const fallY = dy + 22 + Math.random() * 24;
    const rot = (Math.random() * 140 - 70).toFixed(0);
    const duration = 760 + Math.random() * 440;

    if (typeof particle.animate === 'function') {
      const anim = particle.animate(
        [
          { opacity: 0.95, transform: 'translate(-50%, -50%) scale(0.75) rotate(0deg)' },
          {
            opacity: 1,
            transform: `translate(calc(-50% + ${(dx * 0.72).toFixed(1)}px), calc(-50% + ${dy.toFixed(1)}px)) scale(1.15) rotate(${(Number(rot) * 0.6).toFixed(0)}deg)`,
            offset: 0.55
          },
          {
            opacity: 0,
            transform: `translate(calc(-50% + ${dx.toFixed(1)}px), calc(-50% + ${fallY.toFixed(1)}px)) scale(0.65) rotate(${rot}deg)`
          }
        ],
        {
          duration,
          easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
          fill: 'forwards'
        }
      );
      anim.onfinish = () => {
        particle.remove();
      };
    } else {
      setTimeout(() => {
        particle.remove();
      }, duration);
    }
  }
}

function spawnAmbientParticle() {
  if (!ambientLayer || prefersReducedMotion()) {
    return;
  }
  const active = ambientLayer.querySelectorAll('.ambient-particle').length;
  if (active >= MAX_AMBIENT_PARTICLES) {
    return;
  }

  const glyph = pickPetalGlyph(false);
  const el = document.createElement('span');
  el.className = `ambient-particle ${glyph.className || 'tok-sparkle'}`;
  el.textContent = glyph.char;
  el.style.left = `${(3 + Math.random() * 94).toFixed(2)}vw`;
  el.style.top = `${(12 + Math.random() * 80).toFixed(2)}vh`;
  el.style.fontSize = `${(10 + Math.random() * 6).toFixed(1)}px`;
  el.style.opacity = '0';
  ambientLayer.appendChild(el);

  const driftX = (Math.random() * 44 - 22).toFixed(1);
  const driftY = (-48 - Math.random() * 72).toFixed(1);
  const duration = 6400 + Math.random() * 4200;
  const peakOpacity = (0.35 + Math.random() * 0.4).toFixed(2);

  if (typeof el.animate === 'function') {
    const anim = el.animate(
      [
        { opacity: 0, transform: 'translate(0px, 8px) scale(0.75)' },
        {
          opacity: Number(peakOpacity),
          transform: `translate(${(Number(driftX) * 0.45).toFixed(1)}px, ${(Number(driftY) * 0.45).toFixed(1)}px) scale(1)`,
          offset: 0.45
        },
        { opacity: 0, transform: `translate(${driftX}px, ${driftY}px) scale(0.8)` }
      ],
      {
        duration,
        easing: 'ease-in-out',
        fill: 'forwards'
      }
    );
    anim.onfinish = () => {
      el.remove();
    };
  } else {
    setTimeout(() => {
      el.remove();
    }, duration);
  }
}

function clearAmbientTimers() {
  if (ambientInterval) {
    clearInterval(ambientInterval);
    ambientInterval = null;
  }
  for (let i = 0; i < ambientSeedTimers.length; i += 1) {
    clearTimeout(ambientSeedTimers[i]);
  }
  ambientSeedTimers = [];
}

function startAmbientLoop() {
  if (!ambientLayer) {
    return;
  }
  clearAmbientTimers();
  if (prefersReducedMotion()) {
    const existing = ambientLayer.querySelectorAll('.ambient-particle');
    for (let i = 0; i < existing.length; i += 1) {
      existing[i].remove();
    }
    return;
  }
  // Seed a gentle initial scattering
  for (let i = 0; i < 6; i += 1) {
    ambientSeedTimers.push(setTimeout(spawnAmbientParticle, i * 240));
  }
  ambientInterval = setInterval(spawnAmbientParticle, 950);
}

// ---------------------------------------------------------------------------
// 3. Interactive Lily Blooms & Whispers
// ---------------------------------------------------------------------------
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
  }, 3500);
}

function handleBloomClick(bloomIndex, clientX, clientY) {
  if (isLetterOpen) {
    return;
  }
  const idx = Number(bloomIndex);
  if (Number.isNaN(idx)) {
    return;
  }

  let x = clientX;
  let y = clientY;
  if (!Number.isFinite(x) || !Number.isFinite(y) || (x === 0 && y === 0)) {
    if (is3DMode && scene3d && typeof scene3d.getBloomScreenCoords === 'function') {
      const projected = scene3d.getBloomScreenCoords(idx);
      if (projected && Number.isFinite(projected.x) && Number.isFinite(projected.y)) {
        x = projected.x;
        y = projected.y;
      }
    }
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      const targetRect = (bouquetCard || document.body).getBoundingClientRect();
      x = targetRect.left + targetRect.width / 2;
      y = targetRect.top + targetRect.height * 0.35;
    }
  }

  const count = 10 + Math.floor(Math.random() * 5); // 10-14 petals
  emitPetalBurst(x, y, { count, upwardOnly: false });
  showBloomWhisper(idx);
}

function handleEnvelopeClick() {
  openLetter('envelope');
}

// ---------------------------------------------------------------------------
// 4. Unified 3D / 2D Envelope & Rising Letter Helpers
// ---------------------------------------------------------------------------
function setEnvelopeFrame(frameIndex) {
  const maxFrame = Array.isArray(art.envelopeFrames) && art.envelopeFrames.length
    ? art.envelopeFrames.length - 1
    : 4;
  const clamped = Math.max(0, Math.min(maxFrame, frameIndex));
  currentEnvelopeFrame = clamped;

  if (is3DMode && scene3d && typeof scene3d.setEnvelopeFrame === 'function') {
    scene3d.setEnvelopeFrame(clamped);
  } else if (fallback2d && typeof fallback2d.renderEnvelopeFrame === 'function') {
    fallback2d.renderEnvelopeFrame(clamped);
  }
}

function setRisingLetterState(state) {
  if (is3DMode && scene3d && typeof scene3d.setRisingLetterState === 'function') {
    scene3d.setRisingLetterState(state);
  } else if (fallback2d && typeof fallback2d.setRisingLetterState === 'function') {
    fallback2d.setRisingLetterState(state);
  }
}

function getEnvelopeBurstCoords() {
  if (is3DMode && scene3d && typeof scene3d.getEnvelopeScreenCoords === 'function') {
    const coords = scene3d.getEnvelopeScreenCoords();
    if (coords && Number.isFinite(coords.x) && Number.isFinite(coords.y)) {
      return coords;
    }
  }
  if (fallback2d && typeof fallback2d.getEnvelopeTopCoords === 'function') {
    return fallback2d.getEnvelopeTopCoords();
  }
  return { x: window.innerWidth / 2, y: window.innerHeight * 0.55 };
}

function restoreTriggerFocus() {
  if (lastTriggerType === 'envelope') {
    if (is3DMode && bouquet3dEl && typeof bouquet3dEl.focus === 'function') {
      bouquet3dEl.focus();
      return;
    }
    if (fallback2d && typeof fallback2d.focusEnvelope === 'function' && fallback2d.focusEnvelope()) {
      return;
    }
  }
  if (openLetterBtn && typeof openLetterBtn.focus === 'function') {
    openLetterBtn.focus();
  }
}

// ---------------------------------------------------------------------------
// 5. Unified Open / Close Letter State Machine (3D & 2D)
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

async function stepEnvelopeFrames(frames, stepMs) {
  for (let i = 0; i < frames.length; i += 1) {
    setEnvelopeFrame(frames[i]);
    if (i < frames.length - 1) {
      await wait(stepMs);
    }
  }
}

async function openLetter(triggerType) {
  if (isAnimating || isLetterOpen || !letterBackdrop || !letterModal) {
    return;
  }
  isAnimating = true;
  lastTriggerType = triggerType || 'button';

  try {
    setAllLinesVisible(false);
    letterBackdrop.classList.remove('is-closing');
    letterModal.classList.remove('is-open', 'is-closing');
    setRisingLetterState('hidden');

    if (prefersReducedMotion()) {
      if (is3DMode && scene3d) {
        scene3d.setLetterActive(true);
        if (typeof scene3d.easeToFront === 'function') {
          await Promise.resolve(scene3d.easeToFront(0));
        }
      }
      setEnvelopeFrame(4);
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

    // 1. In 3D mode, smoothly ease the rotating bouquet to face forward and pause
    if (is3DMode && scene3d) {
      scene3d.setLetterActive(true);
      if (typeof scene3d.easeToFront === 'function') {
        await Promise.resolve(scene3d.easeToFront(420));
      }
    }

    // 2. Step envelope frames 0 -> 1 -> 2 -> 3 -> 4 (~90ms each)
    if (currentEnvelopeFrame !== 0) {
      setEnvelopeFrame(0);
    }
    await stepEnvelopeFrames([1, 2, 3, 4], 90);

    // 3. Emit upward pink/gold petal burst from top of envelope
    const topCoords = getEnvelopeBurstCoords();
    emitPetalBurst(topCoords.x, topCoords.y, { count: 16, upwardOnly: true });

    // 4. Trigger 3D rising letter (or 2D #rising-letter), then reveal letter modal
    setRisingLetterState('rising');
    await wait(320);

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
    if (is3DMode && scene3d && !isLetterOpen) {
      scene3d.setLetterActive(false);
    }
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
      setRisingLetterState('hidden');
      setEnvelopeFrame(0);
      if (is3DMode && scene3d) {
        scene3d.setLetterActive(false);
      }
      isLetterOpen = false;
      isAnimating = false;
      restoreTriggerFocus();
      return;
    }

    // 1. Animate modal out while tucking rising letter
    letterModal.classList.remove('is-open');
    letterModal.classList.add('is-closing');
    letterBackdrop.classList.add('is-closing');
    setRisingLetterState('tucking');

    // 2. Hide backdrop (~280ms), step envelope 4 -> 3 -> 2 -> 1 -> 0 (~85ms each)
    await wait(280);
    letterBackdrop.hidden = true;
    letterBackdrop.classList.remove('is-closing');
    letterModal.classList.remove('is-closing');
    isLetterOpen = false;

    await stepEnvelopeFrames([3, 2, 1, 0], 85);

    setRisingLetterState('hidden');
    if (is3DMode && scene3d) {
      scene3d.setLetterActive(false);
    }
    isAnimating = false;
    restoreTriggerFocus();
  } catch (err) {
    console.error('Failed to close letter:', err);
    isLetterOpen = false;
    isAnimating = false;
    if (is3DMode && scene3d) {
      scene3d.setLetterActive(false);
    }
  }
}

// ---------------------------------------------------------------------------
// 6. Music Mini-Player (#music-dock)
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

  // YouTube: youtube.com/watch?v=<id>, youtu.be/<id>, youtube.com/shorts/<id>, youtube.com/embed/<id>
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
// 7. 3D WebGL Scene Initialization with Graceful 2D Fallback
// ---------------------------------------------------------------------------
function initBouquetStage() {
  const forceFallback = new URLSearchParams(window.location.search).get('fallback') === '2d';

  if (!forceFallback && bouquet3dEl && isWebGLAvailable()) {
    if (bouquetCard) {
      bouquetCard.classList.add('is-3d-active');
    }
    bouquet3dEl.hidden = false;

    try {
      const controller = createBouquetScene(bouquet3dEl, {
        art,
        reducedMotion: prefersReducedMotion,
        onBloomClick: handleBloomClick,
        onEnvelopeClick: handleEnvelopeClick
      });

      if (controller) {
        scene3d = controller;
        is3DMode = true;
        window.__BOUQUET_3D__ = controller;

        bouquet3dEl.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openLetter('envelope');
          }
        });
        return;
      }
    } catch (err) {
      console.warn('3D WebGL bouquet initialization failed; falling back to 2D ASCII view.', err);
      bouquet3dEl.replaceChildren();
      scene3d = null;
      is3DMode = false;
    }
  }

  // Graceful 2D ASCII fallback
  is3DMode = false;
  scene3d = null;
  window.__BOUQUET_3D__ = null;

  if (bouquetCard) {
    bouquetCard.classList.remove('is-3d-active');
  }
  if (bouquet3dEl) {
    bouquet3dEl.hidden = true;
  }
  if (bouquetHint) {
    bouquetHint.textContent = 'Tap a lily for a whisper · Click the tucked letter to open';
  }

  fallback2d = createFallback2D({
    art,
    bouquetCanvas,
    risingLetter,
    prefersReducedMotion,
    onBloomClick: handleBloomClick,
    onEnvelopeClick: handleEnvelopeClick
  });
}

// ---------------------------------------------------------------------------
// 8. Global UI Event Wiring
// ---------------------------------------------------------------------------
function bindEvents() {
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

  if (reducedMotionQuery && typeof reducedMotionQuery.addEventListener === 'function') {
    reducedMotionQuery.addEventListener('change', () => {
      startAmbientLoop();
    });
  }
}

// ---------------------------------------------------------------------------
// Bootstrap
// ---------------------------------------------------------------------------
initCopy();
initBouquetStage();
initMusicPlayer();
bindEvents();
startAmbientLoop();

window.BOUQUET_APP = {
  renderEnvelopeFrame: setEnvelopeFrame,
  openLetter,
  closeLetter,
  parseMusicEmbed,
  is3DMode: () => is3DMode
};
